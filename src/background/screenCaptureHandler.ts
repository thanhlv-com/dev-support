import { trackAnalyticsEvent } from './analyticsService';
import { ExtensionResponse, ScreenCaptureRequestOptions } from './backgroundTypes';

interface PageDimensions {
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  scrollX: number;
  scrollY: number;
}

interface StitchImagesParams {
  dataUrls: string[];
  width: number;
  totalHeight: number;
  sectionHeight: number;
}

const MAX_SCROLL_CAPTURES = 10;

function normalizeCaptureOptions(
  options: ScreenCaptureRequestOptions
): chrome.extensionTypes.ImageDetails {
  const rawQuality = options.quality ?? 90;
  const normalizedQuality = rawQuality > 1 ? Math.round(rawQuality) : Math.round(rawQuality * 100);
  return {
    format: options.format ?? 'png',
    quality: Math.min(100, Math.max(0, normalizedQuality))
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to convert stitched blob to data URL'));
    reader.readAsDataURL(blob);
  });
}

async function stitchCapturedImages(params: StitchImagesParams): Promise<string> {
  if (params.dataUrls.length === 0) {
    throw new Error('No image sections provided for stitching');
  }

  const canvas = new OffscreenCanvas(params.width, params.totalHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize OffscreenCanvas 2D context');
  }

  const bitmaps: ImageBitmap[] = [];
  try {
    for (const dataUrl of params.dataUrls) {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      bitmaps.push(await createImageBitmap(blob));
    }

    bitmaps.forEach((bitmap, index) => {
      const offsetY = index * params.sectionHeight;
      ctx.drawImage(bitmap, 0, offsetY);
    });
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }

  const mergedBlob = await canvas.convertToBlob({ type: 'image/png' });
  return blobToDataUrl(mergedBlob);
}

async function captureVisibleTab(
  windowId: number | undefined,
  options: ScreenCaptureRequestOptions
): Promise<string> {
  const captureOpts = normalizeCaptureOptions(options);
  return windowId !== undefined
    ? chrome.tabs.captureVisibleTab(windowId, captureOpts)
    : chrome.tabs.captureVisibleTab(captureOpts);
}

async function scrollTabTo(tabId: number, x: number, y: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (scrollX: number, scrollY: number) => window.scrollTo(scrollX, scrollY),
    args: [x, y]
  });
}

async function captureFullPageWithScrolling(
  tabId: number,
  windowId: number | undefined,
  options: ScreenCaptureRequestOptions
): Promise<string> {
  const [dimensionResult] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (): PageDimensions => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollX: window.scrollX,
      scrollY: window.scrollY
    })
  });

  const dims = dimensionResult?.result;
  if (!dims) {
    throw new Error('Could not read page dimensions');
  }

  if (dims.scrollHeight <= dims.clientHeight) {
    return captureVisibleTab(windowId, options);
  }

  const numCaptures = Math.ceil(dims.scrollHeight / dims.clientHeight);
  if (numCaptures > MAX_SCROLL_CAPTURES) {
    throw new Error(`Page too long (${numCaptures} captures needed). Maximum ${MAX_SCROLL_CAPTURES} allowed.`);
  }

  const captures: string[] = [];
  try {
    for (let i = 0; i < numCaptures; i++) {
      await scrollTabTo(tabId, 0, i * dims.clientHeight);
      await new Promise((resolve) => setTimeout(resolve, 300));
      captures.push(await captureVisibleTab(windowId, options));

      if (i < numCaptures - 1) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  } finally {
    await scrollTabTo(tabId, dims.scrollX, dims.scrollY);
  }

  return stitchCapturedImages({
    dataUrls: captures,
    width: dims.clientWidth,
    totalHeight: dims.scrollHeight,
    sectionHeight: dims.clientHeight
  });
}

async function resolveTargetTab(
  sender: chrome.runtime.MessageSender
): Promise<{ tabId: number; windowId?: number } | null> {
  if (sender.tab?.id !== undefined) {
    return { tabId: sender.tab.id, windowId: sender.tab.windowId };
  }

  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id === undefined) {
    return null;
  }

  return { tabId: activeTab.id, windowId: activeTab.windowId };
}

export async function handleScreenCaptureRequest(
  options: ScreenCaptureRequestOptions,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: ExtensionResponse) => void
): Promise<void> {
  try {
    const target = await resolveTargetTab(sender);
    if (!target) {
      sendResponse({
        success: false,
        error: 'No active tab found. Please open a tab and try again.'
      });
      return;
    }

    const finalDataUrl = options.fullPage
      ? await captureFullPageWithScrolling(target.tabId, target.windowId, options)
      : await captureVisibleTab(target.windowId, options);

    try {
      await chrome.downloads.download({
        url: finalDataUrl,
        filename: options.filename,
        saveAs: false
      });
    } catch (downloadError) {
      console.error('chrome.downloads failed, returning dataUrl fallback:', downloadError);
    }

    sendResponse({ success: true, dataUrl: finalDataUrl, filename: options.filename });
    trackAnalyticsEvent('screen_capture', {
      fullPage: Boolean(options.fullPage),
      format: options.format ?? 'png',
      timestamp: Date.now(),
      url: sender.tab?.url || 'unknown'
    });
  } catch (error) {
    console.error('Screen capture failed:', error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Screen capture failed'
    });
  }
}
