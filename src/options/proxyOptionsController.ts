import { createEmptyProxyConfig } from '../features/proxy/proxyFactories';
import { downloadJson } from '../utils/download';
import { generateUniqueId } from '../utils/id';
import { parseProxyConfigImport } from '../utils/validation';
import { OptionsElements, StatusNotifier } from './optionsElements';
import { showProxyDebugModal } from './proxyDebugModal';
import {
  buildProxyProfileCard,
  buildProxyRuleCard,
  populateProfileSelect
} from './proxyDomBuilders';
import { readProxyConfigFromDOM } from './proxyDomReaders';
import {
  testAllProxyRules,
  testSingleProxyProfile,
  testSingleProxyRule
} from './proxyTestRunner';

export class ProxyOptionsController {
  private currentConfig: ProxyConfiguration = createEmptyProxyConfig();

  constructor(
    private readonly elements: OptionsElements,
    private readonly notify: StatusNotifier
  ) {}

  public bindListeners(): void {
    this.elements.proxyEnabled?.addEventListener('change', (event) => {
      const enabled = (event.target as HTMLInputElement).checked;
      this.togglePanel(this.elements.proxyConfig, enabled);
      this.currentConfig.enabled = enabled;
    });

    this.elements.globalProxyEnabled?.addEventListener('change', (event) => {
      const enabled = (event.target as HTMLInputElement).checked;
      this.togglePanel(this.elements.globalProxyConfig, enabled);
    });

    this.elements.saveProxyConfig?.addEventListener('click', () => {
      void this.handleSave();
    });
    this.elements.resetProxyConfig?.addEventListener('click', () => this.handleReset());
    this.elements.exportProxyConfig?.addEventListener('click', () => this.handleExport());
    this.elements.importProxyConfig?.addEventListener('click', () => this.elements.importProxyFile?.click());
    this.elements.importProxyFile?.addEventListener('change', (event) => {
      void this.handleImport(event);
    });
    this.elements.addProxyProfile?.addEventListener('click', () => this.handleAddProfile());
    this.elements.addProxyRule?.addEventListener('click', () => this.handleAddRule());
    this.elements.testAllProxies?.addEventListener('click', () => {
      void testAllProxyRules(this.buildConfigFromDOM(), this.notify);
    });
    this.elements.showProxyDebug?.addEventListener('click', () => {
      void showProxyDebugModal(this.buildConfigFromDOM(), this.notify);
    });
  }

  public async loadConfiguration(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getProxyConfig' });
      this.currentConfig = response?.success && response.data ? response.data : createEmptyProxyConfig();
      this.renderConfigToUI(this.currentConfig);
    } catch (error) {
      console.error('Error loading proxy configuration:', error);
      this.notify('Failed to load proxy configuration', 'error');
    }
  }

  private renderConfigToUI(config: ProxyConfiguration): void {
    if (this.elements.proxyEnabled) {
      this.elements.proxyEnabled.checked = config.enabled;
    }
    this.togglePanel(this.elements.proxyConfig, config.enabled);
    this.renderProfiles(config.profiles);
    this.renderGlobalSelect(config);
    this.renderRules(config.rules);
  }

  private renderGlobalSelect(config: ProxyConfiguration): void {
    const hasGlobal = Boolean(config.globalProxyProfileId);
    if (this.elements.globalProxyEnabled) {
      this.elements.globalProxyEnabled.checked = hasGlobal;
    }
    this.togglePanel(this.elements.globalProxyConfig, hasGlobal);
    if (this.elements.globalProxyProfileSelect) {
      populateProfileSelect(this.elements.globalProxyProfileSelect, config.profiles, config.globalProxyProfileId);
    }
  }

  private renderProfiles(profiles: ProxyProfile[]): void {
    const list = this.elements.proxyProfilesList;
    if (!list) {
      return;
    }
    list.replaceChildren();
    profiles.forEach((profile) => {
      const card = buildProxyProfileCard(profile, {
        onTest: (id) => {
          void testSingleProxyProfile(this.buildConfigFromDOM(), id, this.notify);
        },
        onRemove: (id) => this.handleRemoveProfile(id)
      });
      list.appendChild(card);
    });
  }

  private renderRules(rules: ProxyRule[]): void {
    const list = this.elements.proxyRulesList;
    if (!list) {
      return;
    }
    list.replaceChildren();
    rules.forEach((rule) => {
      const card = buildProxyRuleCard(rule, this.currentConfig.profiles, {
        onTest: (id) => {
          void testSingleProxyRule(this.buildConfigFromDOM(), id, this.notify);
        },
        onRemove: (id) => this.handleRemoveRule(id)
      });
      list.appendChild(card);
    });
  }

  private buildConfigFromDOM(): ProxyConfiguration {
    return readProxyConfigFromDOM(this.elements);
  }

  private async handleSave(): Promise<void> {
    try {
      const config = this.buildConfigFromDOM();
      const response = await chrome.runtime.sendMessage({ action: 'saveProxyConfig', proxyConfig: config });
      if (!response?.success) {
        this.notify(`Failed to save proxy configuration: ${response?.error || 'Unknown error'}`, 'error');
        return;
      }
      this.currentConfig = config;
      this.notify('Proxy configuration saved successfully!', 'success');
    } catch (error) {
      console.error('Error saving proxy configuration:', error);
      this.notify('Error saving proxy configuration', 'error');
    }
  }

  private handleReset(): void {
    this.currentConfig = createEmptyProxyConfig();
    this.renderConfigToUI(this.currentConfig);
    this.notify('Proxy configuration reset to defaults', 'info');
  }

  private handleAddProfile(): void {
    this.currentConfig = this.buildConfigFromDOM();
    this.currentConfig.profiles.push({
      id: generateUniqueId('proxy-profile'),
      name: `Profile ${this.currentConfig.profiles.length + 1}`,
      proxyType: 'http',
      host: '127.0.0.1',
      port: 8080,
      description: 'New proxy profile'
    });
    this.renderConfigToUI(this.currentConfig);
    this.notify('New proxy profile added', 'info');
  }

  private handleRemoveProfile(profileId: string): void {
    this.currentConfig = this.buildConfigFromDOM();
    const isUsed = this.currentConfig.rules.some((r) => r.profileId === profileId)
      || this.currentConfig.globalProxyProfileId === profileId;
    if (isUsed) {
      this.notify('❌ Cannot remove profile - it is in use by rules or global proxy', 'error');
      return;
    }

    this.currentConfig.profiles = this.currentConfig.profiles.filter((p) => p.id !== profileId);
    this.renderConfigToUI(this.currentConfig);
    this.notify('Proxy profile removed', 'info');
  }

  private handleAddRule(): void {
    this.currentConfig = this.buildConfigFromDOM();
    this.currentConfig.rules.push({
      id: generateUniqueId('proxy-rule'),
      name: `Rule ${this.currentConfig.rules.length + 1}`,
      enabled: true,
      domainPatterns: ['*.example.com'],
      profileId: '',
      bypassList: ['localhost', '127.0.0.1', '*.local']
    });
    this.renderRules(this.currentConfig.rules);
    this.notify('New proxy rule added', 'info');
  }

  private handleRemoveRule(ruleId: string): void {
    this.currentConfig = this.buildConfigFromDOM();
    this.currentConfig.rules = this.currentConfig.rules.filter((r) => r.id !== ruleId);
    this.renderRules(this.currentConfig.rules);
    this.notify('Proxy rule removed', 'info');
  }

  private handleExport(): void {
    const config = this.buildConfigFromDOM();
    const sanitizedConfig: ProxyConfiguration = {
      ...config,
      profiles: config.profiles.map(({ password: _password, ...safeProfile }) => safeProfile)
    };
    const dateStamp = new Date().toISOString().split('T')[0];
    downloadJson(sanitizedConfig, `proxy-config-${dateStamp}.json`);
    this.notify('Proxy configuration exported (passwords omitted for security)!', 'success');
  }

  private async handleImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    try {
      const parsedConfig = parseProxyConfigImport(await file.text());
      this.currentConfig = parsedConfig;
      this.renderConfigToUI(parsedConfig);
      this.notify('Proxy configuration imported successfully!', 'success');
    } catch (error) {
      console.error('Error importing proxy configuration:', error);
      this.notify(
        `Failed to import proxy configuration: ${error instanceof Error ? error.message : 'Invalid file'}`,
        'error'
      );
    } finally {
      input.value = '';
    }
  }

  private togglePanel(panel: HTMLElement | null, visible: boolean): void {
    if (panel) {
      panel.style.display = visible ? 'block' : 'none';
    }
  }
}
