import {
  normalizeSwaggerDefaultUi,
  resolveSpecForSourceUrl
} from './features/swagger-viewer/swaggerSpecUtils';
import {
  copyTextWithButtonFeedback,
  downloadRawSpecFile,
  mountRapiDocIntoDom,
  mountRedocIframe,
  mountSwaggerUiIntoDom
} from './features/swagger-viewer/viewerRenderers';

export type ViewerTabMode = SwaggerDefaultUi | 'raw';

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
  private rapidocRendered = false;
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
    const tabBindings: Array<[string, ViewerTabMode]> = [
      ['tab-swagger-ui', 'swagger'],
      ['tab-redoc', 'redoc'],
      ['tab-rapidoc', 'rapidoc'],
      ['tab-raw-source', 'raw']
    ];
    tabBindings.forEach(([id, mode]) => {
      document.getElementById(id)?.addEventListener('click', () => this.switchView(mode));
    });

    document.getElementById('btn-set-default')?.addEventListener('click', () => {
      void this.handleSetCurrentAsDefault();
    });

    const copyButton = document.getElementById('btn-copy-spec');
    copyButton?.addEventListener('click', () => {
      if (this.currentPayload) {
        void copyTextWithButtonFeedback(this.currentPayload.rawText, copyButton);
      }
    });

    document.getElementById('btn-download-spec')?.addEventListener('click', () => {
      if (this.currentPayload) {
        downloadRawSpecFile(
          this.currentPayload.rawText,
          this.currentPayload.sourceUrl,
          this.currentPayload.format
        );
      }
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
    this.defaultUi = normalizeSwaggerDefaultUi(payload.defaultUi);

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

    const views: Array<[ViewerTabMode, string, string]> = [
      ['swagger', 'swagger-ui', 'tab-swagger-ui'],
      ['redoc', 'redoc-wrapper', 'tab-redoc'],
      ['rapidoc', 'rapidoc-wrapper', 'tab-rapidoc'],
      ['raw', 'raw-source-view', 'tab-raw-source']
    ];

    views.forEach(([viewMode, panelId, tabId]) => {
      const panel = document.getElementById(panelId);
      if (panel) panel.hidden = mode !== viewMode;
      document.getElementById(tabId)?.classList.toggle('is-active', mode === viewMode);
    });

    this.ensureRendererInitialized(mode);
    this.updateDefaultButtonState();
  }

  private ensureRendererInitialized(mode: ViewerTabMode): void {
    if (!this.resolvedSpec || mode === 'raw') {
      return;
    }

    if (mode === 'swagger' && !this.swaggerRendered) {
      try {
        mountSwaggerUiIntoDom(this.resolvedSpec);
        this.swaggerRendered = true;
      } catch (error) {
        this.handleRenderFailure('Swagger UI', error);
      }
      return;
    }

    if (mode === 'redoc' && !this.redocRendered) {
      const wrapper = document.getElementById('redoc-wrapper');
      if (!wrapper) return;
      this.cleanupRedoc?.();
      this.cleanupRedoc = mountRedocIframe(wrapper, this.resolvedSpec);
      this.redocRendered = true;
      return;
    }

    if (mode === 'rapidoc' && !this.rapidocRendered) {
      const wrapper = document.getElementById('rapidoc-wrapper');
      if (!wrapper) return;
      this.rapidocRendered = true;
      void mountRapiDocIntoDom(wrapper, this.resolvedSpec).catch((error: unknown) => {
        this.rapidocRendered = false;
        this.handleRenderFailure('RapiDoc', error);
      });
    }
  }

  private handleRenderFailure(rendererName: string, error: unknown): void {
    console.error(`Failed to render ${rendererName}:`, error);
    this.showError(
      `Failed to render ${rendererName}: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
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
    if (this.activeMode === 'raw') {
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
