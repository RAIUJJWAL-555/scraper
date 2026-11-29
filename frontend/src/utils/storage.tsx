import React, { createContext, useContext, useEffect, useState } from 'react';

/**
 * JobSpy Extension Storage Engine with Synchronous In-Memory Cache & Loading Gate
 *
 * 1. Pre-hydrates the 3 primary keys ('jobspy_active_scrape_id', 'jobspy_recent_scrapes', 'jobspy_custom_roles')
 *    from chrome.storage.local (with localStorage fallback).
 * 2. Synchronous get() directly from the memory cache for immediate render / useState initialization.
 * 3. Immediate sync write to cache + async write to chrome.storage.local.
 * 4. StorageProvider blocks child rendering until initial hydration resolves, eliminating flash and state-reset bugs.
 */

export const REQUIRED_STORAGE_KEYS = [
  'jobspy_active_scrape_id',
  'jobspy_recent_scrapes',
  'jobspy_custom_roles',
  'jobspy_custom_locations',
  'jobspy_custom_cities',
  'jobspy_role_keywords',
] as const;

export type StorageKey = typeof REQUIRED_STORAGE_KEYS[number] | string;

const isExtension =
  typeof chrome !== 'undefined' &&
  typeof chrome.storage !== 'undefined' &&
  typeof chrome.storage.local !== 'undefined';

// In-memory cache holding all hydrated data
const cache = new Map<string, any>();
const persistentFallback = new Map<string, string>();
let isHydrated = false;

function getLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Hydrates the in-memory cache from chrome.storage.local (or localStorage)
 */
export async function hydrateStorage(keys: readonly string[] = REQUIRED_STORAGE_KEYS): Promise<void> {
  if (isExtension) {
    await new Promise<void>((resolve) => {
      chrome.storage.local.get([...keys], (result) => {
        if (chrome.runtime.lastError) {
          console.warn('[Storage] Hydration warning:', chrome.runtime.lastError);
        } else if (result) {
          for (const [k, v] of Object.entries(result)) {
            cache.set(k, v);
          }
        }
        resolve();
      });
    });
  } else {
    const ls = getLocalStorage();
    for (const k of keys) {
      try {
        const raw = ls ? ls.getItem(k) : persistentFallback.get(k) ?? null;
        if (raw !== null) {
          try {
            cache.set(k, JSON.parse(raw));
          } catch {
            cache.set(k, raw);
          }
        }
      } catch {
        // ignore
      }
    }
  }

  isHydrated = true;
}

export const storage = {
  isExtension(): boolean {
    return isExtension;
  },

  isHydrated(): boolean {
    return isHydrated;
  },

  /**
   * Synchronous get from in-memory cache
   */
  get<T>(key: StorageKey, defaultValue: T): T {
    if (cache.has(key)) {
      const val = cache.get(key);
      return val !== undefined && val !== null ? (val as T) : defaultValue;
    }
    return defaultValue;
  },

  /**
   * Synchronous update to cache + async persistence to chrome.storage.local
   */
  async set<T>(key: StorageKey, value: T): Promise<void> {
    // 1. Immediately update in-memory cache
    cache.set(key, value);

    // 2. Persist to storage backend
    if (isExtension) {
      return new Promise<void>((resolve, reject) => {
        chrome.storage.local.set({ [key]: value }, () => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve();
          }
        });
      });
    }

    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    const ls = getLocalStorage();
    if (ls) {
      try {
        ls.setItem(key, serialized);
      } catch (err) {
        console.warn(`[Storage] localStorage write failed for ${key}:`, err);
      }
    } else {
      persistentFallback.set(key, serialized);
    }
  },

  /**
   * Synchronous delete from cache + async removal from chrome.storage.local
   */
  async remove(key: StorageKey): Promise<void> {
    cache.delete(key);

    if (isExtension) {
      return new Promise<void>((resolve) => {
        chrome.storage.local.remove([key], () => {
          resolve();
        });
      });
    }

    const ls = getLocalStorage();
    if (ls) {
      try {
        ls.removeItem(key);
      } catch {
        // ignore
      }
    } else {
      persistentFallback.delete(key);
    }
  },

  clearCache(): void {
    cache.clear();
    isHydrated = false;
  },

  clearAllForTesting(): void {
    cache.clear();
    persistentFallback.clear();
    isHydrated = false;
  },
};

const StorageContext = createContext<{ isHydrated: boolean }>({ isHydrated: false });

export const useStorage = () => useContext(StorageContext);

/**
 * StorageProvider Loading Gate:
 * Blocks app rendering until the initial storage hydration resolves,
 * preventing flash-of-empty-state and mid-scrape state overwrites.
 */
export const StorageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState<boolean>(isHydrated);

  useEffect(() => {
    let mounted = true;
    if (!isHydrated) {
      hydrateStorage().then(() => {
        if (mounted) setHydrated(true);
      });
    } else {
      setHydrated(true);
    }
    return () => {
      mounted = false;
    };
  }, []);

  if (!hydrated) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#090d16',
          color: '#f8fafc',
          fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif',
          gap: 16,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            border: '3px solid rgba(99, 102, 241, 0.2)',
            borderTopColor: '#6366f1',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }}
        />
        <div style={{ fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>
          Initializing JobSpy Storage...
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <StorageContext.Provider value={{ isHydrated: true }}>
      {children}
    </StorageContext.Provider>
  );
};
