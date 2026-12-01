export interface PageImportResult {
  localStorageRestored: number;
  sessionStorageRestored: number;
  indexedDBRestored: number;
  warnings: string[];
}

export interface PageClearResult {
  localStorage: number;
  sessionStorage: number;
  indexedDB: number;
  warnings: string[];
}

// Self-contained function serialized by chrome.scripting.executeScript.
export async function restorePageStorageInTab(
  localData: LocalStorageData,
  sessionData: LocalStorageData,
  indexedData: IndexedDBData
): Promise<PageImportResult> {
  const warnings: string[] = [];

  function writeWebStorage(storage: Storage | undefined, data: LocalStorageData, label: string): number {
    if (!storage) {
      return 0;
    }
    let count = 0;
    for (const [key, value] of Object.entries(data)) {
      try {
        storage.setItem(key, value);
        count++;
      } catch (error) {
        warnings.push(`${label}[${key}]: ${error instanceof Error ? error.message : 'write failed'}`);
      }
    }
    return count;
  }

  function deleteDatabase(dbName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(dbName);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  }

  function openRecreatedDatabase(dbName: string, dbInfo: IndexedDBData[string]): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, dbInfo.version);
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        for (const [storeName, storeInfo] of Object.entries(dbInfo.objectStores)) {
          const objectStore = db.createObjectStore(storeName, {
            keyPath: storeInfo.keyPath,
            autoIncrement: storeInfo.autoIncrement
          });
          for (const [indexName, indexConfig] of Object.entries(storeInfo.indexes || {})) {
            objectStore.createIndex(indexName, indexConfig.keyPath, {
              unique: indexConfig.unique,
              multiEntry: indexConfig.multiEntry
            });
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function populateStore(db: IDBDatabase, storeName: string, records: unknown[]): Promise<number> {
    if (!records || records.length === 0) {
      return 0;
    }
    const store = db.transaction([storeName], 'readwrite').objectStore(storeName);
    let inserted = 0;
    for (const record of records) {
      try {
        await new Promise<void>((resolve, reject) => {
          const request = store.add(record);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
        inserted++;
      } catch (itemError) {
        warnings.push(`IndexedDB(${storeName}): ${itemError instanceof Error ? itemError.message : 'insert failed'}`);
      }
    }
    return inserted;
  }

  async function restoreSingleDatabase(dbName: string, dbInfo: IndexedDBData[string]): Promise<number> {
    await deleteDatabase(dbName);
    const db = await openRecreatedDatabase(dbName, dbInfo);
    let restored = 0;
    try {
      for (const [storeName, storeInfo] of Object.entries(dbInfo.objectStores)) {
        restored += await populateStore(db, storeName, storeInfo.data);
      }
    } finally {
      db.close();
    }
    return restored;
  }

  const localStorageRestored = writeWebStorage(
    typeof localStorage !== 'undefined' ? localStorage : undefined,
    localData,
    'localStorage'
  );
  const sessionStorageRestored = writeWebStorage(
    typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
    sessionData,
    'sessionStorage'
  );
  let indexedDBRestored = 0;

  if (typeof indexedDB !== 'undefined' && indexedData) {
    for (const [dbName, dbInfo] of Object.entries(indexedData)) {
      indexedDBRestored += await restoreSingleDatabase(dbName, dbInfo).catch((dbError: unknown) => {
        warnings.push(`IndexedDB(${dbName}): ${dbError instanceof Error ? dbError.message : 'restore failed'}`);
        return 0;
      });
    }
  }

  return { localStorageRestored, sessionStorageRestored, indexedDBRestored, warnings };
}

// Self-contained function serialized by chrome.scripting.executeScript.
export async function clearPageStorageInTab(): Promise<PageClearResult> {
  const warnings: string[] = [];

  function clearWebStorage(storage: Storage | undefined, label: string): number {
    if (!storage) {
      return 0;
    }
    try {
      const count = storage.length;
      storage.clear();
      return count;
    } catch (error) {
      warnings.push(`${label}: ${error instanceof Error ? error.message : 'clear failed'}`);
      return 0;
    }
  }

  async function countAndDeleteDatabase(dbInfo: IDBDatabaseInfo): Promise<number> {
    if (!dbInfo.name) {
      return 0;
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbInfo.name!, dbInfo.version);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Database blocked'));
    });

    let count = 0;
    try {
      for (const storeName of Array.from(db.objectStoreNames)) {
        const store = db.transaction([storeName], 'readonly').objectStore(storeName);
        count += await new Promise<number>((resolve, reject) => {
          const request = store.count();
          request.onsuccess = () => resolve(request.result || 0);
          request.onerror = () => reject(request.error);
        });
      }
    } finally {
      db.close();
    }

    await new Promise<void>((resolve, reject) => {
      const deleteRequest = indexedDB.deleteDatabase(dbInfo.name!);
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
      deleteRequest.onblocked = () => resolve();
    });

    return count;
  }

  async function clearAllDatabases(): Promise<number> {
    if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') {
      return 0;
    }

    let total = 0;
    try {
      const databases = await indexedDB.databases();
      for (const dbInfo of databases) {
        total += await countAndDeleteDatabase(dbInfo).catch((dbError: unknown) => {
          warnings.push(`IndexedDB(${dbInfo.name}): ${dbError instanceof Error ? dbError.message : 'clear failed'}`);
          return 0;
        });
      }
    } catch (error) {
      warnings.push(`IndexedDB: ${error instanceof Error ? error.message : 'access error'}`);
    }
    return total;
  }

  const localCleared = clearWebStorage(typeof localStorage !== 'undefined' ? localStorage : undefined, 'localStorage');
  const sessionCleared = clearWebStorage(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined, 'sessionStorage');
  const idbCleared = await clearAllDatabases();

  return { localStorage: localCleared, sessionStorage: sessionCleared, indexedDB: idbCleared, warnings };
}
