import { collectPageImages } from './ImageCollector';
import { createAndDownloadImageZip } from './ImageZipService';

const DOWNLOADER_CONTAINER_ID = 'dev-support-image-downloader';
const DOWNLOADER_STYLES_ID = 'dev-support-image-downloader-styles';
const PROGRESS_OVERLAY_ID = 'image-downloader-progress';

export type { ImageInfo, DownloadProgress };

export class ImageDownloader {
  private static instance: ImageDownloader | null = null;
  private downloadInProgress = false;

  public static getInstance(): ImageDownloader {
    if (!ImageDownloader.instance) {
      ImageDownloader.instance = new ImageDownloader();
    }
    return ImageDownloader.instance;
  }

  public async collectImages(): Promise<ImageInfo[]> {
    return collectPageImages();
  }

  public async downloadAllImages(
    images: ImageInfo[],
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<DownloadProgress> {
    if (this.downloadInProgress) {
      throw new Error('Download already in progress');
    }

    this.downloadInProgress = true;
    try {
      return await createAndDownloadImageZip(images, onProgress);
    } finally {
      this.downloadInProgress = false;
    }
  }

  public createDownloadUI(): HTMLElement {
    this.ensureStylesheetLoaded();

    const container = document.createElement('div');
    container.id = DOWNLOADER_CONTAINER_ID;

    const button = document.createElement('div');
    button.className = 'image-downloader-button';
    button.title = 'Download All Images as Zip File';

    const iconMarkup = [
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">',
      '<path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      '<polyline points="7,10 12,15 17,10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      '<line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      '</svg>'
    ].join('');
    button.innerHTML = iconMarkup;

    const label = document.createElement('span');
    label.className = 'downloader-text';
    label.textContent = 'Zip All';
    button.appendChild(label);

    button.addEventListener('click', (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      void this.startImageDownload();
    });

    container.appendChild(button);
    return container;
  }

  public removeDownloaderUI(): void {
    document.getElementById(DOWNLOADER_CONTAINER_ID)?.remove();
    document.getElementById(DOWNLOADER_STYLES_ID)?.remove();
    this.hideProgressOverlay();
  }

  private ensureStylesheetLoaded(): void {
    if (document.getElementById(DOWNLOADER_STYLES_ID)) {
      return;
    }

    const link = document.createElement('link');
    link.id = DOWNLOADER_STYLES_ID;
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('assets/styles/image-downloader.css');
    document.head.appendChild(link);
  }

  private async startImageDownload(): Promise<void> {
    try {
      this.showProgressOverlay();
      const images = await this.collectImages();

      if (images.length === 0) {
        this.hideProgressOverlay();
        alert('No images found on this page.');
        return;
      }

      if (!confirm(`Found ${images.length} images. Do you want to download them as a zip file?`)) {
        this.hideProgressOverlay();
        return;
      }

      const progress = await this.downloadAllImages(images, (state) => {
        this.updateProgressOverlay(state);
      });

      setTimeout(() => {
        this.hideProgressOverlay();
        alert(`Zip file created and downloaded!\n✅ ${progress.completed} images included\n❌ ${progress.failed} failed`);
      }, 1000);
    } catch (error) {
      this.hideProgressOverlay();
      console.error('Image download failed:', error);
      alert(`Download failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private showProgressOverlay(): void {
    this.hideProgressOverlay();

    const overlay = document.createElement('div');
    overlay.id = PROGRESS_OVERLAY_ID;
    overlay.className = 'image-downloader-progress';

    const title = document.createElement('div');
    title.textContent = '📦 Creating zip file...';

    const bar = document.createElement('div');
    bar.className = 'progress-bar';

    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = '0%';
    bar.appendChild(fill);

    const statusText = document.createElement('div');
    statusText.className = 'progress-text';
    statusText.textContent = 'Preparing images...';

    overlay.append(title, bar, statusText);
    document.body.appendChild(overlay);
  }

  private updateProgressOverlay(progress: DownloadProgress): void {
    const overlay = document.getElementById(PROGRESS_OVERLAY_ID);
    if (!overlay) {
      return;
    }

    const percentage = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0;
    const progressFill = overlay.querySelector('.progress-fill') as HTMLElement | null;
    const progressText = overlay.querySelector('.progress-text') as HTMLElement | null;

    if (progressFill) {
      progressFill.style.width = `${percentage}%`;
    }
    if (progressText) {
      progressText.textContent = `${progress.completed}/${progress.total} images added to zip`;
    }
  }

  private hideProgressOverlay(): void {
    document.getElementById(PROGRESS_OVERLAY_ID)?.remove();
  }
}
