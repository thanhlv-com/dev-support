export interface ProxyCredentials {
  username: string;
  password: string;
}

export class ProxyAuthHandler {
  private readonly getConfig: () => ProxyConfiguration | null;
  private readonly boundAuthHandler: (
    details: chrome.webRequest.OnAuthRequiredDetails
  ) => chrome.webRequest.BlockingResponse;

  constructor(getConfig: () => ProxyConfiguration | null) {
    this.getConfig = getConfig;
    this.boundAuthHandler = this.handleProxyAuthRequired.bind(this);
  }

  public register(): void {
    if (!chrome.webRequest) {
      console.warn('webRequest API not available - proxy authentication requires manual input');
      return;
    }

    this.unregister();
    chrome.webRequest.onAuthRequired.addListener(
      this.boundAuthHandler,
      { urls: ['<all_urls>'] },
      ['blocking']
    );
  }

  public unregister(): void {
    if (!chrome.webRequest) {
      return;
    }

    if (chrome.webRequest.onAuthRequired.hasListener(this.boundAuthHandler)) {
      chrome.webRequest.onAuthRequired.removeListener(this.boundAuthHandler);
    }
  }

  private handleProxyAuthRequired(
    details: chrome.webRequest.OnAuthRequiredDetails
  ): chrome.webRequest.BlockingResponse {
    const host = details.challenger?.host;
    const port = details.challenger?.port;

    if (!host || !port) {
      return {};
    }

    const credentials = this.findCredentials(host, port);
    if (!credentials) {
      return {};
    }

    return { authCredentials: credentials };
  }

  private findCredentials(host: string, port: number): ProxyCredentials | null {
    const config = this.getConfig();
    if (!config) {
      return null;
    }

    const matched = config.profiles.find(
      (profile) => profile.host === host && profile.port === port && profile.username && profile.password
    );

    if (!matched || !matched.username || !matched.password) {
      return null;
    }

    return { username: matched.username, password: matched.password };
  }
}
