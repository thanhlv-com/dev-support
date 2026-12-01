import assert from 'node:assert/strict';
import test from 'node:test';
import {
  escapeRegExp,
  isHttpUrl,
  isMediumUrl,
  isValidHostname,
  matchDomainPatterns,
  shouldExcludeUrl
} from '../src/utils/domain';

test('isMediumUrl only matches authentic Medium hosts and rejects spoofed URLs', () => {
  assert.equal(isMediumUrl('https://medium.com/some-article'), true);
  assert.equal(isMediumUrl('https://blog.medium.com/post'), true);
  assert.equal(isMediumUrl('https://towardsdatascience.com/ml-guide'), true);
  assert.equal(isMediumUrl('https://evil.com/?q=medium.com'), false);
  assert.equal(isMediumUrl('https://notmedium.com/article'), false);
  assert.equal(isMediumUrl('not-a-valid-url'), false);
});

test('isHttpUrl validates only http and https schemes', () => {
  assert.equal(isHttpUrl('https://example.com'), true);
  assert.equal(isHttpUrl('http://localhost:3000'), true);
  assert.equal(isHttpUrl('chrome://extensions'), false);
  assert.equal(isHttpUrl('javascript:alert(1)'), false);
});

test('matchDomainPatterns matches wildcards safely without regex crash', () => {
  assert.equal(matchDomainPatterns('https://api.example.com/v1', ['*.example.com']), true);
  assert.equal(matchDomainPatterns('https://other.org', ['*.example.com']), false);
  assert.equal(matchDomainPatterns('https://api.example.com', ['[invalid(']), false);
});

test('shouldExcludeUrl excludes matching patterns and ignores blanks', () => {
  assert.equal(shouldExcludeUrl('https://bank.example.com/login', ['*bank*', '']), true);
  assert.equal(shouldExcludeUrl('https://news.example.com', ['*bank*']), false);
});

test('isValidHostname validates IPv4 and domain names and rejects injection strings', () => {
  assert.equal(isValidHostname('127.0.0.1'), true);
  assert.equal(isValidHostname('proxy.company.internal'), true);
  assert.equal(isValidHostname('999.0.0.1'), false);
  assert.equal(isValidHostname('evil.com"; alert(1); //'), false);
  assert.equal(isValidHostname('http://proxy.com'), false);
});

test('escapeRegExp neutralizes regex metacharacters', () => {
  assert.equal(escapeRegExp('a+b(c)[d].*'), 'a\\+b\\(c\\)\\[d\\]\\.\\*');
});
