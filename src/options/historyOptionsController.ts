import { DEFAULT_HISTORY_CONFIG } from '../background/backgroundTypes';
import { OptionsElements, StatusNotifier } from './optionsElements';

export class HistoryOptionsController {
  constructor(
    private readonly elements: OptionsElements,
    private readonly notify: StatusNotifier
  ) {}

  public bindListeners(): void {
    this.elements.historyDeletion?.addEventListener('change', (event) => {
      void this.handleToggle(event);
    });
    this.elements.saveHistoryConfig?.addEventListener('click', () => {
      void this.handleSave();
    });
    this.elements.resetHistoryConfig?.addEventListener('click', () => {
      this.handleReset();
    });
  }

  public applyConfigToUI(config: HistoryDeletionConfig): void {
    if (this.elements.historyDeletion) {
      this.elements.historyDeletion.checked = config.enabled;
    }
    this.toggleConfigPanel(config.enabled);

    if (this.elements.retentionDays) {
      this.elements.retentionDays.value = String(config.retentionDays);
    }
    if (this.elements.deletionInterval) {
      this.elements.deletionInterval.value = config.interval;
    }
    if (this.elements.deleteOnStartup) {
      this.elements.deleteOnStartup.checked = config.deleteOnStartup;
    }
    if (this.elements.excludePatterns) {
      this.elements.excludePatterns.value = config.excludePatterns.join('\n');
    }
  }

  public async loadHistoryStats(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getHistoryStats' });
      const totalText = response?.success ? String(response.data.totalItems) : 'Error';
      const recentText = response?.success ? String(response.data.recentItems) : 'Error';
      this.setStatsText(totalText, recentText);
    } catch (error) {
      console.error('Error loading history stats:', error);
      this.setStatsText('Error', 'Error');
    }
  }

  private setStatsText(totalText: string, recentText: string): void {
    if (this.elements.totalHistoryItems) {
      this.elements.totalHistoryItems.textContent = totalText;
    }
    if (this.elements.recentHistoryItems) {
      this.elements.recentHistoryItems.textContent = recentText;
    }
  }

  private toggleConfigPanel(visible: boolean): void {
    if (this.elements.historyConfig) {
      this.elements.historyConfig.style.display = visible ? 'block' : 'none';
    }
  }

  private readCurrentConfig(): HistoryDeletionConfig {
    const parsedDays = parseInt(this.elements.retentionDays?.value || '30', 10);
    return {
      enabled: this.elements.historyDeletion?.checked || false,
      retentionDays: Number.isNaN(parsedDays) || parsedDays < 0 ? 30 : parsedDays,
      interval: (this.elements.deletionInterval?.value as HistoryDeletionConfig['interval']) || 'weekly',
      deleteOnStartup: this.elements.deleteOnStartup?.checked || false,
      excludePatterns: (this.elements.excludePatterns?.value || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    };
  }

  private async handleToggle(event: Event): Promise<void> {
    const enabled = (event.target as HTMLInputElement).checked;
    this.toggleConfigPanel(enabled);
    const config = { ...this.readCurrentConfig(), enabled };
    await this.persistConfig(config);
  }

  private async handleSave(): Promise<void> {
    try {
      await this.persistConfig(this.readCurrentConfig());
      this.notify('History deletion configuration saved successfully!', 'success');
    } catch (error) {
      console.error('Error saving history config:', error);
      this.notify('Failed to save history deletion configuration', 'error');
    }
  }

  private async persistConfig(config: HistoryDeletionConfig): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      action: 'deleteHistory',
      historyConfig: config
    });
    if (!response?.success) {
      throw new Error(response?.error || 'Failed to save history configuration');
    }
  }

  private handleReset(): void {
    this.applyConfigToUI(DEFAULT_HISTORY_CONFIG);
    this.notify('History deletion configuration reset to defaults', 'info');
  }
}
