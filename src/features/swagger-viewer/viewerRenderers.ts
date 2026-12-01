import { downloadBlob } from '../../utils/download';
import { buildSpecDownloadFilename } from './swaggerSpecUtils';

interface SwaggerBundleConfig {
  spec: Record<string, unknown>;
  dom_id: string;
  deepLinking?: boolean;
  filter?: boolean;
  displayRequestDuration?: boolean;
  presets?: unknown[];
  layout?: string;
}

interface SwaggerBundleFn {
  (config: SwaggerBundleConfig): unknown;
  presets: {
    apis: unknown;
  };
}

interface SwaggerViewerWindow extends Window {
  SwaggerUIBundle?: SwaggerBundleFn;
  SwaggerUIStandalonePreset?: unknown;
}

interface RapiDocElement extends HTMLElement {
  loadSpec: (spec: Record<string, unknown> | string) => Promise<void>;
}

const REDOC_READY_TYPE = 'DEV_SUPPORT_REDOC_READY';
const REDOC_SPEC_TYPE = 'DEV_SUPPORT_REDOC_SPEC';

function generateToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function cloneSpec(spec: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(spec)) as Record<string, unknown>;
}

export function mountSwaggerUiIntoDom(resolvedSpec: Record<string, unknown>): void {
  const swaggerWin = window as SwaggerViewerWindow;
  if (!swaggerWin.SwaggerUIBundle) {
    throw new Error('Swagger UI bundle failed to load.');
  }

  const presets = swaggerWin.SwaggerUIStandalonePreset
    ? [swaggerWin.SwaggerUIBundle.presets.apis, swaggerWin.SwaggerUIStandalonePreset]
    : [swaggerWin.SwaggerUIBundle.presets.apis];

  swaggerWin.SwaggerUIBundle({
    spec: cloneSpec(resolvedSpec),
    dom_id: '#swagger-ui',
    deepLinking: true,
    filter: true,
    displayRequestDuration: true,
    presets,
    layout: 'BaseLayout'
  });
}

export function mountRedocIframe(
  wrapper: HTMLElement,
  resolvedSpec: Record<string, unknown>
): () => void {
  const token = generateToken();
  const iframe = document.createElement('iframe');
  iframe.className = 'ds-redoc-frame';
  iframe.src = `redoc-viewer.html?token=${encodeURIComponent(token)}`;
  iframe.title = 'ReDoc API Documentation';
  const specCopy = cloneSpec(resolvedSpec);

  const onMessage = (event: MessageEvent): void => {
    if (event.source !== iframe.contentWindow) {
      return;
    }

    const data = event.data as { type?: string; token?: string } | null;
    if (!data || data.type !== REDOC_READY_TYPE || data.token !== token) {
      return;
    }

    iframe.contentWindow?.postMessage(
      { type: REDOC_SPEC_TYPE, token, spec: specCopy },
      '*'
    );
  };

  window.addEventListener('message', onMessage);
  wrapper.replaceChildren(iframe);

  return () => {
    window.removeEventListener('message', onMessage);
    iframe.remove();
  };
}

export async function mountRapiDocIntoDom(
  wrapper: HTMLElement,
  resolvedSpec: Record<string, unknown>
): Promise<void> {
  await customElements.whenDefined('rapi-doc');

  const rapiDoc = document.createElement('rapi-doc') as RapiDocElement;
  rapiDoc.setAttribute('render-style', 'read');
  rapiDoc.setAttribute('theme', 'dark');
  rapiDoc.setAttribute('show-header', 'false');
  rapiDoc.setAttribute('allow-try', 'true');
  rapiDoc.setAttribute('allow-authentication', 'true');
  rapiDoc.setAttribute('allow-search', 'true');
  rapiDoc.setAttribute('allow-advanced-search', 'true');
  rapiDoc.setAttribute('show-method-in-nav-bar', 'as-colored-block');
  rapiDoc.setAttribute('use-path-in-nav-bar', 'true');
  rapiDoc.setAttribute('schema-style', 'table');
  rapiDoc.style.cssText = 'display:block;width:100%;height:100%;';

  wrapper.replaceChildren(rapiDoc);
  await rapiDoc.loadSpec(cloneSpec(resolvedSpec));
}

export function downloadRawSpecFile(
  rawText: string,
  sourceUrl: string,
  format: 'json' | 'yaml'
): void {
  const mimeType = format === 'json'
    ? 'application/json;charset=utf-8'
    : 'application/x-yaml;charset=utf-8';
  const blob = new Blob([rawText], { type: mimeType });
  downloadBlob(blob, buildSpecDownloadFilename(sourceUrl, format), 0);
}

export async function copyTextWithButtonFeedback(text: string, button: HTMLElement): Promise<void> {
  const originalLabel = button.textContent || '📋 Copy';
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = '✅ Copied!';
  } catch (error) {
    console.error('Failed to copy OpenAPI spec:', error);
    button.textContent = '❌ Failed';
  } finally {
    setTimeout(() => {
      button.textContent = originalLabel;
    }, 2000);
  }
}
