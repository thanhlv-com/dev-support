import { isValidHostname } from './domain';

const ALLOWED_INTERVALS = new Set(['daily', 'weekly', 'monthly']);
const ALLOWED_PROXY_TYPES = new Set(['http', 'https', 'socks4', 'socks5']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function validateHistoryDeletionConfig(raw: unknown): HistoryDeletionConfig {
  if (!isRecord(raw)) {
    throw new Error('Invalid historyDeletion configuration');
  }

  const retentionDays = Number(raw.retentionDays);
  if (!Number.isInteger(retentionDays) || retentionDays < 0) {
    throw new Error('Invalid retentionDays: must be a non-negative integer');
  }

  const interval = typeof raw.interval === 'string' && ALLOWED_INTERVALS.has(raw.interval)
    ? (raw.interval as HistoryDeletionConfig['interval'])
    : 'weekly';

  return {
    enabled: Boolean(raw.enabled),
    interval,
    retentionDays,
    deleteOnStartup: Boolean(raw.deleteOnStartup),
    excludePatterns: isStringArray(raw.excludePatterns) ? raw.excludePatterns : []
  };
}

export function parseSettingsImport(jsonText: string): Partial<FeatureSettings> {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isRecord(parsed)) {
    throw new Error('Invalid settings format: expected JSON object');
  }

  const sanitized: Partial<FeatureSettings> = {};

  if (typeof parsed.freediumFeature === 'boolean') {
    sanitized.freediumFeature = parsed.freediumFeature;
  }
  if (typeof parsed.jsonViewer === 'boolean') {
    sanitized.jsonViewer = parsed.jsonViewer;
  }
  if (typeof parsed.swaggerViewer === 'boolean') {
    sanitized.swaggerViewer = parsed.swaggerViewer;
  }
  if (
    parsed.swaggerDefaultUi === 'swagger'
    || parsed.swaggerDefaultUi === 'redoc'
    || parsed.swaggerDefaultUi === 'rapidoc'
  ) {
    sanitized.swaggerDefaultUi = parsed.swaggerDefaultUi;
  }
  if (typeof parsed.imageDownloader === 'boolean') {
    sanitized.imageDownloader = parsed.imageDownloader;
  }
  if (parsed.historyDeletion !== undefined) {
    sanitized.historyDeletion = validateHistoryDeletionConfig(parsed.historyDeletion);
  }

  if (Object.keys(sanitized).length === 0) {
    throw new Error('No recognized settings fields found in imported file');
  }

  return sanitized;
}

export function parseProxyProfile(raw: unknown): ProxyProfile {
  if (!isRecord(raw)) {
    throw new Error('Invalid proxy profile entry');
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : 'Unnamed Profile';
  const proxyType = typeof raw.proxyType === 'string' ? raw.proxyType : '';
  const host = typeof raw.host === 'string' ? raw.host.trim() : '';
  const port = Number(raw.port);

  if (!id) {
    throw new Error('Proxy profile is missing a valid id');
  }
  if (!ALLOWED_PROXY_TYPES.has(proxyType)) {
    throw new Error(`Invalid proxy type: ${proxyType}`);
  }
  if (!isValidHostname(host)) {
    throw new Error(`Invalid proxy host: ${host}`);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid proxy port: ${String(raw.port)}`);
  }

  return {
    id,
    name,
    proxyType: proxyType as ProxyProfile['proxyType'],
    host,
    port,
    username: typeof raw.username === 'string' && raw.username ? raw.username : undefined,
    password: typeof raw.password === 'string' && raw.password ? raw.password : undefined,
    description: typeof raw.description === 'string' ? raw.description : undefined
  };
}

export function parseProxyRule(raw: unknown, validProfileIds: Set<string>): ProxyRule {
  if (!isRecord(raw)) {
    throw new Error('Invalid proxy rule entry');
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const name = typeof raw.name === 'string' ? raw.name.trim() : 'Unnamed Rule';
  const profileId = typeof raw.profileId === 'string' ? raw.profileId.trim() : '';

  if (!id) {
    throw new Error('Proxy rule is missing a valid id');
  }
  if (!profileId || !validProfileIds.has(profileId)) {
    throw new Error(`Proxy rule "${name}" references unknown profileId: ${profileId}`);
  }
  if (!isStringArray(raw.domainPatterns)) {
    throw new Error(`Proxy rule "${name}" has invalid domainPatterns`);
  }

  return {
    id,
    name,
    enabled: Boolean(raw.enabled),
    profileId,
    domainPatterns: raw.domainPatterns.map((p) => p.trim()).filter(Boolean),
    bypassList: isStringArray(raw.bypassList)
      ? raw.bypassList.map((p) => p.trim()).filter(Boolean)
      : []
  };
}

export function parseProxyConfigImport(jsonText: string): ProxyConfiguration {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isRecord(parsed)) {
    throw new Error('Invalid proxy configuration: expected JSON object');
  }

  if (typeof parsed.enabled !== 'boolean') {
    throw new Error('Invalid proxy configuration: missing boolean enabled flag');
  }
  if (!Array.isArray(parsed.profiles) || !Array.isArray(parsed.rules)) {
    throw new Error('Invalid proxy configuration: profiles and rules must be arrays');
  }

  const profiles = parsed.profiles.map(parseProxyProfile);
  const validProfileIds = new Set(profiles.map((p) => p.id));
  const rules = parsed.rules.map((r) => parseProxyRule(r, validProfileIds));

  let globalProxyProfileId: string | undefined;
  if (typeof parsed.globalProxyProfileId === 'string' && parsed.globalProxyProfileId.trim()) {
    if (!validProfileIds.has(parsed.globalProxyProfileId)) {
      throw new Error(`Global proxy profile not found: ${parsed.globalProxyProfileId}`);
    }
    globalProxyProfileId = parsed.globalProxyProfileId;
  }

  return {
    enabled: parsed.enabled,
    profiles,
    globalProxyProfileId,
    rules
  };
}

export function parseStorageImport(jsonText: string): StorageExport {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isRecord(parsed) || !Array.isArray(parsed.cookies)) {
    throw new Error('Invalid storage file format: missing cookies array');
  }

  const url = typeof parsed.url === 'string' ? parsed.url : '';
  let domain = typeof parsed.domain === 'string' ? parsed.domain.trim() : '';
  if (!domain && url) {
    domain = new URL(url).hostname;
  }
  if (!domain) {
    throw new Error('Invalid storage file format: missing domain');
  }

  const cookies = parsed.cookies.filter(
    (c): c is CookieData => isRecord(c) && typeof c.name === 'string' && typeof c.value === 'string'
  );

  const localStorageMap: LocalStorageData = {};
  if (isRecord(parsed.localStorage)) {
    for (const [key, val] of Object.entries(parsed.localStorage)) {
      if (typeof val === 'string') {
        localStorageMap[key] = val;
      }
    }
  }

  const sessionStorageMap: LocalStorageData = {};
  if (isRecord(parsed.sessionStorage)) {
    for (const [key, val] of Object.entries(parsed.sessionStorage)) {
      if (typeof val === 'string') {
        sessionStorageMap[key] = val;
      }
    }
  }

  return {
    domain,
    url,
    timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : Date.now(),
    cookies,
    localStorage: localStorageMap,
    sessionStorage: sessionStorageMap,
    indexedDB: isRecord(parsed.indexedDB) ? (parsed.indexedDB as IndexedDBData) : {}
  };
}
