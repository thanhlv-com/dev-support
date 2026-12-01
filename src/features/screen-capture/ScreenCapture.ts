import { downloadBlob, generateScreenshotFilename } from '../../utils/download';

export interface ScreenCaptureOptions {
  format?: 'png' | 'jpeg';
  quality?: number;
  filename?: string;
  fullPage?: boolean;
}

export interface CaptureResponse {
  success: boolean;
  dataUrl?: string;
  filename?: string;
  error?: string;
}

export class ScreenCapture {
  private static instance: ScreenCapture | null = null;
  private isCapturing = false;

  private constructor() {}

  public static getInstance(): ScreenCapture {
    if (!ScreenCapture.instance) {
      ScreenCapture.instance = new ScreenCapture();
    }
    return ScreenCapture.instance;
  }

  public async captureFullPage(options: ScreenCaptureOptions = {}): Promise<CaptureResponse> {
    return this.capture({ ...options, fullPage: true });
  }

  public async captureVisible(options: ScreenCaptureOptions = {}): Promise<CaptureResponse> {
    return this.capture({ ...options, fullPage: false });
  }

  public isCapturingInProgress(): boolean {
    return this.isCapturing;
  }

  private async capture(options: ScreenCaptureOptions): Promise<CaptureResponse> {
    if (this.isCapturing) {
      return { success: false, error: 'Screen capture already in progress' };
    }

    this.isCapturing = true;
    try {
      const fullPage = Boolean(options.fullPage);
      const captureOptions: Required<ScreenCaptureOptions> = {
        format: options.format ?? 'png',
        quality: options.quality ?? 90,
        filename: options.filename ?? generateScreenshotFilename(window.location.href, fullPage),
        fullPage
      };

      const response = await this.requestScreenCapture(captureOptions);
      if (response.success && response.dataUrl) {
        await this.downloadImageDataUrl(response.dataUrl, captureOptions.filename);
        return {
          success: true,
          dataUrl: response.dataUrl,
          filename: captureOptions.filename
        };
      }

      return response;
    } catch (error) {
      console.error('Screen capture failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    } finally {
      this.isCapturing = false;
    }
  }

  private requestScreenCapture(options: Required<ScreenCaptureOptions>): Promise<CaptureResponse> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'captureScreen', options }, (response: CaptureResponse) => {
        if (chrome.runtime.lastError) {
          resolve({ success: false, error: chrome.runtime.lastError.message });
          return;
        }
        resolve(response);
      });
    });
  }

  private async downloadImageDataUrl(dataUrl: string, filename: string): Promise<void> {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    downloadBlob(blob, filename, 0);
  }
}

export const screenCapture = ScreenCapture.getInstance();
