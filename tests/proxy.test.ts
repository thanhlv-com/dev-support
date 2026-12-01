import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generatePacScript,
  generateTestPacScript
} from '../src/features/proxy/PacScriptGenerator';
import { validateProxyConfiguration } from '../src/features/proxy/ProxyValidator';

test('generatePacScript strips passwords from embedded profiles', () => {
  const pac = generatePacScript({
    enabled: true,
    profiles: [
      {
        id: 'p1',
        name: 'Corp Proxy',
        proxyType: 'http',
        host: 'proxy.example.com',
        port: 8080,
        username: 'alice',
        password: 'super-secret-password'
      }
    ],
    rules: [
      {
        id: 'r1',
        name: 'Internal',
        enabled: true,
        profileId: 'p1',
        domainPatterns: ['*.internal.example.com'],
        bypassList: []
      }
    ]
  });

  assert.equal(pac.includes('super-secret-password'), false);
  assert.equal(pac.includes('proxy.example.com'), true);
});

test('generateTestPacScript blocks PAC script code injection via host field', () => {
  const maliciousPac = generateTestPacScript({
    id: 'p1',
    name: 'Evil',
    proxyType: 'http',
    host: '127.0.0.1:8080"; alert(1); //',
    port: 8080
  });

  assert.equal(maliciousPac.includes('alert(1)'), false);
  assert.equal(maliciousPac.includes('DIRECT'), true);
});

test('validateProxyConfiguration validates rules against imported profiles list', () => {
  const config: ProxyConfiguration = {
    enabled: true,
    profiles: [{ id: 'imported-1', name: 'Imported', proxyType: 'socks5', host: '10.0.0.1', port: 1080 }],
    rules: [{ id: 'rule-1', name: 'Rule', enabled: true, profileId: 'imported-1', domainPatterns: ['*.test.local'] }]
  };

  assert.equal(validateProxyConfiguration(config), true);
});
