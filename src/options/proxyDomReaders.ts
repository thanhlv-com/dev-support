export function readProfileFromCard(card: Element, fallback?: ProxyProfile): ProxyProfile | null {
  const id = card.getAttribute('data-profile-id');
  if (!id) {
    return null;
  }

  const parsedPort = parseInt(
    (card.querySelector('.profile-port') as HTMLInputElement | null)?.value || '8080',
    10
  );

  return {
    id,
    name: (card.querySelector('.profile-name') as HTMLInputElement | null)?.value || fallback?.name || 'Unnamed Profile',
    proxyType: ((card.querySelector('.profile-type') as HTMLSelectElement | null)?.value as ProxyProfile['proxyType'])
      || fallback?.proxyType
      || 'http',
    host: (card.querySelector('.profile-host') as HTMLInputElement | null)?.value || fallback?.host || '127.0.0.1',
    port: Number.isNaN(parsedPort) ? (fallback?.port ?? 8080) : parsedPort,
    username: (card.querySelector('.profile-username') as HTMLInputElement | null)?.value || undefined,
    password: (card.querySelector('.profile-password') as HTMLInputElement | null)?.value || undefined,
    description: (card.querySelector('.profile-description') as HTMLInputElement | null)?.value || undefined
  };
}

export function readRuleFromCard(card: Element, fallback?: ProxyRule): ProxyRule | null {
  const id = card.getAttribute('data-rule-id');
  if (!id) {
    return null;
  }

  const parseLines = (selector: string): string[] =>
    ((card.querySelector(selector) as HTMLTextAreaElement | null)?.value || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

  return {
    id,
    name: (card.querySelector('.rule-name') as HTMLInputElement | null)?.value || fallback?.name || 'Unnamed Rule',
    enabled: (card.querySelector('.rule-enabled') as HTMLInputElement | null)?.checked ?? false,
    profileId: (card.querySelector('.rule-profile-select') as HTMLSelectElement | null)?.value || '',
    domainPatterns: parseLines('.rule-patterns'),
    bypassList: parseLines('.rule-bypass')
  };
}

export function readProxyConfigFromDOM(elements: {
  proxyEnabled: HTMLInputElement | null;
  globalProxyEnabled: HTMLInputElement | null;
  globalProxyProfileSelect: HTMLSelectElement | null;
  proxyProfilesList: HTMLElement | null;
  proxyRulesList: HTMLElement | null;
}): ProxyConfiguration {
  const profiles: ProxyProfile[] = [];
  elements.proxyProfilesList?.querySelectorAll('.proxy-profile').forEach((card) => {
    const parsed = readProfileFromCard(card);
    if (parsed) {
      profiles.push(parsed);
    }
  });

  const rules: ProxyRule[] = [];
  elements.proxyRulesList?.querySelectorAll('.proxy-rule').forEach((card) => {
    const parsed = readRuleFromCard(card);
    if (parsed) {
      rules.push(parsed);
    }
  });

  const globalProxyProfileId = elements.globalProxyEnabled?.checked
    && elements.globalProxyProfileSelect?.value
    ? elements.globalProxyProfileSelect.value
    : undefined;

  return {
    enabled: Boolean(elements.proxyEnabled?.checked),
    profiles,
    globalProxyProfileId,
    rules
  };
}
