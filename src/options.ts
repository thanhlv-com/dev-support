/// <reference path="types/global.d.ts" />

import { normalizeSwaggerDefaultUi } from './features/swagger-viewer/swaggerSpecUtils';
import { HistoryOptionsController } from './options/historyOptionsController';
import { OptionsElements, queryOptionsElements, StatusType } from './options/optionsElements';
import { ProxyOptionsController } from './options/proxyOptionsController';
import { isHttpUrl } from './utils/domain';
import { downloadJson } from './utils/download';
import { parseSettingsImport } from './utils/validation';

type ToggleableFeature = 'freediumFeature' | 'jsonViewer' | 'swaggerViewer' | 'imageDownloader';

const FEATURE_LABELS: Record<ToggleableFeature, string> = {
  freediumFeature: 'Medium Freedium Redirect',
  jsonViewer: 'JSON Viewer',
  swaggerViewer: 'Swagger / OpenAPI UI Viewer',
  imageDownloader: 'Image Downloader'
};

class OptionsController {
  private readonly elements: OptionsElements;
  private readonly historyController: HistoryOptionsController;
  private readonly proxyController: ProxyOptionsController;
  private statusTimer: number | null = null;

  constructor() {
    this.elements = queryOptionsElements();
    const notify = (message: string, type: StatusType): void => this.showStatus(message, type);
    this.historyController = new HistoryOptionsController(this.elements, notify);
    this.proxyController = new ProxyOptionsController(this.elements, notify);
    void this.init();
  }

  private async init(): Promise<void> {
    await this.loadSettings();
    await this.proxyController.loadConfiguration();
    this.setupEventListeners();
    await this.historyController.loadHistoryStats();
  }

  private async loadSettings(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
      if (!response?.success || !response.settings) {
        return;
      }

      const settings = response.settings as FeatureSettings;
      if (this.elements.freediumFeature) {
        this.elements.freediumFeature.checked = settings.freediumFeature !== false;
      }
      if (this.elements.jsonViewer) {
        this.elements.jsonViewer.checked = settings.jsonViewer !== false;
      }
      if (this.elements.swaggerViewer) {
        this.elements.swaggerViewer.checked = settings.swaggerViewer !== false;
      }
      if (this.elements.swaggerDefaultUi) {
        this.elements.swaggerDefaultUi.value = normalizeSwaggerDefaultUi(settings.swaggerDefaultUi);
        this.elements.swaggerDefaultUi.disabled = settings.swaggerViewer === false;
      }
      if (this.elements.imageDownloader) {
        this.elements.imageDownloader.checked = settings.imageDownloader !== false;
      }
      if (settings.historyDeletion) {
        this.historyController.applyConfigToUI(settings.historyDeletion);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      this.showStatus('Failed to load settings', 'error');
    }
  }

  private setupEventListeners(): void {
    const featureToggles: Array<[HTMLInputElement | null, ToggleableFeature]> = [
      [this.elements.freediumFeature, 'freediumFeature'],
      [this.elements.jsonViewer, 'jsonViewer'],
      [this.elements.swaggerViewer, 'swaggerViewer'],
      [this.elements.imageDownloader, 'imageDownloader']
    ];

    featureToggles.forEach(([input, feature]) => {
      input?.addEventListener('change', (event) => {
        void this.handleFeatureToggle(feature, event);
      });
    });

    this.elements.swaggerDefaultUi?.addEventListener('change', (event) => {
      void this.handleSwaggerDefaultUiChange(event);
    });

    this.elements.openPopup?.addEventListener('click', () => {
      chrome.action.openPopup?.() || this.showStatus('Please click the extension icon in your toolbar', 'info');
    });

    this.elements.exportSettings?.addEventListener('click', (event) => {
      event.preventDefault();
      void this.handleExportSettings();
    });

    this.elements.importSettings?.addEventListener('click', (event) => {
      event.preventDefault();
      this.elements.importFile?.click();
    });

    this.elements.importFile?.addEventListener('change', (event) => {
      void this.handleImportSettings(event);
    });

    this.historyController.bindListeners();
    this.proxyController.bindListeners();
  }

  private async handleFeatureToggle(feature: ToggleableFeature, event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const enabled = target.checked;

    try {
      await chrome.storage.sync.set({ [feature]: enabled });
      if (feature === 'swaggerViewer' && this.elements.swaggerDefaultUi) {
        this.elements.swaggerDefaultUi.disabled = !enabled;
      }
      await this.notifyContentScripts(feature, enabled);
      this.showStatus(`${FEATURE_LABELS[feature]} ${enabled ? 'enabled' : 'disabled'}`, 'success');
    } catch (error) {
      console.error(`Error toggling ${feature}:`, error);
      target.checked = !enabled;
      this.showStatus(`Failed to update ${FEATURE_LABELS[feature]}`, 'error');
    }
  }

  private async handleSwaggerDefaultUiChange(event: Event): Promise<void> {
    const target = event.target as HTMLSelectElement;
    const defaultUi = normalizeSwaggerDefaultUi(target.value);
    const uiLabels: Record<SwaggerDefaultUi, string> = {
      swagger: 'Swagger UI',
      redoc: 'ReDoc',
      rapidoc: 'RapiDoc'
    };
    try {
      await chrome.storage.sync.set({ swaggerDefaultUi: defaultUi });
      this.showStatus(`Default OpenAPI UI set to ${uiLabels[defaultUi]}`, 'success');
    } catch (error) {
      console.error('Error updating default OpenAPI UI:', error);
      this.showStatus('Failed to update Default OpenAPI UI', 'error');
    }
  }

  private async notifyContentScripts(feature: ToggleableFeature, enabled: boolean): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({});
      const notifications = tabs
        .filter((tab): tab is chrome.tabs.Tab & { id: number; url: string } =>
          tab.id !== undefined && Boolean(tab.url) && isHttpUrl(tab.url!)
        )
        .map(async (tab) => {
          try {
            await chrome.tabs.sendMessage(tab.id, { action: 'toggleFeature', feature, enabled });
          } catch (tabError) {
            console.debug(`Tab ${tab.id} has no active content script:`, tabError);
          }
        });

      await Promise.allSettled(notifications);
    } catch (error) {
      console.error('Error notifying content scripts:', error);
    }
  }

  private async handleExportSettings(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
      if (!response?.success) {
        this.showStatus('Failed to export settings', 'error');
        return;
      }

      const dateStamp = new Date().toISOString().split('T')[0];
      downloadJson(response.settings, `dev-support-settings-${dateStamp}.json`);
      this.showStatus('Settings exported successfully!', 'success');
    } catch (error) {
      console.error('Error exporting settings:', error);
      this.showStatus('Failed to export settings', 'error');
    }
  }

  private async handleImportSettings(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    try {
      const validatedSettings = parseSettingsImport(await file.text());
      await chrome.storage.sync.set(validatedSettings);
      await this.loadSettings();
      await this.historyController.loadHistoryStats();
      this.showStatus('Settings imported successfully!', 'success');
    } catch (error) {
      console.error('Error importing settings:', error);
      this.showStatus(
        `Failed to import settings: ${error instanceof Error ? error.message : 'Invalid format'}`,
        'error'
      );
    } finally {
      input.value = '';
    }
  }

  private showStatus(message: string, type: StatusType): void {
    const statusElement = this.elements.statusMessage;
    if (!statusElement) {
      return;
    }

    statusElement.textContent = message;
    statusElement.className = `status-message ${type}`;
    statusElement.style.display = 'block';

    if (this.statusTimer !== null) {
      window.clearTimeout(this.statusTimer);
    }
    this.statusTimer = window.setTimeout(() => {
      statusElement.style.display = 'none';
      this.statusTimer = null;
    }, 4000);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});
