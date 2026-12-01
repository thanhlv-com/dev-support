import { isHttpUrl } from '../../utils/domain';

const VALID_SWAGGER_UIS = new Set<SwaggerDefaultUi>(['swagger', 'redoc', 'rapidoc']);

export function normalizeSwaggerDefaultUi(value: unknown): SwaggerDefaultUi {
  return typeof value === 'string' && VALID_SWAGGER_UIS.has(value as SwaggerDefaultUi)
    ? (value as SwaggerDefaultUi)
    : 'swagger';
}

interface OpenApiServerEntry {
  url?: string;
  description?: string;
  [key: string]: unknown;
}

function resolveSingleServerUrl(serverUrl: string, sourceUrl: string): string {
  const trimmed = serverUrl.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.includes('{')) {
    return serverUrl;
  }

  try {
    return new URL(trimmed, sourceUrl).toString().replace(/\/$/, '');
  } catch {
    return serverUrl;
  }
}

export function resolveSpecForSourceUrl(
  spec: Record<string, unknown>,
  sourceUrl: string
): Record<string, unknown> {
  if (!isHttpUrl(sourceUrl)) {
    return { ...spec };
  }

  const parsedSource = new URL(sourceUrl);
  const cloned: Record<string, unknown> = { ...spec };

  if (typeof cloned.openapi === 'string') {
    const rawServers = Array.isArray(cloned.servers)
      ? (cloned.servers as OpenApiServerEntry[])
      : [];

    if (rawServers.length === 0) {
      cloned.servers = [{ url: parsedSource.origin }];
      return cloned;
    }

    cloned.servers = rawServers.map((server) => {
      if (!server || typeof server !== 'object' || typeof server.url !== 'string') {
        return server;
      }
      return {
        ...server,
        url: resolveSingleServerUrl(server.url, sourceUrl)
      };
    });
    return cloned;
  }

  if (cloned.swagger === '2.0' || cloned.swagger === 2) {
    if (!cloned.host) {
      cloned.host = parsedSource.host;
    }
    if (!Array.isArray(cloned.schemes) || cloned.schemes.length === 0) {
      cloned.schemes = [parsedSource.protocol.replace(':', '')];
    }
  }

  return cloned;
}

export function buildSpecDownloadFilename(sourceUrl: string, format: 'json' | 'yaml'): string {
  try {
    const pathname = new URL(sourceUrl).pathname;
    const base = pathname.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || '';
    if (base && /\.(ya?ml|json)$/i.test(base)) {
      return base;
    }
  } catch {
    // Fallback to default filename when source URL cannot be parsed.
  }

  return `swagger-spec.${format}`;
}
