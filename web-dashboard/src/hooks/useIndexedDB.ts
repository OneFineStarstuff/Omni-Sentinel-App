import { useState, useEffect } from 'react';

const DB_NAME = 'OmniSentinelDB';
const STORE_NAME = 'Prompts';
const DB_VERSION = 1;

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

export const useIndexedDB = (key: string, initialValue: string) => {
  const [value, setValue] = useState<string>(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    initDB().then(db => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        if (active && req.result !== undefined) {
          setValue(req.result);
        }
        if (active) setIsLoaded(true);
      };
      req.onerror = () => {
        if (active) setIsLoaded(true);
      };
    }).catch(err => {
      console.error('Failed to init IndexedDB', err);
      if (active) setIsLoaded(true);
    });
    return () => { active = false; };
  }, [key]);

  const setPersistentValue = async (newValue: string) => {
    setValue(newValue);
    try {
      const db = await initDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(newValue, key);
    } catch (e) {
      console.error('Failed to save to IndexedDB', e);
    }
  };

  return [value, setPersistentValue, isLoaded] as const;
};
