import { StatusNotifier } from './optionsElements';

interface ChromeProxySettingSnapshot {
  value: unknown;
  levelOfControl: string;
}

function formatProxyDebugText(
  chromeSettings: ChromeProxySettingSnapshot,
  config: ProxyConfiguration | null
): string {
  const lines: string[] = [
    '🔍 PROXY DEBUG INFORMATION',
    '',
    `Current Chrome Proxy Mode: ${String((chromeSettings.value as { mode?: string })?.mode ?? 'unknown')}`,
    `Proxy Controlled By: ${chromeSettings.levelOfControl}`,
    ''
  ];

  if (!config) {
    lines.push('Extension Proxy Config: Not loaded');
    return lines.join('\n');
  }

  lines.push(
    `Extension Proxy Enabled: ${config.enabled}`,
    `Number of Profiles: ${config.profiles.length}`,
    `Number of Rules: ${config.rules.length}`,
    `Global Proxy: ${config.globalProxyProfileId ? 'Yes' : 'No'}`,
    ''
  );

  const globalProfile = config.profiles.find((p) => p.id === config.globalProxyProfileId);
  if (globalProfile) {
    lines.push(
      'Global Proxy Details:',
      `  Type: ${globalProfile.proxyType}`,
      `  Host: ${globalProfile.host}`,
      `  Port: ${globalProfile.port}`,
      `  Auth: ${globalProfile.username ? 'Yes' : 'No'}`,
      ''
    );
  }

  if (config.rules.length > 0) {
    lines.push('Proxy Rules:');
    config.rules.forEach((rule, index) => {
      const profile = config.profiles.find((p) => p.id === rule.profileId);
      const profileLabel = profile
        ? `${profile.name} (${profile.proxyType.toUpperCase()} ${profile.host}:${profile.port})`
        : `Not found (ID: ${rule.profileId})`;
      lines.push(
        `  ${index + 1}. ${rule.name} (${rule.enabled ? 'Enabled' : 'Disabled'})`,
        `     Profile: ${profileLabel}`,
        `     Patterns: ${rule.domainPatterns.join(', ')}`
      );
      if (rule.bypassList && rule.bypassList.length > 0) {
        lines.push(`     Bypass: ${rule.bypassList.join(', ')}`);
      }
    });
  }

  return lines.join('\n');
}

export async function showProxyDebugModal(
  config: ProxyConfiguration | null,
  notify: StatusNotifier
): Promise<void> {
  if (!chrome.proxy?.settings) {
    notify('❌ Chrome proxy API not available', 'error');
    return;
  }

  try {
    const currentSettings = await chrome.proxy.settings.get({});
    const debugInfo = formatProxyDebugText(currentSettings, config);

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10000;display:flex;align-items:center;justify-content:center;';

    const content = document.createElement('div');
    content.style.cssText = 'position:relative;background:white;padding:20px;border-radius:8px;max-width:600px;max-height:80vh;overflow-y:auto;font-family:monospace;font-size:12px;line-height:1.4;';

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '❌ Close';
    closeBtn.style.cssText = 'position:absolute;top:10px;right:10px;background:#dc3545;color:white;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;';
    closeBtn.addEventListener('click', () => modal.remove());

    const copyBtn = document.createElement('button');
    copyBtn.textContent = '📋 Copy Debug Info';
    copyBtn.style.cssText = 'margin-bottom:10px;background:#007bff;color:white;border:none;padding:8px 12px;border-radius:4px;cursor:pointer;';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(debugInfo);
        notify('Debug info copied to clipboard!', 'success');
      } catch (clipboardError) {
        console.error('Failed to copy debug info:', clipboardError);
        notify('Failed to copy debug info to clipboard', 'error');
      }
    });

    const pre = document.createElement('pre');
    pre.textContent = debugInfo;
    pre.style.cssText = 'white-space:pre-wrap;margin:0;';

    content.append(closeBtn, copyBtn, pre);
    modal.appendChild(content);
    document.body.appendChild(modal);
  } catch (error) {
    console.error('Error getting proxy debug info:', error);
    notify('❌ Error getting debug information', 'error');
  }
}
