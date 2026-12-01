import {
  buildSpecDownloadFilename,
  resolveSpecForSourceUrl
} from './features/swagger-viewer/swaggerSpecUtils';
import { downloadBlob } from './utils/download';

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

export interface SwaggerSpecPayload {
  spec: Record<string, unknown>;
  rawText: string;
  sourceUrl: string;
  format: 'json' | 'yaml';
  specVersion: string;
  title: string;
}

interface SwaggerSpecMessage {
  type: 'DEV_SUPPORT_SWAGGER_SPEC';
  token: string;
  payload: SwaggerSpecPayload;
}

const SWAGGER_READY_MESSAGE_TYPE = 'DEV_SUPPORT_SWAGGER_READY';
const SWAGGER_SPEC_MESSAGE_TYPE = 'DEV_SUPPORT_SWAGGER_SPEC';

class SwaggerViewerPageController {
  private readonly handshakeToken: string;
  private currentPayload: SwaggerSpecPayload | null = null;
  private initialized = false;

  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.handshakeToken = params.get('token') || '';
    this.bindToolbarActions();
    this.listenForSpecMessage();
    this.notifyParentReady();
  }

  private bindToolbarActions(): void {
    const swaggerTab = document.getElementById('tab-swagger-ui');
    const rawTab = document.getElementById('tab-raw-source');
    const copyButton = document.getElementById('btn-copy-spec');
    const downloadButton = document.getElementById('btn-download-spec');

    swaggerTab?.addEventListener('click', () => this.switchView('swagger'));
    rawTab?.addEventListener('click', () => this.switchView('raw'));
    copyButton?.addEventListener('click', () => {
      void this.handleCopyRaw(copyButton);
    });
    downloadButton?.addEventListener('click', () => this.handleDownloadRaw());
  }

  private listenForSpecMessage(): void {
    window.addEventListener('message', (event: MessageEvent) => {
      if (event.source !== window.parent) {
        return;
      }

      const data = event.data as Partial<SwaggerSpecMessage> | null;
      if (!data || data.type !== SWAGGER_SPEC_MESSAGE_TYPE) {
        return;
      }
      if (!this.handshakeToken || data.token !== this.handshakeToken || !data.payload) {
        return;
      }

      this.renderPayload(data.payload);
    });
  }

  private notifyParentReady(): void {
    if (!this.handshakeToken || window.parent === window) {
      this.showError('Swagger Viewer must be launched from a Swagger/OpenAPI page.');
      return;
    }

    window.parent.postMessage(
      { type: SWAGGER_READY_MESSAGE_TYPE, token: this.handshakeToken },
      '*'
    );
  }

  private renderPayload(payload: SwaggerSpecPayload): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    this.currentPayload = payload;

    document.title = `${payload.title} - Swagger UI`;
    this.updateHeaderMeta(payload);

    const rawContainer = document.getElementById('raw-source-view');
    if (rawContainer) {
      rawContainer.textContent = payload.rawText;
    }

    const swaggerWin = window as SwaggerViewerWindow;
    if (!swaggerWin.SwaggerUIBundle) {
      this.showError('Swagger UI bundle failed to load.');
      return;
    }

    try {
      const resolvedSpec = resolveSpecForSourceUrl(payload.spec, payload.sourceUrl);
      const presets = swaggerWin.SwaggerUIStandalonePreset
        ? [swaggerWin.SwaggerUIBundle.presets.apis, swaggerWin.SwaggerUIStandalonePreset]
        : [swaggerWin.SwaggerUIBundle.presets.apis];

      swaggerWin.SwaggerUIBundle({
        spec: resolvedSpec,
        dom_id: '#swagger-ui',
        deepLinking: true,
        filter: true,
        displayRequestDuration: true,
        presets,
        layout: 'BaseLayout'
      });

      this.hideLoading();
    } catch (error) {
      console.error('Failed to initialize Swagger UI:', error);
      this.showError(
        `Failed to render Swagger UI: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private updateHeaderMeta(payload: SwaggerSpecPayload): void {
    const versionBadge = document.getElementById('swagger-version-badge');
    const formatBadge = document.getElementById('swagger-format-badge');
    const sourceUrlEl = document.getElementById('swagger-source-url');

    if (versionBadge) {
      versionBadge.textContent = payload.specVersion;
    }
    if (formatBadge) {
      formatBadge.textContent = payload.format.toUpperCase();
    }
    if (sourceUrlEl) {
      sourceUrlEl.textContent = payload.sourceUrl;
      sourceUrlEl.title = payload.sourceUrl;
    }
  }

  private switchView(mode: 'swagger' | 'raw'): void {
    const swaggerContainer = document.getElementById('swagger-ui');
    const rawContainer = document.getElementById('raw-source-view');
    const swaggerTab = document.getElementById('tab-swagger-ui');
    const rawTab = document.getElementById('tab-raw-source');

    const isRaw = mode === 'raw';
    if (swaggerContainer) swaggerContainer.hidden = isRaw;
    if (rawContainer) rawContainer.hidden = !isRaw;
    swaggerTab?.classList.toggle('is-active', !isRaw);
    rawTab?.classList.toggle('is-active', isRaw);
  }

  private async handleCopyRaw(button: HTMLElement): Promise<void> {
    if (!this.currentPayload) {
      return;
    }

    const originalLabel = button.textContent || '📋 Copy';
    try {
      await navigator.clipboard.writeText(this.currentPayload.rawText);
      button.textContent = '✅ Copied!';
    } catch (error) {
      console.error('Failed to copy Swagger spec:', error);
      button.textContent = '❌ Failed';
    } finally {
      setTimeout(() => {
        button.textContent = originalLabel;
      }, 2000);
    }
  }

  private handleDownloadRaw(): void {
    if (!this.currentPayload) {
      return;
    }

    const mimeType = this.currentPayload.format === 'json'
      ? 'application/json;charset=utf-8'
      : 'application/x-yaml;charset=utf-8';
    const blob = new Blob([this.currentPayload.rawText], { type: mimeType });
    const filename = buildSpecDownloadFilename(
      this.currentPayload.sourceUrl,
      this.currentPayload.format
    );
    downloadBlob(blob, filename, 0);
  }

  private hideLoading(): void {
    const loading = document.getElementById('swagger-loading');
    if (loading) {
      loading.hidden = true;
    }
  }

  private showError(message: string): void {
    this.hideLoading();
    const errorEl = document.getElementById('swagger-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new SwaggerViewerPageController();
});
