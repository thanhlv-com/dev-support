import { normalizeSwaggerDefaultUi } from '../features/swagger-viewer/swaggerSpecUtils';

const JSON_VIEWER_STYLES_ID = 'dev-support-json-viewer-styles';
const JSON_URL_PATTERNS = [/\/api\//, /\.json(\?|$)/, /\/rest\//, /\/graphql/, /\/v\d+\//];

export function isJsonPage(): boolean {
  const contentType = document.contentType
    || document.querySelector('meta[http-equiv="Content-Type"]')?.getAttribute('content')
    || '';

  if (contentType.includes('application/json')) {
    return true;
  }

  const bodyText = document.body?.textContent?.trim() || '';
  if (!bodyText || (!bodyText.startsWith('{') && !bodyText.startsWith('['))) {
    return false;
  }

  try {
    JSON.parse(bodyText);
    return true;
  } catch {
    return JSON_URL_PATTERNS.some((pattern) => pattern.test(window.location.href))
      && contentType.includes('json');
  }
}

export function loadJsonViewerStylesheet(): void {
  if (document.getElementById(JSON_VIEWER_STYLES_ID)) {
    return;
  }

  const link = document.createElement('link');
  link.id = JSON_VIEWER_STYLES_ID;
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('assets/styles/json-viewer.css');
  document.head.appendChild(link);
}

export function removeJsonViewerStylesheet(): void {
  document.getElementById(JSON_VIEWER_STYLES_ID)?.remove();
}

export async function loadContentFeaturePreferences(): Promise<{
  features: FeatureState;
  swaggerDefaultUi: SwaggerDefaultUi;
}> {
  const result = (await chrome.storage.sync.get([
    'freediumFeature',
    'jsonViewer',
    'swaggerViewer',
    'swaggerDefaultUi',
    'imageDownloader'
  ])) as Partial<FeatureSettings>;

  return {
    features: {
      freediumFeature: result.freediumFeature !== false,
      jsonViewer: result.jsonViewer !== false,
      swaggerViewer: result.swaggerViewer !== false,
      imageDownloader: result.imageDownloader !== false
    },
    swaggerDefaultUi: normalizeSwaggerDefaultUi(result.swaggerDefaultUi)
  };
}
