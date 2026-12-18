import type { StoreConfigCache } from './storeUtils';

const DB_NAME = 'ugashopa_store_db_v1';
const STORE_NAME = 'config';
const CONFIG_KEY = 'main';
const CHANNEL_NAME = 'ugashopa_store_sync_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readLocalStoreConfig(): Promise<StoreConfigCache | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(CONFIG_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result;
        resolve(val && typeof val === 'object' ? (val as StoreConfigCache) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveLocalStoreConfig(patch: Partial<StoreConfigCache>): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(CONFIG_KEY);
      getReq.onsuccess = () => {
        const existing =
          getReq.result && typeof getReq.result === 'object'
            ? (getReq.result as StoreConfigCache)
            : {};
        const merged: StoreConfigCache = {
          ...existing,
          ...patch,
          updatedAtMs: Date.now(),
        };
        store.put(merged, CONFIG_KEY);
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function broadcastStoreConfigUpdate(patch: Partial<StoreConfigCache>): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ type: 'store-config-update', patch, ts: Date.now() });
    channel.close();
  } catch {
    // Ignore broadcast failures in restricted browsers
  }
}

export function subscribeStoreConfigUpdates(
  onUpdate: (patch: Partial<StoreConfigCache>) => void,
): () => void {
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data && event.data.type === 'store-config-update' && event.data.patch) {
          onUpdate(event.data.patch as Partial<StoreConfigCache>);
        }
      };
    } catch {
      channel = null;
    }
  }
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === 'dorah_fashions_store_config_v2' ||
      event.key === 'dorah_fashions_media_cache_v2'
    ) {
      readLocalStoreConfig().then((cfg) => {
        if (cfg) onUpdate(cfg);
      });
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    if (channel) channel.close();
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}
