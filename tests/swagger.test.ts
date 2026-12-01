import assert from 'node:assert/strict';
import test from 'node:test';
import { buildYamlUrlDnrRule } from '../src/background/swaggerDnrManager';
import {
  detectSwaggerFromText,
  isSwaggerSpecObject
} from '../src/features/swagger-viewer/swaggerDetector';
import {
  buildSpecDownloadFilename,
  normalizeSwaggerDefaultUi,
  resolveSpecForSourceUrl
} from '../src/features/swagger-viewer/swaggerSpecUtils';

test('detectSwaggerFromText detects OpenAPI 3.x YAML with comments and separator', () => {
  const yamlDoc = [
    '# Sample OpenAPI specification',
    '---',
    'openapi: 3.0.3',
    'info:',
    '  title: Orders API',
    '  version: 1.0.0',
    'paths:',
    '  /orders:',
    '    get:',
    '      summary: List orders'
  ].join('\n');

  const detected = detectSwaggerFromText(yamlDoc);
  assert.equal(detected?.format, 'yaml');
  assert.equal(detected?.specVersion, 'OpenAPI 3.0.3');
  assert.equal(detected?.title, 'Orders API');
});

test('detectSwaggerFromText detects Swagger 2.0 JSON and OpenAPI 3.1 JSON', () => {
  const swagger2Json = JSON.stringify({
    swagger: '2.0',
    info: { title: 'Petstore', version: '2.0.0' },
    paths: { '/pets': {} }
  });
  const detected2 = detectSwaggerFromText(swagger2Json);
  assert.equal(detected2?.format, 'json');
  assert.equal(detected2?.specVersion, 'Swagger 2.0');
  assert.equal(detected2?.title, 'Petstore');

  const openApi31Json = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Webhooks API', version: '1.0.0' },
    webhooks: { newOrder: {} }
  });
  const detected31 = detectSwaggerFromText(openApi31Json);
  assert.equal(detected31?.format, 'json');
  assert.equal(detected31?.specVersion, 'OpenAPI 3.1.0');
});

test('detectSwaggerFromText rejects non-Swagger YAML, non-Swagger JSON, and broken syntax', () => {
  const dockerCompose = 'version: "3.9"\nservices:\n  web:\n    image: nginx:alpine\n';
  const normalJson = JSON.stringify({ products: [{ id: 1, title: 'Phone' }] });
  const invalidYaml = 'openapi: 3.0.0\ninfo:\n  title: [unclosed';

  assert.equal(detectSwaggerFromText(dockerCompose), null);
  assert.equal(detectSwaggerFromText(normalJson), null);
  assert.equal(detectSwaggerFromText(invalidYaml), null);
  assert.equal(isSwaggerSpecObject({ openapi: '3.0.0' }), false);
});

test('resolveSpecForSourceUrl resolves relative OpenAPI 3 servers without mutating input', () => {
  const originalSpec: Record<string, unknown> = {
    openapi: '3.0.3',
    info: { title: 'API', version: '1.0' },
    servers: [{ url: '/api/v1' }, { url: 'https://custom.example.com' }]
  };

  const resolved = resolveSpecForSourceUrl(originalSpec, 'https://docs.example.com/specs/openapi.yaml');
  assert.deepEqual(resolved.servers, [
    { url: 'https://docs.example.com/api/v1' },
    { url: 'https://custom.example.com' }
  ]);
  assert.deepEqual(originalSpec.servers, [{ url: '/api/v1' }, { url: 'https://custom.example.com' }]);
});

test('resolveSpecForSourceUrl populates missing Swagger 2.0 host and schemes', () => {
  const spec = { swagger: '2.0', info: { title: 'Legacy', version: '1.0' }, paths: {} };
  const resolved = resolveSpecForSourceUrl(spec, 'https://api.service.io:8443/v2/swagger.json');
  assert.equal(resolved.host, 'api.service.io:8443');
  assert.deepEqual(resolved.schemes, ['https']);
});

test('buildSpecDownloadFilename keeps valid extension or falls back by format', () => {
  assert.equal(buildSpecDownloadFilename('https://example.com/specs/petstore.yml', 'yaml'), 'petstore.yml');
  assert.equal(buildSpecDownloadFilename('https://example.com/v3/api-docs', 'json'), 'swagger-spec.json');
});

test('buildYamlUrlDnrRule matches .yaml and .yml URLs on main_frame and sets text/plain', () => {
  const rule = buildYamlUrlDnrRule();
  const regex = new RegExp(rule.condition.regexFilter || '', 'i');

  assert.equal(regex.test('http://quickgg.top/be-swagger-api/openapi-main-all.yaml'), true);
  assert.equal(regex.test('https://raw.githubusercontent.com/org/repo/main/api.yml?token=abc'), true);
  assert.equal(regex.test('https://example.com/api/swagger.json'), false);
  assert.deepEqual(rule.condition.resourceTypes, ['main_frame']);
  assert.equal(rule.action.responseHeaders?.[0]?.value, 'text/plain; charset=utf-8');
});

test('normalizeSwaggerDefaultUi supports swagger, redoc, rapidoc and falls back to swagger', () => {
  assert.equal(normalizeSwaggerDefaultUi('swagger'), 'swagger');
  assert.equal(normalizeSwaggerDefaultUi('redoc'), 'redoc');
  assert.equal(normalizeSwaggerDefaultUi('rapidoc'), 'rapidoc');
  assert.equal(normalizeSwaggerDefaultUi('unknown'), 'swagger');
  assert.equal(normalizeSwaggerDefaultUi(undefined), 'swagger');
});
