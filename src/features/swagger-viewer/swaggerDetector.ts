import { load as loadYaml } from 'js-yaml';

export type SwaggerSourceFormat = 'json' | 'yaml';

export interface DetectedSwaggerDocument {
  format: SwaggerSourceFormat;
  specVersion: string;
  title: string;
  rawText: string;
  spec: Record<string, unknown>;
}

const RAW_NON_HTML_CONTENT_TYPES = [
  'application/json',
  'text/json',
  'application/yaml',
  'application/x-yaml',
  'text/yaml',
  'text/x-yaml',
  'text/plain',
  'application/vnd.oai.openapi',
  'application/octet-stream'
];

const SWAGGER_FILE_EXTENSION_REGEX = /\.(ya?ml|json)(\?|#|$)/i;
const OPENAPI_3_VERSION_REGEX = /^3\.\d+(\.\d+)?(-[\w.]+)?$/;
const YAML_SWAGGER_MARKER_REGEX = /(?:^|\r?\n)\s*['"]?(openapi|swagger)['"]?\s*:/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSwaggerSpecObject(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) {
    return false;
  }

  const hasStructure = isPlainObject(value.info)
    || isPlainObject(value.paths)
    || isPlainObject(value.webhooks)
    || isPlainObject(value.components);

  if (!hasStructure) {
    return false;
  }

  if (typeof value.openapi === 'string' && OPENAPI_3_VERSION_REGEX.test(value.openapi.trim())) {
    return true;
  }

  if (value.swagger === '2.0' || value.swagger === 2) {
    return true;
  }

  return false;
}

function hasQuickSwaggerMarker(trimmedText: string): boolean {
  if (trimmedText.startsWith('{')) {
    return trimmedText.includes('"openapi"') || trimmedText.includes('"swagger"');
  }

  return YAML_SWAGGER_MARKER_REGEX.test(trimmedText);
}

function parseRawSpecText(trimmedText: string): { format: SwaggerSourceFormat; parsed: unknown } | null {
  if (trimmedText.startsWith('{')) {
    try {
      return { format: 'json', parsed: JSON.parse(trimmedText) };
    } catch {
      return null;
    }
  }

  try {
    return { format: 'yaml', parsed: loadYaml(trimmedText) };
  } catch {
    return null;
  }
}

export function detectSwaggerFromText(rawText: string): DetectedSwaggerDocument | null {
  const trimmed = rawText.trim();
  if (!trimmed || !hasQuickSwaggerMarker(trimmed)) {
    return null;
  }

  const result = parseRawSpecText(trimmed);
  if (!result || !isSwaggerSpecObject(result.parsed)) {
    return null;
  }

  const spec = result.parsed;
  const specVersion = typeof spec.openapi === 'string'
    ? `OpenAPI ${spec.openapi}`
    : `Swagger ${String(spec.swagger)}`;

  const infoObj = isPlainObject(spec.info) ? spec.info : null;
  const title = typeof infoObj?.title === 'string' && infoObj.title.trim()
    ? infoObj.title.trim()
    : 'Swagger API Documentation';

  return {
    format: result.format,
    specVersion,
    title,
    rawText,
    spec
  };
}

function isRawDocumentPage(doc: Document, url: string): boolean {
  const contentType = (doc.contentType || '').toLowerCase();
  if (RAW_NON_HTML_CONTENT_TYPES.some((type) => contentType.includes(type))) {
    return true;
  }

  const body = doc.body;
  if (!body) {
    return false;
  }

  // Only inspect HTML-typed documents if Chrome wrapped a raw file inside <pre>.
  const hasRichMarkup = Boolean(body.querySelector('main, article, nav, header, form, table, h1'));
  if (hasRichMarkup) {
    return false;
  }

  const preElements = body.querySelectorAll('pre');
  if (preElements.length !== 1) {
    return false;
  }

  return SWAGGER_FILE_EXTENSION_REGEX.test(url) || url.startsWith('file://');
}

export function extractRawDocumentText(doc: Document, url: string): string | null {
  if (!isRawDocumentPage(doc, url)) {
    return null;
  }

  const preElement = doc.body?.querySelector('pre');
  const text = preElement ? preElement.textContent : doc.body?.textContent;
  return text && text.trim().length > 0 ? text : null;
}

export function detectSwaggerInDocument(
  doc: Document,
  url: string,
  cachedRawText?: string | null
): DetectedSwaggerDocument | null {
  const rawText = cachedRawText ?? extractRawDocumentText(doc, url);
  if (!rawText) {
    return null;
  }
  return detectSwaggerFromText(rawText);
}
