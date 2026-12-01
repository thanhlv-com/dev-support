import { downloadJson } from '../../utils/download';
import { parseStorageImport } from '../../utils/validation';
import {
  clearCookiesForUrl,
  getCookiesForUrl,
  importCookiesForUrl,
  mapCookieToExportData
} from './cookieService';
import {
  countPageStorageInTab,
  extractPageStorageInTab
} from './pageStorageExportScript';
import {
  clearPageStorageInTab,
  restorePageStorageInTab
} from './pageStorageMutateScripts';

export type { CookieData, LocalStorageData, IndexedDBData, StorageExport };

export function countIndexedDbRecords(indexedDB: IndexedDBData | undefined): number {
  return Object.values(indexedDB || {}).reduce((total, db) => {
    const dbTotal = Object.values(db.objectStores || {}).reduce(
      (storeTotal, store) => storeTotal + (store.data?.length || 0),
      0
    );
    return total + dbTotal;
  }, 0);
}

export class StorageManager {
  private static instance: StorageManager | null = null;

  public static getInstance(): StorageManager {
    if (!StorageManager.instance) {
      StorageManager.instance = new StorageManager();
    }
    return StorageManager.instance;
  }

  public async exportStorage(url: string, tabId?: number): Promise<StorageExport> {
    const domain = new URL(url).hostname;
    const cookies = (await getCookiesForUrl(url)).map(mapCookieToExportData);

    let localStorageData: LocalStorageData = {};
    let sessionStorageData: LocalStorageData = {};
    let indexedDBData: IndexedDBData = {};

    if (tabId && chrome.scripting) {
      try {
        const [execution] = await chrome.scripting.executeScript({
          target: { tabId },
          world: 'ISOLATED',
          func: extractPageStorageInTab
        });

        if (execution?.result) {
          localStorageData = execution.result.localStorage;
          sessionStorageData = execution.result.sessionStorage;
          indexedDBData = execution.result.indexedDB;
        }
      } catch (storageError) {
        console.warn('Failed to export tab storage:', storageError);
      }
    }

    return {
      domain,
      url,
      timestamp: Date.now(),
      cookies,
      localStorage: localStorageData,
      sessionStorage: sessionStorageData,
      indexedDB: indexedDBData
    };
  }

  public async importStorage(storageExport: StorageExport, tabId?: number): Promise<void> {
    const {
      cookies,
      localStorage: localStorageData,
      sessionStorage: sessionStorageData,
      indexedDB: indexedDBData,
      url
    } = storageExport;

    await importCookiesForUrl(url, cookies);

    const hasPageStorage = Object.keys(localStorageData).length > 0
      || Object.keys(sessionStorageData).length > 0
      || Object.keys(indexedDBData || {}).length > 0;

    if (!tabId || !chrome.scripting || !hasPageStorage) {
      return;
    }

    await chrome.scripting.executeScript({
      target: { tabId },
      world: 'ISOLATED',
      func: restorePageStorageInTab,
      args: [localStorageData, sessionStorageData, indexedDBData || {}]
    });
  }

  public async clearStorage(
    url: string,
    tabId?: number
  ): Promise<{ cookies: number; localStorage: number; sessionStorage: number; indexedDB: number }> {
    const cookiesCleared = await clearCookiesForUrl(url);
    let localStorageCleared = 0;
    let sessionStorageCleared = 0;
    let indexedDBCleared = 0;

    if (tabId && chrome.scripting) {
      try {
        const [execution] = await chrome.scripting.executeScript({
          target: { tabId },
          world: 'ISOLATED',
          func: clearPageStorageInTab
        });

        if (execution?.result) {
          localStorageCleared = execution.result.localStorage;
          sessionStorageCleared = execution.result.sessionStorage;
          indexedDBCleared = execution.result.indexedDB;
        }
      } catch (storageError) {
        console.warn('Failed to clear tab storage:', storageError);
      }
    }

    return {
      cookies: cookiesCleared,
      localStorage: localStorageCleared,
      sessionStorage: sessionStorageCleared,
      indexedDB: indexedDBCleared
    };
  }

  public async getStorageCount(
    url: string,
    tabId?: number
  ): Promise<{ cookies: number; localStorage: number; sessionStorage: number; indexedDB: number; total: number }> {
    const cookieCount = (await getCookiesForUrl(url)).length;
    let localStorageCount = 0;
    let sessionStorageCount = 0;
    let indexedDBCount = 0;

    if (tabId && chrome.scripting) {
      try {
        const [execution] = await chrome.scripting.executeScript({
          target: { tabId },
          world: 'ISOLATED',
          func: countPageStorageInTab
        });

        if (execution?.result) {
          localStorageCount = execution.result.localStorage;
          sessionStorageCount = execution.result.sessionStorage;
          indexedDBCount = execution.result.indexedDB;
        }
      } catch (storageError) {
        console.warn('Failed to count tab storage:', storageError);
      }
    }

    const total = cookieCount + localStorageCount + sessionStorageCount + indexedDBCount;
    return {
      cookies: cookieCount,
      localStorage: localStorageCount,
      sessionStorage: sessionStorageCount,
      indexedDB: indexedDBCount,
      total
    };
  }

  public downloadStorageAsFile(storageExport: StorageExport): void {
    const totalItems = storageExport.cookies.length
      + Object.keys(storageExport.localStorage || {}).length
      + Object.keys(storageExport.sessionStorage || {}).length
      + countIndexedDbRecords(storageExport.indexedDB);
    const dateStamp = new Date().toISOString().split('T')[0];
    const filename = `storage_${storageExport.domain}_${totalItems}items_${dateStamp}.json`;
    downloadJson(storageExport, filename);
  }

  public async parseUploadedFile(file: File): Promise<StorageExport> {
    const content = await file.text();
    return parseStorageImport(content);
  }
}
