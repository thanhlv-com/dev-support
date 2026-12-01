/// <reference path="../../types/global.d.ts" />

import { matchDomainPatterns } from '../../utils/domain';
import { generateUniqueId } from '../../utils/id';
import { parseProxyConfigImport } from '../../utils/validation';
import { generatePacScript } from './PacScriptGenerator';
import { ProxyAuthHandler } from './ProxyAuthHandler';
import { testProxyConnectivity } from './ProxyTester';
import {
  validateProxyConfiguration,
  validateProxyProfile,
  validateProxyRule
} from './ProxyValidator';
import {
  createDefaultProxyProfile,
  createDefaultProxyRule,
  createEmptyProxyConfig
} from './proxyFactories';

interface ProxyStorageResult {
  proxyConfig?: ProxyConfiguration;
}

class ProxyManager {
  private static instance: ProxyManager | null = null;
  private proxyConfig: ProxyConfiguration;
  private readonly authHandler: ProxyAuthHandler;

  private constructor() {
    this.proxyConfig = createEmptyProxyConfig();
    this.authHandler = new ProxyAuthHandler(() => this.proxyConfig);
  }

  public static getInstance(): ProxyManager {
    if (!ProxyManager.instance) {
      ProxyManager.instance = new ProxyManager();
    }
    return ProxyManager.instance;
  }

  public async initialize(): Promise<void> {
    await this.loadConfiguration();
    this.authHandler.register();
    if (this.proxyConfig.enabled) {
      await this.applyProxyConfiguration();
    }
  }

  public getConfiguration(): ProxyConfiguration {
    return this.proxyConfig;
  }

  public async saveConfiguration(config: ProxyConfiguration): Promise<void> {
    if (!validateProxyConfiguration(config)) {
      throw new Error('Invalid proxy configuration');
    }

    await chrome.storage.sync.set({ proxyConfig: config });
    this.proxyConfig = config;
    this.authHandler.register();

    if (config.enabled) {
      await this.applyProxyConfiguration();
    } else {
      await this.clearProxyConfiguration();
    }
  }

  public matchDomainPattern(url: string, patterns: string[]): boolean {
    return matchDomainPatterns(url, patterns);
  }

  public findMatchingProxyRule(url: string): { rule: ProxyRule; profile: ProxyProfile } | null {
    if (!this.proxyConfig.enabled) {
      return null;
    }

    for (const rule of this.proxyConfig.rules) {
      if (!rule.enabled || !matchDomainPatterns(url, rule.domainPatterns)) {
        continue;
      }
      const profile = this.findProfileById(rule.profileId);
      if (profile) {
        return { rule, profile };
      }
    }

    if (!this.proxyConfig.globalProxyProfileId) {
      return null;
    }

    const globalProfile = this.findProfileById(this.proxyConfig.globalProxyProfileId);
    if (!globalProfile) {
      return null;
    }

    return {
      profile: globalProfile,
      rule: {
        id: 'global-proxy',
        name: 'Global Proxy',
        enabled: true,
        domainPatterns: ['*'],
        profileId: this.proxyConfig.globalProxyProfileId,
        bypassList: []
      }
    };
  }

  public async testProxyConnection(
    rule: ProxyRule,
    testUrl = 'https://www.google.com'
  ): Promise<boolean> {
    const profile = this.findProfileById(rule.profileId);
    if (!profile || !validateProxyRule(rule, this.proxyConfig.profiles)) {
      return false;
    }
    return testProxyConnectivity(profile, testUrl);
  }

  public validateProxyRule(rule: ProxyRule): boolean {
    return validateProxyRule(rule, this.proxyConfig.profiles);
  }

  public validateProxyProfile(profile: ProxyProfile): boolean {
    return validateProxyProfile(profile);
  }

  public generateRuleId(): string {
    return generateUniqueId('proxy-rule');
  }

  public generateProfileId(): string {
    return generateUniqueId('proxy-profile');
  }

  public createDefaultRule(): ProxyRule {
    return createDefaultProxyRule();
  }

  public createDefaultProfile(): ProxyProfile {
    return createDefaultProxyProfile();
  }

  public getProfiles(): ProxyProfile[] {
    return this.proxyConfig.profiles;
  }

  public addProfile(profile: ProxyProfile): void {
    this.proxyConfig.profiles.push(profile);
  }

  public updateProfile(profileId: string, updatedProfile: Partial<ProxyProfile>): boolean {
    const profileIndex = this.proxyConfig.profiles.findIndex((p) => p.id === profileId);
    if (profileIndex === -1) {
      return false;
    }

    this.proxyConfig.profiles[profileIndex] = {
      ...this.proxyConfig.profiles[profileIndex],
      ...updatedProfile
    };
    return true;
  }

  public removeProfile(profileId: string): boolean {
    const isUsed = this.proxyConfig.rules.some((rule) => rule.profileId === profileId)
      || this.proxyConfig.globalProxyProfileId === profileId;
    if (isUsed) {
      return false;
    }

    const originalLength = this.proxyConfig.profiles.length;
    this.proxyConfig.profiles = this.proxyConfig.profiles.filter((p) => p.id !== profileId);
    return this.proxyConfig.profiles.length < originalLength;
  }

  public exportConfiguration(): string {
    const sanitizedConfig: ProxyConfiguration = {
      ...this.proxyConfig,
      profiles: this.proxyConfig.profiles.map(({ password: _password, ...safeProfile }) => safeProfile)
    };
    return JSON.stringify(sanitizedConfig, null, 2);
  }

  public async importConfiguration(configJson: string): Promise<void> {
    const parsedConfig = parseProxyConfigImport(configJson);
    await this.saveConfiguration(parsedConfig);
  }

  public clearAuthenticationHandlers(): void {
    this.authHandler.unregister();
  }

  private findProfileById(profileId: string): ProxyProfile | null {
    return this.proxyConfig.profiles.find((profile) => profile.id === profileId) || null;
  }

  private async loadConfiguration(): Promise<void> {
    try {
      const result = (await chrome.storage.sync.get(['proxyConfig'])) as ProxyStorageResult;
      this.proxyConfig = result.proxyConfig ?? createEmptyProxyConfig();
    } catch (error) {
      console.error('Error loading proxy configuration:', error);
      this.proxyConfig = createEmptyProxyConfig();
    }
  }

  private async applyProxyConfiguration(): Promise<void> {
    if (!this.proxyConfig.enabled) {
      await this.clearProxyConfiguration();
      return;
    }

    if (!chrome.proxy?.settings) {
      throw new Error('Chrome proxy API not available. Verify "proxy" permission in manifest.');
    }

    const pacScript = generatePacScript(this.proxyConfig);
    await chrome.proxy.settings.clear({ scope: 'regular' });
    await chrome.proxy.settings.set({
      value: { mode: 'pac_script', pacScript: { data: pacScript } },
      scope: 'regular'
    });
  }

  private async clearProxyConfiguration(): Promise<void> {
    if (chrome.proxy?.settings) {
      await chrome.proxy.settings.clear({ scope: 'regular' });
    }
    this.authHandler.unregister();
  }
}

export default ProxyManager;
