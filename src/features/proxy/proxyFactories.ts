import { generateUniqueId } from '../../utils/id';

export function createEmptyProxyConfig(): ProxyConfiguration {
  return { enabled: false, profiles: [], rules: [] };
}

export function createDefaultProxyRule(): ProxyRule {
  return {
    id: generateUniqueId('proxy-rule'),
    name: 'New Proxy Rule',
    enabled: true,
    domainPatterns: ['*.example.com'],
    profileId: '',
    bypassList: ['localhost', '127.0.0.1', '*.local']
  };
}

export function createDefaultProxyProfile(): ProxyProfile {
  return {
    id: generateUniqueId('proxy-profile'),
    name: 'New Proxy Profile',
    proxyType: 'http',
    host: '127.0.0.1',
    port: 8080,
    description: 'Default proxy profile'
  };
}
