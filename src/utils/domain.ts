const MEDIUM_EXACT_HOSTS = new Set([
  'medium.com',
  'towardsdatascience.com',
  'blog.medium.com'
]);

export function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isMediumHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return MEDIUM_EXACT_HOSTS.has(normalized) || normalized.endsWith('.medium.com');
}

export function isMediumUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return isMediumHostname(hostname);
  } catch {
    return false;
  }
}

export function matchGlobPattern(value: string, rawPattern: string): boolean {
  const pattern = rawPattern.trim();
  if (!pattern) {
    return false;
  }

  const escaped = escapeRegExp(pattern)
    .replace(/\\\*/g, '.*')
    .replace(/\\\?/g, '.');

  try {
    return new RegExp(`^${escaped}$`, 'i').test(value);
  } catch {
    return value.toLowerCase() === pattern.toLowerCase();
  }
}

export function matchDomainPatterns(url: string, patterns: string[]): boolean {
  if (!patterns || patterns.length === 0) {
    return false;
  }

  try {
    const { hostname } = new URL(url);
    return patterns.some((pattern) => matchGlobPattern(hostname, pattern));
  } catch {
    return false;
  }
}

export function shouldExcludeUrl(url: string, excludePatterns: string[]): boolean {
  return excludePatterns.some((rawPattern) => {
    const pattern = rawPattern.trim();
    if (!pattern) {
      return false;
    }

    const escaped = escapeRegExp(pattern)
      .replace(/\\\*/g, '.*')
      .replace(/\\\?/g, '.');

    try {
      return new RegExp(escaped, 'i').test(url);
    } catch {
      return url.toLowerCase().includes(pattern.toLowerCase());
    }
  });
}

export function isValidHostname(hostname: string): boolean {
  const trimmed = hostname.trim();
  if (!trimmed || trimmed.includes(' ') || trimmed.includes('//') || trimmed.includes('http')) {
    return false;
  }

  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipv4Regex.test(trimmed)) {
    return trimmed.split('.').every((octet) => Number(octet) <= 255);
  }

  const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/;
  return domainRegex.test(trimmed);
}
