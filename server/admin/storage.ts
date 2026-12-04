/** Private object storage for source files (Supabase Storage bucket "knowledge"). */
export interface FileStorage {
  createSignedUploadUrl(path: string): Promise<{ signedUrl: string; token: string }>;
  download(path: string): Promise<Uint8Array>;
  remove(path: string): Promise<void>;
}

export const KNOWLEDGE_BUCKET = 'knowledge';

export async function supabaseStorage(url: string, serviceKey: string): Promise<FileStorage> {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = sb.storage.from(KNOWLEDGE_BUCKET);
  return {
    async createSignedUploadUrl(path) {
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data) throw new Error(error?.message ?? 'Could not create upload URL');
      return { signedUrl: data.signedUrl, token: data.token };
    },
    async download(path) {
      const { data, error } = await bucket.download(path);
      if (error || !data) throw new Error(error?.message ?? 'File not found');
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(path) {
      await bucket.remove([path]);
    },
  };
}
