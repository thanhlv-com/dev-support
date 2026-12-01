import { createAndDownloadImageZip } from '../../features/image-downloader/ImageZipService';
import { StorageManager } from '../../features/storage-manager/StorageManager';
import { normalizeSwaggerDefaultUi } from '../../features/swagger-viewer/swaggerSpecUtils';
import { isHttpUrl } from '../../utils/domain';
import { generateScreenshotFilename } from '../../utils/download';
import { PopupFeatureFlags, PopupToggleableFeature } from './FeatureTogglesSection';

interface SyncFeatureFlags {
  freediumFeature?: boolean;
  jsonViewer?: boolean;
  swaggerViewer?: boolean;
  swaggerDefaultUi?: SwaggerDefaultUi;
  imageDownloader?: boolean;
  historyDeletion?: HistoryDeletionConfig;
}

export async function loadActiveFeatureSummary(): Promise<{
  flags: PopupFeatureFlags;
  swaggerDefaultUi: SwaggerDefaultUi;
  activeCount: number;
}> {
  const result = (await chrome.storage.sync.get([
    'freediumFeature',
    'jsonViewer',
    'swaggerViewer',
    'swaggerDefaultUi',
    'imageDownloader',
    'historyDeletion'
  ])) as SyncFeatureFlags;

  const flags: PopupFeatureFlags = {
    freediumFeature: result.freediumFeature !== false,
    jsonViewer: result.jsonViewer !== false,
    swaggerViewer: result.swaggerViewer !== false,
    imageDownloader: result.imageDownloader !== false
  };
  const swaggerDefaultUi = normalizeSwaggerDefaultUi(result.swaggerDefaultUi);

  let activeCount = 0;
  if (flags.freediumFeature) activeCount++;
  if (flags.jsonViewer) activeCount++;
  if (flags.swaggerViewer) activeCount++;
  if (flags.imageDownloader) activeCount++;
  if (result.historyDeletion?.enabled) activeCount++;

  return { flags, swaggerDefaultUi, activeCount };
}

export async function persistSwaggerDefaultUi(ui: SwaggerDefaultUi): Promise<void> {
  await chrome.storage.sync.set({ swaggerDefaultUi: ui });
}

export async function queryCurrentWindowTab(): Promise<chrome.tabs.Tab | null> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab) {
    return activeTab;
  }
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs[0] || null;
}

// Self-contained function serialized by chrome.scripting.executeScript.
function scrapeTabImagesForPopup(): ImageInfo[] {
  const seen = new Set<string>();
  const collected: ImageInfo[] = [];

  document.querySelectorAll('img').forEach((img) => {
    if (!img.src || seen.has(img.src)) {
      return;
    }
    seen.add(img.src);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width < 32 && height < 32 && (width !== 0 || height !== 0)) {
      return;
    }
    const rawName = img.src.split('/').pop()?.split('?')[0] || `image_${Date.now()}.jpg`;
    collected.push({
      url: img.src,
      filename: rawName.replace(/[^a-zA-Z0-9.-]/g, '_'),
      width,
      height
    });
  });

  return collected;
}

export async function requestTabCapture(
  tab: chrome.tabs.Tab,
  fullPage: boolean
): Promise<{ success: boolean; error?: string }> {
  return chrome.runtime.sendMessage({
    action: 'captureScreen',
    options: {
      fullPage,
      format: 'png',
      quality: 90,
      filename: generateScreenshotFilename(tab.url, fullPage)
    }
  });
}

export async function deleteHistoryByRetention(retentionDays: number): Promise<{
  success: boolean;
  deletedCount: number;
  error?: string;
}> {
  const response = await chrome.runtime.sendMessage({
    action: 'deleteHistoryNow',
    historyConfig: {
      enabled: true,
      retentionDays,
      interval: 'daily',
      deleteOnStartup: false,
      excludePatterns: []
    }
  });

  return {
    success: Boolean(response?.success),
    deletedCount: response?.data?.deletedCount ?? 0,
    error: response?.error
  };
}

export async function executeTabStorageAction(
  tab: chrome.tabs.Tab,
  action: 'export' | 'clear'
): Promise<string> {
  const response = await chrome.runtime.sendMessage({
    action: action === 'export' ? 'exportStorage' : 'clearStorage',
    url: tab.url,
    tabId: tab.id
  });

  if (!response?.success) {
    throw new Error(response?.error || `Failed to ${action} storage`);
  }

  if (action === 'export') {
    StorageManager.getInstance().downloadStorageAsFile(response.data);
    return 'Storage exported successfully!';
  }

  const { domain, cookies, localStorage: localCount, sessionStorage: sessionCount, indexedDB } = response.data;
  const totalCleared = cookies + localCount + sessionCount + (indexedDB || 0);
  return `Cleared ${totalCleared} storage items for ${domain}`;
}

export async function collectAndZipTabImages(
  tabId: number,
  onProgress: (message: string) => void
): Promise<DownloadProgress | null> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: scrapeTabImagesForPopup
  });
  const images = results[0]?.result || [];

  if (images.length === 0) {
    return null;
  }

  return createAndDownloadImageZip(images, (state) => {
    onProgress(`Adding image ${state.completed + 1}/${state.total} to zip...`);
  });
}

export async function persistAndBroadcastFeatureToggle(
  feature: PopupToggleableFeature,
  enabled: boolean
): Promise<void> {
  await chrome.storage.sync.set({ [feature]: enabled });

  const tabs = await chrome.tabs.query({});
  const notifications = tabs
    .filter((tab): tab is chrome.tabs.Tab & { id: number; url: string } =>
      tab.id !== undefined && Boolean(tab.url) && isHttpUrl(tab.url!)
    )
    .map(async (tab) => {
      try {
        await chrome.tabs.sendMessage(tab.id, { action: 'toggleFeature', feature, enabled });
      } catch (tabError) {
        console.debug(`Tab ${tab.id} has no active content script:`, tabError);
      }
    });

  await Promise.allSettled(notifications);
}
