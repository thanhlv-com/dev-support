const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'tiff'];
const MIN_IMAGE_DIMENSION = 32;

export function getImageTypeFromUrl(url: string): string | undefined {
  const normalized = url.toLowerCase();
  return IMAGE_EXTENSIONS.find((ext) => normalized.includes(`.${ext}`));
}

export function isLikelyImageUrl(url: string): boolean {
  const normalized = url.toLowerCase();
  return Boolean(getImageTypeFromUrl(normalized))
    || normalized.includes('image')
    || normalized.includes('img')
    || normalized.includes('photo')
    || normalized.includes('pic');
}

export function extractFilenameFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    let filename = (pathname.split('/').pop() || 'image').split('?')[0];

    if (!filename.includes('.')) {
      const imageType = getImageTypeFromUrl(url);
      filename += imageType ? `.${imageType}` : '.jpg';
    }

    return filename.replace(/[^a-zA-Z0-9.-]/g, '_');
  } catch {
    return `image_${Date.now()}.jpg`;
  }
}

function parseSrcsetUrls(srcset: string): string[] {
  return srcset
    .split(',')
    .map((entry) => entry.trim().split(' ')[0])
    .filter(Boolean);
}

function extractCssUrls(cssValue: string): string[] {
  const urls: string[] = [];
  const urlRegex = /url\(['"]?([^'"]*?)['"]?\)/gi;
  let match: RegExpExecArray | null;

  while ((match = urlRegex.exec(cssValue)) !== null) {
    if (match[1]) {
      urls.push(match[1]);
    }
  }

  return urls;
}

function addImageEntry(
  seenUrls: Set<string>,
  results: ImageInfo[],
  info: ImageInfo
): void {
  if (!info.url || seenUrls.has(info.url)) {
    return;
  }
  seenUrls.add(info.url);
  results.push(info);
}

function collectFromImgTags(seenUrls: Set<string>, results: ImageInfo[]): void {
  document.querySelectorAll('img').forEach((img) => {
    if (img.src) {
      addImageEntry(seenUrls, results, {
        url: img.src,
        filename: extractFilenameFromUrl(img.src),
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        type: getImageTypeFromUrl(img.src)
      });
    }

    if (!img.srcset) {
      return;
    }

    parseSrcsetUrls(img.srcset).forEach((url) => {
      addImageEntry(seenUrls, results, {
        url,
        filename: extractFilenameFromUrl(url),
        type: getImageTypeFromUrl(url)
      });
    });
  });
}

function collectBackgroundUrls(cssBackground: string, seenUrls: Set<string>, results: ImageInfo[]): void {
  if (!cssBackground || cssBackground === 'none') {
    return;
  }

  extractCssUrls(cssBackground)
    .filter(isLikelyImageUrl)
    .forEach((url) => {
      addImageEntry(seenUrls, results, {
        url,
        filename: extractFilenameFromUrl(url),
        type: getImageTypeFromUrl(url)
      });
    });
}

function collectFromComputedStyles(seenUrls: Set<string>, results: ImageInfo[]): void {
  document.querySelectorAll('*').forEach((element) => {
    const backgroundImage = window.getComputedStyle(element).backgroundImage;
    collectBackgroundUrls(backgroundImage, seenUrls, results);
  });
}

function collectFromStylesheets(seenUrls: Set<string>, results: ImageInfo[]): void {
  for (const stylesheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[];
    try {
      rules = Array.from(stylesheet.cssRules || []);
    } catch (error) {
      // Cross-origin stylesheets throw SecurityError when reading cssRules.
      console.warn('Could not access stylesheet:', stylesheet.href, error);
      continue;
    }

    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        collectBackgroundUrls(rule.style.backgroundImage, seenUrls, results);
      }
    }
  }
}

export function collectPageImages(): ImageInfo[] {
  const seenUrls = new Set<string>();
  const results: ImageInfo[] = [];

  collectFromImgTags(seenUrls, results);
  collectFromComputedStyles(seenUrls, results);
  collectFromStylesheets(seenUrls, results);

  return results.filter((img) => {
    const width = img.width ?? 0;
    const height = img.height ?? 0;
    return width >= MIN_IMAGE_DIMENSION
      || height >= MIN_IMAGE_DIMENSION
      || (width === 0 && height === 0);
  });
}
