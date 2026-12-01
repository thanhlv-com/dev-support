import { StatusNotifier } from './optionsElements';

async function sendProxyTestRequest(
  rule: ProxyRule,
  profile: ProxyProfile,
  notify: StatusNotifier
): Promise<void> {
  try {
    notify(`Validating proxy ${profile.proxyType.toUpperCase()} ${profile.host}:${profile.port}...`, 'info');
    const response = await chrome.runtime.sendMessage({
      action: 'testProxyConnection',
      proxyRule: rule,
      testUrl: 'https://www.google.com'
    });

    if (!response?.success) {
      notify(`❌ Proxy test error: ${response?.error || 'Unknown error'}`, 'error');
      return;
    }

    const valid = Boolean(response.data?.isValid);
    notify(
      valid
        ? `✅ Validation passed for ${profile.name} (${profile.host}:${profile.port})`
        : `❌ Validation failed for ${profile.name} (${profile.host}:${profile.port})`,
      valid ? 'success' : 'error'
    );
  } catch (error) {
    console.error('Error testing proxy:', error);
    notify('❌ Error testing proxy connection', 'error');
  }
}

export async function testSingleProxyProfile(
  config: ProxyConfiguration,
  profileId: string,
  notify: StatusNotifier
): Promise<void> {
  const profile = config.profiles.find((p) => p.id === profileId);
  if (!profile) {
    return;
  }

  const tempRule: ProxyRule = {
    id: 'test-rule',
    name: 'Test Rule',
    enabled: true,
    domainPatterns: ['*'],
    profileId: profile.id,
    bypassList: []
  };
  await sendProxyTestRequest(tempRule, profile, notify);
}

export async function testSingleProxyRule(
  config: ProxyConfiguration,
  ruleId: string,
  notify: StatusNotifier
): Promise<void> {
  const rule = config.rules.find((r) => r.id === ruleId);
  if (!rule) {
    return;
  }

  const profile = config.profiles.find((p) => p.id === rule.profileId);
  if (!profile) {
    notify(`❌ Profile not found for rule: ${rule.name}`, 'error');
    return;
  }

  await sendProxyTestRequest(rule, profile, notify);
}

export async function testAllProxyRules(
  config: ProxyConfiguration,
  notify: StatusNotifier
): Promise<void> {
  const enabledRules = config.rules.filter((r) => r.enabled);
  if (enabledRules.length === 0) {
    notify('No enabled proxy rules to test', 'info');
    return;
  }

  notify('Testing all proxy connections...', 'info');
  let passedCount = 0;
  let failedCount = 0;

  for (const rule of enabledRules) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'testProxyConnection',
        proxyRule: rule,
        testUrl: 'https://www.google.com'
      });
      if (response?.success && response.data?.isValid) {
        passedCount++;
      } else {
        failedCount++;
      }
    } catch (error) {
      console.warn(`Proxy test failed for rule "${rule.name}" (${rule.id}):`, error);
      failedCount++;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  notify(
    `Proxy tests completed: ${passedCount} passed, ${failedCount} failed`,
    passedCount > failedCount ? 'success' : 'error'
  );
}
