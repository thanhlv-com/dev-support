import ProxyManager from '../features/proxy/ProxyManager';
import { StorageManager } from '../features/storage-manager/StorageManager';
import { isHttpUrl } from '../utils/domain';
import { trackAnalyticsEvent } from './analyticsService';
import { ExtensionResponse } from './backgroundTypes';

function respondWithError(
  context: string,
  error: unknown,
  sendResponse: (response: ExtensionResponse) => void
): void {
  console.error(`Background handler error (${context}):`, error);
  sendResponse({
    success: false,
    error: error instanceof Error ? error.message : 'Unknown error'
  });
}

export class StorageAndProxyHandlers {
  constructor(
    private readonly proxyManager: ProxyManager,
    private readonly storageManager: StorageManager
  ) {}

  public handleGetProxyConfig(sendResponse: (response: ExtensionResponse) => void): void {
    try {
      sendResponse({ success: true, data: this.proxyManager.getConfiguration() });
    } catch (error) {
      respondWithError('getProxyConfig', error, sendResponse);
    }
  }

  public async handleSaveProxyConfig(
    config: ProxyConfiguration,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      await this.proxyManager.saveConfiguration(config);
      sendResponse({ success: true });
      trackAnalyticsEvent('proxy_config_saved', {
        enabled: config.enabled,
        rulesCount: config.rules.length,
        hasGlobalProxy: Boolean(config.globalProxyProfileId),
        timestamp: Date.now()
      });
    } catch (error) {
      respondWithError('saveProxyConfig', error, sendResponse);
    }
  }

  public async handleTestProxyConnection(
    rule: ProxyRule,
    testUrl: string | undefined,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      const isValid = await this.proxyManager.testProxyConnection(rule, testUrl);
      sendResponse({ success: true, data: { isValid } });
      trackAnalyticsEvent('proxy_connection_test', {
        profileId: rule.profileId,
        isValid,
        timestamp: Date.now()
      });
    } catch (error) {
      respondWithError('testProxyConnection', error, sendResponse);
    }
  }

  public async handleExportStorage(
    url: string,
    tabId: number | undefined,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      if (!isHttpUrl(url)) {
        throw new Error('Storage export is only supported for HTTP/HTTPS URLs');
      }

      const storageExport = await this.storageManager.exportStorage(url, tabId);
      sendResponse({ success: true, data: storageExport });
      trackAnalyticsEvent('storage_exported', {
        domain: storageExport.domain,
        cookieCount: storageExport.cookies.length,
        localStorageCount: Object.keys(storageExport.localStorage).length,
        sessionStorageCount: Object.keys(storageExport.sessionStorage).length,
        timestamp: Date.now()
      });
    } catch (error) {
      respondWithError('exportStorage', error, sendResponse);
    }
  }

  public async handleImportStorage(
    storageData: StorageExport,
    tabId: number | undefined,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      await this.storageManager.importStorage(storageData, tabId);
      const summary = {
        domain: storageData.domain,
        cookieCount: storageData.cookies.length,
        localStorageCount: Object.keys(storageData.localStorage).length,
        sessionStorageCount: Object.keys(storageData.sessionStorage).length
      };
      sendResponse({ success: true, data: summary });
      trackAnalyticsEvent('storage_imported', { ...summary, timestamp: Date.now() });
    } catch (error) {
      respondWithError('importStorage', error, sendResponse);
    }
  }

  public async handleClearStorage(
    url: string,
    tabId: number | undefined,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      const result = await this.storageManager.clearStorage(url, tabId);
      const domain = new URL(url).hostname;
      sendResponse({ success: true, data: { domain, ...result } });
      trackAnalyticsEvent('storage_cleared', { domain, ...result, timestamp: Date.now() });
    } catch (error) {
      respondWithError('clearStorage', error, sendResponse);
    }
  }

  public async handleGetStorageCount(
    url: string,
    tabId: number | undefined,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      const counts = await this.storageManager.getStorageCount(url, tabId);
      sendResponse({ success: true, data: { domain: new URL(url).hostname, ...counts } });
    } catch (error) {
      respondWithError('getStorageCount', error, sendResponse);
    }
  }

  public async handleLegacyCookieAction(
    action: 'exportCookies' | 'importCookies' | 'clearCookies' | 'getCookieCount',
    payload: { url?: string; cookieData?: CookieExport },
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      if (action === 'exportCookies' && payload.url) {
        const exported = await this.storageManager.exportStorage(payload.url);
        const cookieExport: CookieExport = {
          domain: exported.domain,
          url: exported.url,
          timestamp: exported.timestamp,
          cookies: exported.cookies
        };
        sendResponse({ success: true, data: cookieExport });
        return;
      }

      if (action === 'importCookies' && payload.cookieData) {
        const { domain, url, timestamp, cookies } = payload.cookieData;
        await this.storageManager.importStorage({
          domain,
          url,
          timestamp,
          cookies,
          localStorage: {},
          sessionStorage: {},
          indexedDB: {}
        });
        sendResponse({ success: true, data: { domain, cookieCount: cookies.length } });
        return;
      }

      if (action === 'clearCookies' && payload.url) {
        const result = await this.storageManager.clearStorage(payload.url);
        sendResponse({
          success: true,
          data: { domain: new URL(payload.url).hostname, removedCount: result.cookies }
        });
        return;
      }

      if (action === 'getCookieCount' && payload.url) {
        const counts = await this.storageManager.getStorageCount(payload.url);
        sendResponse({
          success: true,
          data: { domain: new URL(payload.url).hostname, count: counts.cookies }
        });
        return;
      }

      sendResponse({ success: false, error: `Missing payload for ${action}` });
    } catch (error) {
      respondWithError(action, error, sendResponse);
    }
  }
}
