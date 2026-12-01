import { isValidHostname } from '../../utils/domain';
import { generateTestPacScript } from './PacScriptGenerator';

interface AuthTestResult {
  success: boolean;
  error?: string;
}

const TEST_TIMEOUT_MS = 10000;

function mapNetworkError(errorCode: string): string {
  switch (errorCode) {
    case 'net::ERR_PROXY_CONNECTION_FAILED':
      return 'Cannot connect to proxy server - check host and port';
    case 'net::ERR_PROXY_AUTH_REQUESTED':
    case 'net::ERR_PROXY_AUTH_UNSUPPORTED':
      return 'Proxy authentication required but not supported or failed';
    case 'net::ERR_TUNNEL_CONNECTION_FAILED':
      return 'Proxy tunnel connection failed - proxy may not support HTTPS';
    default:
      return `Network error: ${errorCode}`;
  }
}

function validateCredentials(profile: ProxyProfile): string | null {
  if (!isValidHostname(profile.host)) {
    return 'Invalid hostname format';
  }
  if (!Number.isInteger(profile.port) || profile.port < 1 || profile.port > 65535) {
    return 'Invalid port number';
  }
  if (profile.username && !profile.password) {
    return 'Username provided but password is missing';
  }
  if (!profile.username && profile.password) {
    return 'Password provided but username is missing';
  }
  if (profile.username && profile.username.trim().length === 0) {
    return 'Username cannot be empty';
  }
  if (profile.password && profile.password.trim().length === 0) {
    return 'Password cannot be empty';
  }
  return null;
}

async function restoreProxyConfig(originalConfig: chrome.proxy.ProxyConfig | undefined): Promise<void> {
  if (!chrome.proxy?.settings) {
    return;
  }

  if (originalConfig && originalConfig.mode !== 'direct') {
    await chrome.proxy.settings.set({ value: originalConfig, scope: 'regular' });
    return;
  }

  await chrome.proxy.settings.clear({ scope: 'regular' });
}

function runNetworkAuthTest(profile: ProxyProfile, testUrl: string): Promise<AuthTestResult> {
  if (!chrome.webRequest) {
    return Promise.resolve({ success: false, error: 'webRequest API not available for testing' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const strippedHost = testUrl.replace(/^https?:\/\//, '');

    const finish = (result: AuthTestResult): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeoutId);
      cleanupListeners();
      resolve(result);
    };

    const authHandler = (details: chrome.webRequest.OnAuthRequiredDetails) => {
      const isTargetProxy = details.challenger?.host === profile.host
        && details.challenger?.port === profile.port;
      if (!isTargetProxy) {
        return {};
      }
      if (profile.username && profile.password) {
        return { authCredentials: { username: profile.username, password: profile.password } };
      }
      return { cancel: true };
    };

    const responseHandler = (details: chrome.webRequest.OnResponseStartedDetails) => {
      if (!details.url.includes(strippedHost)) {
        return;
      }
      if (details.statusCode === 407) {
        finish({ success: false, error: 'Proxy authentication failed - incorrect credentials' });
        return;
      }
      if (details.statusCode >= 200 && details.statusCode < 300) {
        finish({ success: true });
        return;
      }
      if (details.statusCode >= 500) {
        finish({ success: true });
      }
    };

    const errorHandler = (details: chrome.webRequest.OnErrorOccurredDetails) => {
      if (!details.url.includes(strippedHost)) {
        return;
      }
      finish({ success: false, error: mapNetworkError(details.error) });
    };

    const cleanupListeners = (): void => {
      try {
        chrome.webRequest.onAuthRequired.removeListener(authHandler);
        chrome.webRequest.onResponseStarted.removeListener(responseHandler);
        chrome.webRequest.onErrorOccurred.removeListener(errorHandler);
      } catch (cleanupError) {
        console.warn('Error cleaning up proxy test listeners:', cleanupError);
      }
    };

    chrome.webRequest.onAuthRequired.addListener(authHandler, { urls: [testUrl] }, ['blocking']);
    chrome.webRequest.onResponseStarted.addListener(responseHandler, { urls: [testUrl] });
    chrome.webRequest.onErrorOccurred.addListener(errorHandler, { urls: [testUrl] });

    const timeoutId = setTimeout(() => {
      finish({ success: false, error: 'Proxy test timeout - connection may be slow or blocked' });
    }, TEST_TIMEOUT_MS);

    fetch(testUrl, { method: 'HEAD', cache: 'no-cache', mode: 'cors' })
      .then((response) => {
        if (response.status === 407) {
          finish({ success: false, error: 'Proxy authentication failed - incorrect credentials' });
          return;
        }
        finish({ success: true });
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Connection failed';
        setTimeout(() => {
          finish({
            success: false,
            error: message.includes('Failed to fetch')
              ? 'Connection failed - check proxy settings'
              : message
          });
        }, 100);
      });
  });
}

export async function testProxyConnectivity(profile: ProxyProfile, testUrl: string): Promise<boolean> {
  if (!chrome.proxy?.settings) {
    console.warn('Chrome proxy API not available');
    return false;
  }

  const validationError = validateCredentials(profile);
  if (validationError) {
    console.error('Proxy credential validation failed:', validationError);
    return false;
  }

  const currentSettings = await chrome.proxy.settings.get({});
  const originalConfig = currentSettings.value as chrome.proxy.ProxyConfig | undefined;

  try {
    await chrome.proxy.settings.set({
      value: {
        mode: 'pac_script',
        pacScript: { data: generateTestPacScript(profile) }
      },
      scope: 'regular'
    });

    await new Promise((resolve) => setTimeout(resolve, 1000));

    const verification = await chrome.proxy.settings.get({});
    const isApplied = verification.value.mode === 'pac_script'
      && verification.levelOfControl === 'controlled_by_this_extension';

    if (!isApplied) {
      return false;
    }

    const authResult = await runNetworkAuthTest(profile, testUrl);
    return authResult.success;
  } catch (error) {
    console.error('Proxy connectivity test failed:', error);
    return false;
  } finally {
    try {
      await restoreProxyConfig(originalConfig);
    } catch (restoreError) {
      console.error('Failed to restore original proxy configuration:', restoreError);
    }
  }
}
