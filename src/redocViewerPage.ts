interface RedocGlobal {
  init: (
    specOrUrl: Record<string, unknown> | string,
    options: Record<string, unknown>,
    element: HTMLElement,
    callback?: (error?: Error) => void
  ) => void;
}

interface RedocWindow extends Window {
  Redoc?: RedocGlobal;
}

interface RedocSpecMessage {
  type: 'DEV_SUPPORT_REDOC_SPEC';
  token: string;
  spec: Record<string, unknown>;
}

const REDOC_READY_TYPE = 'DEV_SUPPORT_REDOC_READY';
const REDOC_SPEC_TYPE = 'DEV_SUPPORT_REDOC_SPEC';

function showError(message: string): void {
  const loading = document.getElementById('redoc-loading');
  const errorEl = document.getElementById('redoc-error');
  if (loading) loading.hidden = true;
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
}

function hideLoading(): void {
  const loading = document.getElementById('redoc-loading');
  if (loading) loading.hidden = true;
}

function initRedocPage(): void {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  if (!token || window.parent === window) {
    showError('ReDoc viewer must be opened from the Dev Support viewer.');
    return;
  }

  let rendered = false;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window.parent) {
      return;
    }

    const data = event.data as Partial<RedocSpecMessage> | null;
    if (!data || data.type !== REDOC_SPEC_TYPE || data.token !== token || !data.spec) {
      return;
    }

    if (rendered) {
      return;
    }
    rendered = true;

    const container = document.getElementById('redoc-container');
    const redoc = (window as RedocWindow).Redoc;
    if (!container || !redoc) {
      showError('ReDoc bundle failed to load.');
      return;
    }

    try {
      redoc.init(
        data.spec,
        {
          scrollYOffset: 0,
          hideDownloadButton: true,
          expandResponses: '200,201',
          pathInMiddlePanel: true
        },
        container,
        (error?: Error) => {
          if (error) {
            console.error('ReDoc render error:', error);
            showError(`Failed to render ReDoc: ${error.message}`);
            return;
          }
          hideLoading();
        }
      );
    } catch (error) {
      console.error('ReDoc initialization error:', error);
      showError(
        `Failed to initialize ReDoc: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  });

  window.parent.postMessage({ type: REDOC_READY_TYPE, token }, '*');
}

document.addEventListener('DOMContentLoaded', initRedocPage);
