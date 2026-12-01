/// <reference path="types/global.d.ts" />

import { FreediumButtonController } from './content/freediumButton';
import {
  isJsonPage,
  loadJsonViewerStylesheet,
  removeJsonViewerStylesheet
} from './content/jsonPageDetector';
import { ImageDownloader } from './features/image-downloader/ImageDownloader';
import { JsonViewer } from './features/json-viewer/JsonViewer';
import { isMediumHostname } from './utils/domain';

interface ContentScriptMessage extends ChromeMessage {
  action: 'toggleFeature';
  feature: keyof FeatureState;
  enabled: boolean;
}

const EXCLUDED_PROTOCOLS = ['chrome-extension:', 'chrome:', 'about:', 'moz-extension:'];
const JSON_VIEWER_CONTAINER_ID = 'dev-support-json-viewer';

class ContentScriptManager {
  private static instance: ContentScriptManager | null = null;
  private features: FeatureState = {
    freediumFeature: true,
    jsonViewer: true,
    imageDownloader: true
  };

  private readonly freediumButton = new FreediumButtonController();
  private jsonViewer: JsonViewer | null = null;
  private imageDownloader: ImageDownloader | null = null;
  private imageDownloaderUI: HTMLElement | null = null;
  private navigationObserver: MutationObserver | null = null;
  private navigationTimer: number | null = null;

  private constructor() {
    void this.init();
  }

  public static getInstance(): ContentScriptManager {
    if (!ContentScriptManager.instance) {
      ContentScriptManager.instance = new ContentScriptManager();
    }
    return ContentScriptManager.instance;
  }

  public reinitializeForNavigation(): void {
    this.initializeFeatures();
  }

  public destroy(): void {
    this.freediumButton.unmount();
    this.removeJsonViewer();
    this.removeImageDownloader();
    this.navigationObserver?.disconnect();
    this.navigationObserver = null;

    if (this.navigationTimer !== null) {
      window.clearTimeout(this.navigationTimer);
      this.navigationTimer = null;
    }
  }

  private async init(): Promise<void> {
    await this.loadFeatureStates();
    this.setupMessageListener();
    this.initializeFeatures();
    this.setupNavigationWatcher();
  }

  private async loadFeatureStates(): Promise<void> {
    try {
      const result = (await chrome.storage.sync.get([
        'freediumFeature',
        'jsonViewer',
        'imageDownloader'
      ])) as Partial<FeatureState>;

      this.features = {
        freediumFeature: result.freediumFeature !== false,
        jsonViewer: result.jsonViewer !== false,
        imageDownloader: result.imageDownloader !== false
      };
    } catch (error) {
      console.error('Error loading feature states:', error);
    }
  }

  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((
      message: ContentScriptMessage,
      _sender: chrome.runtime.MessageSender,
      sendResponse: (response: { success: boolean }) => void
    ) => {
      if (message.action === 'toggleFeature') {
        this.features[message.feature] = message.enabled;
        this.initializeFeatures();
        sendResponse({ success: true });
      }
    });
  }

  private setupNavigationWatcher(): void {
    let lastUrl = location.href;
    this.navigationObserver = new MutationObserver(() => {
      if (location.href === lastUrl) {
        return;
      }
      lastUrl = location.href;

      if (this.navigationTimer !== null) {
        window.clearTimeout(this.navigationTimer);
      }
      this.navigationTimer = window.setTimeout(() => {
        this.reinitializeForNavigation();
      }, 500);
    });

    if (document.body) {
      this.navigationObserver.observe(document.body, { subtree: true, childList: true });
    }
    window.addEventListener('beforeunload', () => this.destroy(), { once: true });
  }

  private initializeFeatures(): void {
    if (this.features.freediumFeature && isMediumHostname(window.location.hostname)) {
      this.freediumButton.mount();
    } else {
      this.freediumButton.unmount();
    }

    if (this.features.jsonViewer && isJsonPage()) {
      this.initJsonViewer();
    } else {
      this.removeJsonViewer();
    }

    if (this.features.imageDownloader && this.canUseImageDownloader()) {
      this.initImageDownloader();
    } else {
      this.removeImageDownloader();
    }
  }

  private initJsonViewer(): void {
    this.removeJsonViewer();
    try {
      const bodyText = document.body.textContent?.trim() || '';
      const jsonData: unknown = JSON.parse(bodyText);

      loadJsonViewerStylesheet();
      document.body.replaceChildren();

      const container = document.createElement('div');
      container.id = JSON_VIEWER_CONTAINER_ID;
      document.body.appendChild(container);

      this.jsonViewer = new JsonViewer(container, jsonData, {
        theme: 'dark',
        collapsible: true,
        searchable: true,
        copyable: true,
        formattable: true
      });
    } catch (error) {
      console.error('Error initializing JSON viewer:', error);
    }
  }

  private removeJsonViewer(): void {
    this.jsonViewer?.destroy();
    this.jsonViewer = null;
    document.getElementById(JSON_VIEWER_CONTAINER_ID)?.remove();
    removeJsonViewerStylesheet();
  }

  private canUseImageDownloader(): boolean {
    const isExcluded = EXCLUDED_PROTOCOLS.includes(window.location.protocol);
    return !isExcluded && window.location.hostname !== '' && !isJsonPage();
  }

  private initImageDownloader(): void {
    this.removeImageDownloader();
    this.imageDownloader = ImageDownloader.getInstance();
    this.imageDownloaderUI = this.imageDownloader.createDownloadUI();
    document.body.appendChild(this.imageDownloaderUI);
  }

  private removeImageDownloader(): void {
    this.imageDownloaderUI?.remove();
    this.imageDownloaderUI = null;
    this.imageDownloader?.removeDownloaderUI();
    this.imageDownloader = null;
  }
}

function bootstrapContentScript(): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => ContentScriptManager.getInstance(), {
      once: true
    });
    return;
  }
  ContentScriptManager.getInstance();
}

bootstrapContentScript();
