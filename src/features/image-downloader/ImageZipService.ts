import JSZip from 'jszip';
import { buildUniqueFilename, downloadBlob } from '../../utils/download';

export interface ImageZipProgressCallback {
  (progress: DownloadProgress): void;
}

async function fetchImageBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  return response.blob();
}

export async function createAndDownloadImageZip(
  images: ImageInfo[],
  onProgress?: ImageZipProgressCallback
): Promise<DownloadProgress> {
  if (images.length === 0) {
    throw new Error('No images provided to archive');
  }

  const zip = new JSZip();
  const usedNames = new Set<string>();
  const errors: string[] = [];
  let completed = 0;
  let failed = 0;

  for (const image of images) {
    onProgress?.({ total: images.length, completed, failed, errors: [...errors] });

    try {
      const blob = await fetchImageBlob(image.url);
      const uniqueName = buildUniqueFilename(image.filename, usedNames);
      zip.file(uniqueName, blob);
      completed++;
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : 'Unknown error';
      errors.push(`Failed to download ${image.filename}: ${message}`);
    }
  }

  const finalProgress: DownloadProgress = {
    total: images.length,
    completed,
    failed,
    errors
  };
  onProgress?.(finalProgress);

  if (completed === 0) {
    throw new Error('No images were successfully downloaded');
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
  downloadBlob(zipBlob, `images-${timestamp}.zip`, 1000);

  return finalProgress;
}
