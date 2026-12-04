import { getStore } from '@netlify/blobs';
import type { UsageRecord, UsageStore } from './index';

/** Netlify Blobs-backed usage store (strongly consistent reads). */
export class BlobsUsageStore implements UsageStore {
  private store = getStore({ name: 'usage', consistency: 'strong' });
  async get(key: string) {
    return ((await this.store.get(key, { type: 'json' })) as UsageRecord | null) ?? null;
  }
  async set(key: string, rec: UsageRecord) {
    await this.store.setJSON(key, rec);
  }
}
