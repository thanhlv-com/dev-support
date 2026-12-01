export type StatusType = 'success' | 'error' | 'info';
export type StatusNotifier = (message: string, type: StatusType) => void;

export interface OptionsElements {
  freediumFeature: HTMLInputElement | null;
  jsonViewer: HTMLInputElement | null;
  swaggerViewer: HTMLInputElement | null;
  swaggerDefaultUi: HTMLSelectElement | null;
  imageDownloader: HTMLInputElement | null;
  historyDeletion: HTMLInputElement | null;
  proxyEnabled: HTMLInputElement | null;
  historyConfig: HTMLElement | null;
  retentionDays: HTMLInputElement | null;
  deletionInterval: HTMLSelectElement | null;
  deleteOnStartup: HTMLInputElement | null;
  excludePatterns: HTMLTextAreaElement | null;
  proxyConfig: HTMLElement | null;
  globalProxyEnabled: HTMLInputElement | null;
  globalProxyConfig: HTMLElement | null;
  globalProxyProfileSelect: HTMLSelectElement | null;
  proxyProfilesList: HTMLElement | null;
  addProxyProfile: HTMLButtonElement | null;
  proxyRulesList: HTMLElement | null;
  saveHistoryConfig: HTMLButtonElement | null;
  resetHistoryConfig: HTMLButtonElement | null;
  saveProxyConfig: HTMLButtonElement | null;
  resetProxyConfig: HTMLButtonElement | null;
  exportProxyConfig: HTMLButtonElement | null;
  importProxyConfig: HTMLButtonElement | null;
  addProxyRule: HTMLButtonElement | null;
  testAllProxies: HTMLButtonElement | null;
  showProxyDebug: HTMLButtonElement | null;
  openPopup: HTMLButtonElement | null;
  exportSettings: HTMLAnchorElement | null;
  importSettings: HTMLAnchorElement | null;
  importFile: HTMLInputElement | null;
  importProxyFile: HTMLInputElement | null;
  totalHistoryItems: HTMLElement | null;
  recentHistoryItems: HTMLElement | null;
  statusMessage: HTMLElement | null;
}

export function queryOptionsElements(): OptionsElements {
  return {
    freediumFeature: document.getElementById('freediumFeature') as HTMLInputElement | null,
    jsonViewer: document.getElementById('jsonViewer') as HTMLInputElement | null,
    swaggerViewer: document.getElementById('swaggerViewer') as HTMLInputElement | null,
    swaggerDefaultUi: document.getElementById('swaggerDefaultUi') as HTMLSelectElement | null,
    imageDownloader: document.getElementById('imageDownloader') as HTMLInputElement | null,
    historyDeletion: document.getElementById('historyDeletion') as HTMLInputElement | null,
    proxyEnabled: document.getElementById('proxyEnabled') as HTMLInputElement | null,
    historyConfig: document.getElementById('historyConfig'),
    retentionDays: document.getElementById('retentionDays') as HTMLInputElement | null,
    deletionInterval: document.getElementById('deletionInterval') as HTMLSelectElement | null,
    deleteOnStartup: document.getElementById('deleteOnStartup') as HTMLInputElement | null,
    excludePatterns: document.getElementById('excludePatterns') as HTMLTextAreaElement | null,
    proxyConfig: document.getElementById('proxyConfig'),
    globalProxyEnabled: document.getElementById('globalProxyEnabled') as HTMLInputElement | null,
    globalProxyConfig: document.getElementById('globalProxyConfig'),
    globalProxyProfileSelect: document.getElementById('globalProxyProfileSelect') as HTMLSelectElement | null,
    proxyProfilesList: document.getElementById('proxyProfilesList'),
    addProxyProfile: document.getElementById('addProxyProfile') as HTMLButtonElement | null,
    proxyRulesList: document.getElementById('proxyRulesList'),
    saveHistoryConfig: document.getElementById('saveHistoryConfig') as HTMLButtonElement | null,
    resetHistoryConfig: document.getElementById('resetHistoryConfig') as HTMLButtonElement | null,
    saveProxyConfig: document.getElementById('saveProxyConfig') as HTMLButtonElement | null,
    resetProxyConfig: document.getElementById('resetProxyConfig') as HTMLButtonElement | null,
    exportProxyConfig: document.getElementById('exportProxyConfig') as HTMLButtonElement | null,
    importProxyConfig: document.getElementById('importProxyConfig') as HTMLButtonElement | null,
    addProxyRule: document.getElementById('addProxyRule') as HTMLButtonElement | null,
    testAllProxies: document.getElementById('testAllProxies') as HTMLButtonElement | null,
    showProxyDebug: document.getElementById('showProxyDebug') as HTMLButtonElement | null,
    openPopup: document.getElementById('openPopup') as HTMLButtonElement | null,
    exportSettings: document.getElementById('exportSettings') as HTMLAnchorElement | null,
    importSettings: document.getElementById('importSettings') as HTMLAnchorElement | null,
    importFile: document.getElementById('importFile') as HTMLInputElement | null,
    importProxyFile: document.getElementById('importProxyFile') as HTMLInputElement | null,
    totalHistoryItems: document.getElementById('totalHistoryItems'),
    recentHistoryItems: document.getElementById('recentHistoryItems'),
    statusMessage: document.getElementById('statusMessage')
  };
}
