export interface PageStorageSnapshot {
  localStorage: LocalStorageData;
  sessionStorage: LocalStorageData;
  indexedDB: IndexedDBData;
  warnings: string[];
}

export interface PageStorageCounts {
  localStorage: number;
  sessionStorage: number;
  indexedDB: number;
  warnings: string[];
}

// Self-contained function serialized by chrome.scripting.executeScript.
export async function extractPageStorageInTab(): Promise<PageStorageSnapshot> {
  const warnings: string[] = [];

  function readWebStorage(storage: Storage | undefined, label: string): LocalStorageData {
    const entries: LocalStorageData = {};
    if (!storage) {
      return entries;
    }
    try {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key !== null) {
          entries[key] = storage.getItem(key) ?? '';
        }
      }
    } catch (error) {
      warnings.push(`${label}: ${error instanceof Error ? error.message : 'access error'}`);
    }
    return entries;
  }

  function openDatabase(name: string, version?: number): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name, version);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error(`Database "${name}" is blocked`));
    });
  }

  function readStoreRecords(store: IDBObjectStore): Promise<unknown[]> {
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async function extractDatabase(dbInfo: IDBDatabaseInfo): Promise<[string, IndexedDBData[string]] | null> {
    if (!dbInfo.name) {
      return null;
    }

    const db = await openDatabase(dbInfo.name, dbInfo.version);
    try {
      const objectStores: IndexedDBData[string]['objectStores'] = {};
      for (const storeName of Array.from(db.objectStoreNames)) {
        const store = db.transaction([storeName], 'readonly').objectStore(storeName);
        const indexes: NonNullable<IndexedDBData[string]['objectStores'][string]['indexes']> = {};

        for (const indexName of Array.from(store.indexNames)) {
          const index = store.index(indexName);
          indexes[indexName] = {
            keyPath: index.keyPath,
            unique: index.unique,
            multiEntry: index.multiEntry
          };
        }

        objectStores[storeName] = {
          keyPath: store.keyPath ?? undefined,
          autoIncrement: store.autoIncrement,
          data: await readStoreRecords(store),
          indexes
        };
      }

      return [dbInfo.name, { version: db.version, objectStores }];
    } finally {
      db.close();
    }
  }

  async function extractAllDatabases(): Promise<IndexedDBData> {
    const result: IndexedDBData = {};
    if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') {
      return result;
    }

    try {
      const databases = await indexedDB.databases();
      for (const dbInfo of databases) {
        const extracted = await extractDatabase(dbInfo).catch((dbError: unknown) => {
          warnings.push(`IndexedDB(${dbInfo.name}): ${dbError instanceof Error ? dbError.message : 'failed'}`);
          return null;
        });
        if (extracted) {
          result[extracted[0]] = extracted[1];
        }
      }
    } catch (error) {
      warnings.push(`IndexedDB: ${error instanceof Error ? error.message : 'access error'}`);
    }
    return result;
  }

  const localStorageData = readWebStorage(
    typeof localStorage !== 'undefined' ? localStorage : undefined,
    'localStorage'
  );
  const sessionStorageData = readWebStorage(
    typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
    'sessionStorage'
  );
  const indexedDBData = await extractAllDatabases();

  return {
    localStorage: localStorageData,
    sessionStorage: sessionStorageData,
    indexedDB: indexedDBData,
    warnings
  };
}

// Self-contained function serialized by chrome.scripting.executeScript.
export async function countPageStorageInTab(): Promise<PageStorageCounts> {
  const warnings: string[] = [];

  function safeStorageLength(storage: Storage | undefined, label: string): number {
    if (!storage) {
      return 0;
    }
    try {
      return storage.length;
    } catch (error) {
      warnings.push(`${label}: ${error instanceof Error ? error.message : 'access error'}`);
      return 0;
    }
  }

  async function countDatabaseRecords(dbInfo: IDBDatabaseInfo): Promise<number> {
    if (!dbInfo.name) {
      return 0;
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbInfo.name!, dbInfo.version);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Database blocked'));
    });

    try {
      let total = 0;
      for (const storeName of Array.from(db.objectStoreNames)) {
        const store = db.transaction([storeName], 'readonly').objectStore(storeName);
        total += await new Promise<number>((resolve, reject) => {
          const request = store.count();
          request.onsuccess = () => resolve(request.result || 0);
          request.onerror = () => reject(request.error);
        });
      }
      return total;
    } finally {
      db.close();
    }
  }

  async function countAllDatabases(): Promise<number> {
    if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') {
      return 0;
    }

    let total = 0;
    try {
      const databases = await indexedDB.databases();
      for (const dbInfo of databases) {
        total += await countDatabaseRecords(dbInfo).catch((dbError: unknown) => {
          warnings.push(`IndexedDB(${dbInfo.name}): ${dbError instanceof Error ? dbError.message : 'failed'}`);
          return 0;
        });
      }
    } catch (error) {
      warnings.push(`IndexedDB: ${error instanceof Error ? error.message : 'access error'}`);
    }
    return total;
  }

  const localCount = safeStorageLength(typeof localStorage !== 'undefined' ? localStorage : undefined, 'localStorage');
  const sessionCount = safeStorageLength(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined, 'sessionStorage');
  const idbCount = await countAllDatabases();

  return { localStorage: localCount, sessionStorage: sessionCount, indexedDB: idbCount, warnings };
}
