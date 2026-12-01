import { resolveSpecForSourceUrl } from './features/swagger-viewer/swaggerSpecUtils';
import {
  copyTextWithButtonFeedback,
  downloadRawSpecFile,
  mountRedocIframe,
  mountSwaggerUiIntoDom
} from './features/swagger-viewer/viewerRenderers';

export type ViewerTabMode = 'swagger' | 'redoc' | 'raw';

export interface SwaggerSpecPayload {
  spec: Record<string, unknown>;
  rawText: string;
  sourceUrl: string;
  format: 'json' | 'yaml';
  specVersion: string;
  title: string;
  defaultUi?: SwaggerDefaultUi;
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
  private resolvedSpec: Record<string, unknown> | null = null;
  private activeMode: ViewerTabMode = 'swagger';
  private defaultUi: SwaggerDefaultUi = 'swagger';
  private swaggerRendered = false;
  private redocRendered = false;
  private cleanupRedoc: (() => void) | null = null;

  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.handshakeToken = params.get('token') || '';
    this.bindToolbarActions();
    this.listenForSpecMessage();
    this.notifyParentReady();
    window.addEventListener('beforeunload', () => this.cleanupRedoc?.(), { once: true });
  }

  private bindToolbarActions(): void {
    document.getElementById('tab-swagger-ui')?.addEventListener('click', () => this.switchView('swagger'));
    document.getElementById('tab-redoc')?.addEventListener('click', () => this.switchView('redoc'));
    document.getElementById('tab-raw-source')?.addEventListener('click', () => this.switchView('raw'));

    const defaultBtn = document.getElementById('btn-set-default');
    defaultBtn?.addEventListener('click', () => {
      void this.handleSetCurrentAsDefault();
    });

    const copyButton = document.getElementById('btn-copy-spec');
    copyButton?.addEventListener('click', () => {
      void this.handleCopyRaw(copyButton);
    });

    document.getElementById('btn-download-spec')?.addEventListener('click', () => {
      this.handleDownloadRaw();
    });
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

      this.initializePayload(data.payload);
    });
  }

  private notifyParentReady(): void {
    if (!this.handshakeToken || window.parent === window) {
      this.showError('OpenAPI Viewer must be launched from a Swagger/OpenAPI page.');
      return;
    }

    window.parent.postMessage(
      { type: SWAGGER_READY_MESSAGE_TYPE, token: this.handshakeToken },
      '*'
    );
  }

  private initializePayload(payload: SwaggerSpecPayload): void {
    if (this.currentPayload) {
      return;
    }

    this.currentPayload = payload;
    this.resolvedSpec = resolveSpecForSourceUrl(payload.spec, payload.sourceUrl);
    this.defaultUi = payload.defaultUi === 'redoc' ? 'redoc' : 'swagger';

    document.title = `${payload.title} - OpenAPI Viewer`;
    this.updateHeaderMeta(payload);

    const rawContainer = document.getElementById('raw-source-view');
    if (rawContainer) {
      rawContainer.textContent = payload.rawText;
    }

    this.hideLoading();
    this.switchView(this.defaultUi);
  }

  private updateHeaderMeta(payload: SwaggerSpecPayload): void {
    const versionBadge = document.getElementById('swagger-version-badge');
    const formatBadge = document.getElementById('swagger-format-badge');
    const sourceUrlEl = document.getElementById('swagger-source-url');

    if (versionBadge) versionBadge.textContent = payload.specVersion;
    if (formatBadge) formatBadge.textContent = payload.format.toUpperCase();
    if (sourceUrlEl) {
      sourceUrlEl.textContent = payload.sourceUrl;
      sourceUrlEl.title = payload.sourceUrl;
    }
  }

  private switchView(mode: ViewerTabMode): void {
    this.activeMode = mode;

    const swaggerEl = document.getElementById('swagger-ui');
    const redocEl = document.getElementById('redoc-wrapper');
    const rawEl = document.getElementById('raw-source-view');

    if (swaggerEl) swaggerEl.hidden = mode !== 'swagger';
    if (redocEl) redocEl.hidden = mode !== 'redoc';
    if (rawEl) rawEl.hidden = mode !== 'raw';

    document.getElementById('tab-swagger-ui')?.classList.toggle('is-active', mode === 'swagger');
    document.getElementById('tab-redoc')?.classList.toggle('is-active', mode === 'redoc');
    document.getElementById('tab-raw-source')?.classList.toggle('is-active', mode === 'raw');

    this.ensureRendererInitialized(mode, redocEl);
    this.updateDefaultButtonState();
  }

  private ensureRendererInitialized(mode: ViewerTabMode, redocWrapper: HTMLElement | null): void {
    if (!this.resolvedSpec) {
      return;
    }

    if (mode === 'swagger' && !this.swaggerRendered) {
      try {
        mountSwaggerUiIntoDom(this.resolvedSpec);
        this.swaggerRendered = true;
      } catch (error) {
        console.error('Failed to render Swagger UI:', error);
        this.showError(
          `Failed to render Swagger UI: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
      return;
    }

    if (mode === 'redoc' && !this.redocRendered && redocWrapper) {
      this.cleanupRedoc?.();
      this.cleanupRedoc = mountRedocIframe(redocWrapper, this.resolvedSpec);
      this.redocRendered = true;
    }
  }

  private updateDefaultButtonState(): void {
    const button = document.getElementById('btn-set-default');
    if (!button) {
      return;
    }

    if (this.activeMode === 'raw') {
      button.hidden = true;
      return;
    }

    button.hidden = false;
    const isDefault = this.activeMode === this.defaultUi;
    button.classList.toggle('is-default', isDefault);
    button.textContent = isDefault ? '★ Default' : '☆ Set Default';
  }

  private async handleSetCurrentAsDefault(): Promise<void> {
    if (this.activeMode !== 'swagger' && this.activeMode !== 'redoc') {
      return;
    }

    const nextDefault: SwaggerDefaultUi = this.activeMode;
    try {
      await chrome.storage.sync.set({ swaggerDefaultUi: nextDefault });
      this.defaultUi = nextDefault;
      this.updateDefaultButtonState();
    } catch (error) {
      console.error('Failed to save default OpenAPI UI:', error);
    }
  }

  private async handleCopyRaw(button: HTMLElement): Promise<void> {
    if (!this.currentPayload) {
      return;
    }
    await copyTextWithButtonFeedback(this.currentPayload.rawText, button);
  }

  private handleDownloadRaw(): void {
    if (!this.currentPayload) {
      return;
    }
    downloadRawSpecFile(
      this.currentPayload.rawText,
      this.currentPayload.sourceUrl,
      this.currentPayload.format
    );
  }

  private hideLoading(): void {
    const loading = document.getElementById('swagger-loading');
    if (loading) loading.hidden = true;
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
