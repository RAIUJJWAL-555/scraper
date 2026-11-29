import { describe, it, expect, beforeEach } from 'vitest';
import { storage, hydrateStorage } from './storage';

describe('Storage Adapter & In-Memory Cache', () => {
  beforeEach(async () => {
    storage.clearCache();
    await storage.remove('test_str');
    await storage.remove('test_list');
    await storage.remove('to_delete');
    await storage.remove('jobspy_active_scrape_id');
  });

  it('synchronously reads and writes string items via in-memory cache', async () => {
    await storage.set('test_str', 'sample_id_123');
    // Synchronous get() from cache
    const val = storage.get<string>('test_str', 'default');
    expect(val).toBe('sample_id_123');
  });

  it('synchronously reads and writes array and object items', async () => {
    const list = ['Role A', 'Role B'];
    await storage.set('test_list', list);
    const retrieved = storage.get<string[]>('test_list', []);
    expect(retrieved).toEqual(list);
  });

  it('removes stored items from cache and storage', async () => {
    await storage.set('to_delete', 'value');
    expect(storage.get('to_delete', '')).toBe('value');
    await storage.remove('to_delete');
    const val = storage.get('to_delete', 'default');
    expect(val).toBe('default');
  });

  it('returns default value when key is not found', () => {
    const val = storage.get<string>('non_existent', 'fallback');
    expect(val).toBe('fallback');
  });

  it('hydrates predefined keys on hydrateStorage()', async () => {
    await storage.set('jobspy_active_scrape_id', 'scrape_xyz');
    storage.clearCache();
    expect(storage.get('jobspy_active_scrape_id', null)).toBeNull();

    await hydrateStorage(['jobspy_active_scrape_id']);
    expect(storage.get('jobspy_active_scrape_id', null)).toBe('scrape_xyz');
  });
});
