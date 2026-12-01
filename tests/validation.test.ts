import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseProxyConfigImport,
  parseSettingsImport,
  parseStorageImport
} from '../src/utils/validation';

test('parseSettingsImport whitelists only known settings and strips unknown keys', () => {
  const input = JSON.stringify({
    freediumFeature: false,
    jsonViewer: true,
    swaggerViewer: true,
    swaggerDefaultUi: 'redoc',
    maliciousKey: 'injected',
    historyDeletion: {
      enabled: true,
      interval: 'daily',
      retentionDays: 7,
      deleteOnStartup: false,
      excludePatterns: ['*.internal']
    }
  });

  const parsed = parseSettingsImport(input) as Record<string, unknown>;
  assert.equal(parsed.freediumFeature, false);
  assert.equal(parsed.jsonViewer, true);
  assert.equal(parsed.swaggerViewer, true);
  assert.equal(parsed.swaggerDefaultUi, 'redoc');
  assert.equal('maliciousKey' in parsed, false);
});

test('parseSettingsImport accepts rapidoc and ignores invalid swaggerDefaultUi values', () => {
  const validRapidoc = parseSettingsImport(
    JSON.stringify({ swaggerViewer: true, swaggerDefaultUi: 'rapidoc' })
  ) as Record<string, unknown>;
  assert.equal(validRapidoc.swaggerDefaultUi, 'rapidoc');

  const invalid = parseSettingsImport(
    JSON.stringify({ swaggerViewer: true, swaggerDefaultUi: 'invalid-ui' })
  ) as Record<string, unknown>;
  assert.equal(invalid.swaggerViewer, true);
  assert.equal('swaggerDefaultUi' in invalid, false);
});

test('parseSettingsImport rejects negative retentionDays', () => {
  const input = JSON.stringify({
    historyDeletion: { enabled: true, interval: 'daily', retentionDays: -5, deleteOnStartup: false, excludePatterns: [] }
  });
  assert.throws(() => parseSettingsImport(input), /retentionDays/);
});

test('parseProxyConfigImport validates profiles, ports, hosts, and rule references', () => {
  const validJson = JSON.stringify({
    enabled: true,
    profiles: [{ id: 'p1', name: 'Local', proxyType: 'http', host: '127.0.0.1', port: 8080 }],
    rules: [{ id: 'r1', name: 'Dev', enabled: true, profileId: 'p1', domainPatterns: ['*.dev'] }]
  });

  const config = parseProxyConfigImport(validJson);
  assert.equal(config.profiles.length, 1);
  assert.equal(config.rules[0].profileId, 'p1');

  const brokenRefJson = JSON.stringify({
    enabled: true,
    profiles: [{ id: 'p1', name: 'Local', proxyType: 'http', host: '127.0.0.1', port: 8080 }],
    rules: [{ id: 'r1', name: 'Broken', enabled: true, profileId: 'missing', domainPatterns: ['*.dev'] }]
  });
  assert.throws(() => parseProxyConfigImport(brokenRefJson), /unknown profileId/);
});

test('parseStorageImport validates structure and converts legacy cookie files', () => {
  const legacyJson = JSON.stringify({
    domain: 'example.com',
    url: 'https://example.com',
    cookies: [{ name: 'sid', value: 'abc' }, { bad: true }]
  });

  const parsed = parseStorageImport(legacyJson);
  assert.equal(parsed.domain, 'example.com');
  assert.equal(parsed.cookies.length, 1);
  assert.deepEqual(parsed.localStorage, {});
});
