export function downloadBlob(blob: Blob, filename: string, revokeDelayMs = 1000): void {
  const objectUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement('a');
  downloadLink.href = objectUrl;
  downloadLink.download = filename;
  downloadLink.style.display = 'none';

  try {
    document.body.appendChild(downloadLink);
    downloadLink.click();
  } finally {
    if (downloadLink.parentNode) {
      downloadLink.parentNode.removeChild(downloadLink);
    }
    if (revokeDelayMs > 0) {
      setTimeout(() => URL.revokeObjectURL(objectUrl), revokeDelayMs);
    } else {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export function downloadJson(data: unknown, filename: string): void {
  const jsonContent = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  downloadBlob(blob, filename, 0);
}

export function generateScreenshotFilename(url: string | undefined, fullPage: boolean): string {
  const timestamp = new Date()
    .toISOString()
    .replace(/:/g, '-')
    .replace(/\./g, '-')
    .substring(0, 19);

  let domain = 'unknown';
  if (url) {
    try {
      domain = new URL(url).hostname.replace(/[^a-zA-Z0-9]/g, '-');
    } catch {
      domain = 'unknown';
    }
  }

  const captureType = fullPage ? 'fullpage' : 'visible';
  return `screenshot-${captureType}-${domain}-${timestamp}.png`;
}

export function sanitizeZipFilename(filename: string): string {
  let sanitized = filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();

  if (sanitized.startsWith('.') || sanitized.startsWith('-')) {
    sanitized = `image_${sanitized}`;
  }

  if (!sanitized) {
    return `image_${Date.now()}.jpg`;
  }

  return sanitized;
}

export function buildUniqueFilename(filename: string, usedNames: Set<string>): string {
  const sanitized = sanitizeZipFilename(filename);
  const dotIndex = sanitized.lastIndexOf('.');
  const baseName = dotIndex > 0 ? sanitized.slice(0, dotIndex) : sanitized;
  const extension = dotIndex > 0 ? sanitized.slice(dotIndex) : '.jpg';

  let candidate = `${baseName}${extension}`;
  let counter = 1;

  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${baseName}_${counter}${extension}`;
    counter++;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}
