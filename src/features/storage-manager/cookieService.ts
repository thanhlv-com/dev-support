export async function getCookiesForUrl(url: string): Promise<chrome.cookies.Cookie[]> {
  if (!chrome.cookies) {
    return [];
  }

  try {
    return await chrome.cookies.getAll({ url });
  } catch (promiseError) {
    console.warn('Promise-based cookies.getAll failed, trying callback fallback:', promiseError);
    return new Promise<chrome.cookies.Cookie[]>((resolve, reject) => {
      chrome.cookies.getAll({ url }, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(result || []);
      });
    });
  }
}

export function mapCookieToExportData(cookie: chrome.cookies.Cookie): CookieData {
  return {
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain,
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite as chrome.cookies.SameSiteStatus,
    expirationDate: cookie.expirationDate
  };
}

export async function importCookiesForUrl(
  url: string,
  cookies: CookieData[]
): Promise<{ imported: number; failed: number }> {
  if (!chrome.cookies || cookies.length === 0) {
    return { imported: 0, failed: 0 };
  }

  let imported = 0;
  let failed = 0;

  for (const cookie of cookies) {
    try {
      await chrome.cookies.set({
        url,
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain,
        path: cookie.path,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        sameSite: cookie.sameSite,
        expirationDate: cookie.expirationDate
      });
      imported++;
    } catch (error) {
      console.warn('Failed to import cookie:', cookie.name, error);
      failed++;
    }
  }

  return { imported, failed };
}

export async function clearCookiesForUrl(url: string): Promise<number> {
  if (!chrome.cookies) {
    return 0;
  }

  const cookies = await getCookiesForUrl(url);
  let cleared = 0;

  for (const cookie of cookies) {
    try {
      await chrome.cookies.remove({ url, name: cookie.name });
      cleared++;
    } catch (error) {
      console.warn('Failed to remove cookie:', cookie.name, error);
    }
  }

  return cleared;
}
