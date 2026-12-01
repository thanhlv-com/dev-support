export type ExtensionAction =
  | 'trackEvent'
  | 'getSettings'
  | 'saveSettings'
  | 'captureScreen'
  | 'deleteHistory'
  | 'deleteHistoryNow'
  | 'getHistoryStats'
  | 'getProxyConfig'
  | 'saveProxyConfig'
  | 'testProxyConnection'
  | 'exportStorage'
  | 'importStorage'
  | 'clearStorage'
  | 'getStorageCount'
  | 'exportCookies'
  | 'importCookies'
  | 'clearCookies'
  | 'getCookieCount';

export interface ExtensionMessage extends ChromeMessage {
  action: ExtensionAction;
  event?: string;
  data?: unknown;
  settings?: ExtensionSettings;
  options?: ScreenCaptureRequestOptions;
  historyConfig?: HistoryDeletionConfig;
  proxyConfig?: ProxyConfiguration;
  proxyRule?: ProxyRule;
  testUrl?: string;
  url?: string;
  tabId?: number;
  storageData?: StorageExport;
  cookieData?: CookieExport;
}

export interface ScreenCaptureRequestOptions {
  format?: 'png' | 'jpeg';
  quality?: number;
  filename?: string;
  fullPage?: boolean;
}

export interface ExtensionResponse {
  success: boolean;
  settings?: ExtensionSettings;
  dataUrl?: string;
  filename?: string;
  data?: unknown;
  error?: string;
}

export const DEFAULT_HISTORY_CONFIG: HistoryDeletionConfig = {
  enabled: false,
  interval: 'weekly',
  retentionDays: 30,
  deleteOnStartup: false,
  excludePatterns: []
};
