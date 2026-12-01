/// <reference path="types/global.d.ts" />

import { cleanupOldAnalytics, trackAnalyticsEvent } from './background/analyticsService';
import { DEFAULT_HISTORY_CONFIG, ExtensionResponse } from './background/backgroundTypes';
import {
  performScheduledHistoryDeletion,
  setupHistoryDeletionAlarms
} from './background/historyHandler';
import { createMessageRouter } from './background/messageRouter';
import { StorageAndProxyHandlers } from './background/storageAndProxyHandlers';
import { syncSwaggerYamlRules } from './background/swaggerDnrManager';
import ProxyManager from './features/proxy/ProxyManager';
import { StorageManager } from './features/storage-manager/StorageManager';
import { normalizeSwaggerDefaultUi } from './features/swagger-viewer/swaggerSpecUtils';
import { isMediumUrl } from './utils/domain';

class ExtensionBackgroundController {
  private readonly proxyManager: ProxyManager;
  private readonly domainHandlers: StorageAndProxyHandlers;

  constructor() {
    this.proxyManager = ProxyManager.getInstance();
    this.domainHandlers = new StorageAndProxyHandlers(
      this.proxyManager,
      StorageManager.getInstance()
    );
    void this.init();
  }

  private async init(): Promise<void> {
    this.setupInstallListener();
    this.setupMessageListener();
    this.setupTabUpdateListener();
    this.setupAlarmListener();
    this.setupContextMenuListener();
    this.setupStorageChangeListener();

    chrome.alarms.create('cleanup', { periodInMinutes: 360 });
    await setupHistoryDeletionAlarms();
    await this.initializeProxyConfiguration();
    await this.initializeSwaggerYamlRules();
  }

  private setupInstallListener(): void {
    chrome.runtime.onInstalled.addListener((details) => {
      this.registerContextMenus();
      if (details.reason !== 'install') {
        return;
      }

      chrome.storage.sync.set({
        freediumFeature: true,
        jsonViewer: true,
        swaggerViewer: true,
        swaggerDefaultUi: 'swagger',
        imageDownloader: true,
        historyDeletion: DEFAULT_HISTORY_CONFIG
      });
    });
  }

  private registerContextMenus(): void {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'openInFreedium',
        title: 'Open in Freedium (Free Access)',
        contexts: ['page'],
        documentUrlPatterns: [
          '*://*.medium.com/*',
          '*://medium.com/*',
          '*://towardsdatascience.com/*'
        ]
      });
    });
  }

  private setupContextMenuListener(): void {
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      if (info.menuItemId !== 'openInFreedium' || !tab?.url) {
        return;
      }

      const freediumUrl = `https://freedium.cfd/${tab.url}`;
      chrome.tabs.create({ url: freediumUrl });
      trackAnalyticsEvent('freedium_redirect_context_menu', {
        originalUrl: tab.url,
        freediumUrl,
        timestamp: Date.now()
      });
    });
  }

  private setupMessageListener(): void {
    const router = createMessageRouter(this.domainHandlers, {
      getSettings: (sendResponse) => this.handleGetSettings(sendResponse),
      saveSettings: (settings, sendResponse) => this.handleSaveSettings(settings, sendResponse)
    });
    chrome.runtime.onMessage.addListener(router);
  }

  private setupTabUpdateListener(): void {
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status !== 'complete' || !tab.url || !isMediumUrl(tab.url)) {
        return;
      }

      chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          if (!window.devSupportLoaded) {
            window.devSupportLoaded = true;
          }
        }
      }).catch((error: unknown) => {
        console.warn(`Could not mark Medium tab ${tabId} as loaded:`, error);
      });
    });
  }

  private setupAlarmListener(): void {
    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === 'cleanup') {
        cleanupOldAnalytics();
      } else if (alarm.name === 'historyDeletion') {
        void performScheduledHistoryDeletion();
      }
    });
  }

  private async handleGetSettings(sendResponse: (response: ExtensionResponse) => void): Promise<void> {
    try {
      const settings = (await chrome.storage.sync.get([
        'freediumFeature',
        'jsonViewer',
        'swaggerViewer',
        'swaggerDefaultUi',
        'imageDownloader',
        'historyDeletion'
      ])) as Partial<FeatureSettings>;

      sendResponse({
        success: true,
        settings: {
          freediumFeature: settings.freediumFeature !== false,
          jsonViewer: settings.jsonViewer !== false,
          swaggerViewer: settings.swaggerViewer !== false,
          swaggerDefaultUi: normalizeSwaggerDefaultUi(settings.swaggerDefaultUi),
          imageDownloader: settings.imageDownloader !== false,
          historyDeletion: settings.historyDeletion ?? DEFAULT_HISTORY_CONFIG
        }
      });
    } catch (error) {
      console.error('Error getting settings:', error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async handleSaveSettings(
    settings: ExtensionSettings,
    sendResponse: (response: ExtensionResponse) => void
  ): Promise<void> {
    try {
      await chrome.storage.sync.set(settings);
      sendResponse({ success: true });
    } catch (error) {
      console.error('Error saving settings:', error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async initializeProxyConfiguration(): Promise<void> {
    try {
      await this.proxyManager.initialize();
    } catch (error) {
      console.error('Error initializing proxy configuration:', error);
    }
  }

  private setupStorageChangeListener(): void {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'sync' || !changes.swaggerViewer) {
        return;
      }
      const enabled = changes.swaggerViewer.newValue !== false;
      void syncSwaggerYamlRules(enabled);
    });
  }

  private async initializeSwaggerYamlRules(): Promise<void> {
    try {
      const result = (await chrome.storage.sync.get(['swaggerViewer'])) as {
        swaggerViewer?: boolean;
      };
      await syncSwaggerYamlRules(result.swaggerViewer !== false);
    } catch (error) {
      console.error('Error initializing Swagger YAML DNR rules:', error);
    }
  }
}

new ExtensionBackgroundController();
