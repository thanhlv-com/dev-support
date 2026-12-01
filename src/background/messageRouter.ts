import { trackAnalyticsEvent } from './analyticsService';
import { ExtensionMessage, ExtensionResponse } from './backgroundTypes';
import {
  handleDeleteHistoryNow,
  handleGetHistoryStats,
  handleSaveHistoryConfig
} from './historyHandler';
import { handleScreenCaptureRequest } from './screenCaptureHandler';
import { StorageAndProxyHandlers } from './storageAndProxyHandlers';

export interface SettingsHandlers {
  getSettings: (sendResponse: (response: ExtensionResponse) => void) => Promise<void>;
  saveSettings: (
    settings: ExtensionSettings,
    sendResponse: (response: ExtensionResponse) => void
  ) => Promise<void>;
}

function dispatchPayload<T>(
  payload: T | undefined,
  sendResponse: (response: ExtensionResponse) => void,
  handler: (value: T) => Promise<void>
): boolean {
  if (!payload) {
    sendResponse({ success: false, error: 'Missing required message payload' });
    return false;
  }
  void handler(payload);
  return true;
}

export function createMessageRouter(
  domainHandlers: StorageAndProxyHandlers,
  settingsHandlers: SettingsHandlers
) {
  return (
    message: ExtensionMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: ExtensionResponse) => void
  ): boolean => {
    switch (message.action) {
      case 'trackEvent':
        if (message.event && message.data) {
          trackAnalyticsEvent(message.event, message.data);
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'Missing event or data' });
        }
        return false;

      case 'getSettings':
        void settingsHandlers.getSettings(sendResponse);
        return true;

      case 'saveSettings':
        return dispatchPayload(message.settings, sendResponse, (settings) =>
          settingsHandlers.saveSettings(settings, sendResponse)
        );

      case 'captureScreen':
        void handleScreenCaptureRequest(message.options || {}, sender, sendResponse);
        return true;

      case 'deleteHistory':
        return dispatchPayload(message.historyConfig, sendResponse, (cfg) =>
          handleSaveHistoryConfig(cfg, sendResponse)
        );

      case 'deleteHistoryNow':
        return dispatchPayload(message.historyConfig, sendResponse, (cfg) =>
          handleDeleteHistoryNow(cfg, sendResponse)
        );

      case 'getHistoryStats':
        void handleGetHistoryStats(sendResponse);
        return true;

      case 'getProxyConfig':
        domainHandlers.handleGetProxyConfig(sendResponse);
        return false;

      case 'saveProxyConfig':
        return dispatchPayload(message.proxyConfig, sendResponse, (cfg) =>
          domainHandlers.handleSaveProxyConfig(cfg, sendResponse)
        );

      case 'testProxyConnection':
        return dispatchPayload(message.proxyRule, sendResponse, (rule) =>
          domainHandlers.handleTestProxyConnection(rule, message.testUrl, sendResponse)
        );

      case 'exportStorage':
        return dispatchPayload(message.url, sendResponse, (url) =>
          domainHandlers.handleExportStorage(url, message.tabId, sendResponse)
        );

      case 'importStorage':
        return dispatchPayload(message.storageData, sendResponse, (data) =>
          domainHandlers.handleImportStorage(data, message.tabId, sendResponse)
        );

      case 'clearStorage':
        return dispatchPayload(message.url, sendResponse, (url) =>
          domainHandlers.handleClearStorage(url, message.tabId, sendResponse)
        );

      case 'getStorageCount':
        return dispatchPayload(message.url, sendResponse, (url) =>
          domainHandlers.handleGetStorageCount(url, message.tabId, sendResponse)
        );

      case 'exportCookies':
      case 'importCookies':
      case 'clearCookies':
      case 'getCookieCount':
        void domainHandlers.handleLegacyCookieAction(
          message.action,
          { url: message.url, cookieData: message.cookieData },
          sendResponse
        );
        return true;

      default:
        sendResponse({ success: false, error: `Unknown action: ${String(message.action)}` });
        return false;
    }
  };
}
