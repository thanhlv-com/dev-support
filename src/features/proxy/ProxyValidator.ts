import { isValidHostname } from '../../utils/domain';

const ALLOWED_PROXY_TYPES = new Set(['http', 'https', 'socks4', 'socks5']);

export function validateProxyProfile(profile: ProxyProfile): boolean {
  if (!profile.host || !isValidHostname(profile.host)) {
    console.error('Proxy profile validation failed: invalid host');
    return false;
  }

  if (!Number.isInteger(profile.port) || profile.port < 1 || profile.port > 65535) {
    console.error('Proxy profile validation failed: port must be 1..65535');
    return false;
  }

  if (!ALLOWED_PROXY_TYPES.has(profile.proxyType)) {
    console.error('Proxy profile validation failed: invalid proxy type');
    return false;
  }

  if (profile.username?.trim() && !profile.password?.trim()) {
    console.warn('Proxy profile validation warning: username provided without password');
  }

  return true;
}

export function validateProxyRule(rule: ProxyRule, profiles: ProxyProfile[]): boolean {
  if (!rule.profileId || !rule.profileId.trim()) {
    console.error('Proxy rule validation failed: profileId is required');
    return false;
  }

  const profileExists = profiles.some((profile) => profile.id === rule.profileId);
  if (!profileExists) {
    console.error('Proxy rule validation failed: referenced profile not found:', rule.profileId);
    return false;
  }

  if (rule.id !== 'global-proxy' && (!rule.domainPatterns || rule.domainPatterns.length === 0)) {
    console.error('Proxy rule validation failed: at least one domain pattern is required');
    return false;
  }

  return (rule.domainPatterns || []).every((rawPattern) => {
    const pattern = rawPattern.trim();
    if (!pattern) {
      return true;
    }
    if (pattern.includes('..') || pattern === '.') {
      console.error('Proxy rule validation failed: invalid domain pattern:', pattern);
      return false;
    }
    return true;
  });
}

export function validateProxyConfiguration(config: ProxyConfiguration): boolean {
  if (typeof config.enabled !== 'boolean') {
    return false;
  }
  if (!Array.isArray(config.profiles) || !Array.isArray(config.rules)) {
    return false;
  }
  if (!config.profiles.every(validateProxyProfile)) {
    return false;
  }
  if (!config.rules.every((rule) => validateProxyRule(rule, config.profiles))) {
    return false;
  }

  if (config.globalProxyProfileId) {
    const hasGlobalProfile = config.profiles.some((p) => p.id === config.globalProxyProfileId);
    if (!hasGlobalProfile) {
      console.error('Configuration validation failed: global proxy profile not found');
      return false;
    }
  }

  return true;
}
