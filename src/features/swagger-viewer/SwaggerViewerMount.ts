import { DetectedSwaggerDocument } from './swaggerDetector';

const SWAGGER_FRAME_ID = 'dev-support-swagger-viewer-frame';
const SWAGGER_READY_MESSAGE_TYPE = 'DEV_SUPPORT_SWAGGER_READY';
const SWAGGER_SPEC_MESSAGE_TYPE = 'DEV_SUPPORT_SWAGGER_SPEC';

function generateHandshakeToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class SwaggerViewerMount {
  private iframe: HTMLIFrameElement | null = null;
  private messageListener: ((event: MessageEvent) => void) | null = null;
  private originalBodyOverflow = '';
  private originalBodyMargin = '';
  private originalRawText: string | null = null;

  public isMounted(): boolean {
    return this.iframe !== null && document.contains(this.iframe);
  }

  public mount(
    detected: DetectedSwaggerDocument,
    sourceUrl: string,
    defaultUi: SwaggerDefaultUi = 'swagger'
  ): void {
    this.unmount(false);

    this.originalRawText = detected.rawText;
    this.originalBodyOverflow = document.body.style.overflow;
    this.originalBodyMargin = document.body.style.margin;

    const token = generateHandshakeToken();
    const viewerUrl = chrome.runtime.getURL(`swagger-viewer.html?token=${encodeURIComponent(token)}`);
    const extensionOrigin = new URL(viewerUrl).origin;

    const iframe = document.createElement('iframe');
    iframe.id = SWAGGER_FRAME_ID;
    iframe.src = viewerUrl;
    iframe.title = `${detected.title} - Swagger UI`;
    iframe.style.cssText = [
      'position: fixed',
      'inset: 0',
      'width: 100vw',
      'height: 100vh',
      'border: none',
      'margin: 0',
      'padding: 0',
      'z-index: 2147483646',
      'background: #fafafa'
    ].join(';');

    this.messageListener = (event: MessageEvent) => {
      if (event.origin !== extensionOrigin || event.source !== iframe.contentWindow) {
        return;
      }

      const data = event.data as { type?: string; token?: string } | null;
      if (!data || data.type !== SWAGGER_READY_MESSAGE_TYPE || data.token !== token) {
        return;
      }

      iframe.contentWindow?.postMessage(
        {
          type: SWAGGER_SPEC_MESSAGE_TYPE,
          token,
          payload: {
            spec: detected.spec,
            rawText: detected.rawText,
            sourceUrl,
            format: detected.format,
            specVersion: detected.specVersion,
            title: detected.title,
            defaultUi
          }
        },
        extensionOrigin
      );
    };

    window.addEventListener('message', this.messageListener);

    document.body.replaceChildren();
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
    document.body.appendChild(iframe);
    this.iframe = iframe;
  }

  public unmount(restoreRaw = true): void {
    if (this.messageListener) {
      window.removeEventListener('message', this.messageListener);
      this.messageListener = null;
    }

    const wasMounted = this.iframe !== null;
    this.iframe?.remove();
    this.iframe = null;
    document.getElementById(SWAGGER_FRAME_ID)?.remove();

    if (!wasMounted) {
      return;
    }

    document.body.style.overflow = this.originalBodyOverflow;
    document.body.style.margin = this.originalBodyMargin;

    if (restoreRaw && this.originalRawText !== null) {
      const pre = document.createElement('pre');
      pre.style.cssText = 'word-wrap: break-word; white-space: pre-wrap; margin: 8px;';
      pre.textContent = this.originalRawText;
      document.body.replaceChildren(pre);
    }
  }
}
