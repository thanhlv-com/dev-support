import { isValidHostname } from '../../utils/domain';

const PAC_DIRECT_FALLBACK = 'function FindProxyForURL(url, host) { return "DIRECT"; }';

export function mapProxyTypeToPacDirective(proxyType: ProxyProfile['proxyType']): string {
  switch (proxyType.toUpperCase()) {
    case 'SOCKS4':
      return 'SOCKS';
    case 'SOCKS5':
      return 'SOCKS5';
    case 'HTTPS':
      return 'HTTPS';
    default:
      return 'PROXY';
  }
}

export function generatePacScript(config: ProxyConfiguration | null): string {
  if (!config) {
    return PAC_DIRECT_FALLBACK;
  }

  const sanitizedProfiles = config.profiles.map(({ password: _password, ...safeProfile }) => safeProfile);
  const enabledRules = config.rules.filter((rule) => rule.enabled);
  const globalProfileId = config.globalProxyProfileId ?? null;

  return `
function FindProxyForURL(url, host) {
  var profiles = ${JSON.stringify(sanitizedProfiles)};
  var rules = ${JSON.stringify(enabledRules)};
  var globalProxyProfileId = ${JSON.stringify(globalProfileId)};

  function findProfile(profileId) {
    for (var i = 0; i < profiles.length; i++) {
      if (profiles[i].id === profileId) return profiles[i];
    }
    return null;
  }

  function buildProxyString(profile) {
    var type = profile.proxyType.toUpperCase();
    if (type === "SOCKS4") type = "SOCKS";
    else if (type !== "SOCKS5" && type !== "HTTPS") type = "PROXY";
    return type + " " + profile.host + ":" + profile.port;
  }

  function matchPattern(domain, pattern) {
    if (!pattern) return false;
    if (pattern === domain || pattern === "*") return true;
    if (pattern.indexOf("*") !== -1) {
      var escaped = pattern
        .replace(/[.+?^\${}()|[\\]\\\\]/g, "\\\\$&")
        .replace(/\\*/g, ".*");
      try {
        return new RegExp("^" + escaped + "$", "i").test(domain);
      } catch (e) {
        return domain.toLowerCase() === pattern.toLowerCase();
      }
    }
    return domain.toLowerCase() === pattern.toLowerCase();
  }

  function isBypassed(bypassList, targetHost) {
    if (!bypassList || bypassList.length === 0) return false;
    for (var k = 0; k < bypassList.length; k++) {
      if (matchPattern(targetHost, bypassList[k])) return true;
    }
    return false;
  }

  for (var i = 0; i < rules.length; i++) {
    var rule = rules[i];
    if (!rule.enabled) continue;
    for (var j = 0; j < rule.domainPatterns.length; j++) {
      if (!matchPattern(host, rule.domainPatterns[j])) continue;
      var profile = findProfile(rule.profileId);
      if (!profile) continue;
      if (isBypassed(rule.bypassList, host)) return "DIRECT";
      return buildProxyString(profile);
    }
  }

  if (globalProxyProfileId) {
    var globalProfile = findProfile(globalProxyProfileId);
    if (globalProfile) return buildProxyString(globalProfile);
  }

  return "DIRECT";
}`;
}

export function generateTestPacScript(profile: ProxyProfile | null): string {
  if (!profile || !isValidHostname(profile.host)) {
    return PAC_DIRECT_FALLBACK;
  }

  if (!Number.isInteger(profile.port) || profile.port < 1 || profile.port > 65535) {
    return PAC_DIRECT_FALLBACK;
  }

  const directive = `${mapProxyTypeToPacDirective(profile.proxyType)} ${profile.host.trim()}:${profile.port}`;
  return `function FindProxyForURL(url, host) { return ${JSON.stringify(directive)}; }`;
}
