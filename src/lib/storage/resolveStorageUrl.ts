import { supabase } from '@/integrations/supabase/client';

const BUCKETS = ['historical-records', 'patient-documents', 'scans', 'reports'];

/**
 * Turn any stored file reference (public URL, signed URL, or bare bucket key)
 * into a URL the browser can actually open. Private buckets need a fresh
 * signed URL; stale public/signed links to them return "file isn't available".
 */
export async function resolveStorageUrl(ref: string | null | undefined, preferBucket?: string): Promise<string | null> {
  if (!ref) return null;
  let bucket: string | undefined;
  let path = ref;
  const m = ref.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/);
  if (m) {
    bucket = m[1];
    path = decodeURIComponent(m[2]);
  } else if (/^https?:\/\//i.test(ref)) {
    return ref; // external link — nothing to sign
  }
  path = path.replace(/^\/+/, '');
  const order = bucket ? [bucket] : [...new Set([preferBucket, ...BUCKETS].filter(Boolean) as string[])];
  // A bare key may also be prefixed with its bucket name
  if (!bucket) {
    const first = path.split('/')[0];
    if (BUCKETS.includes(first)) order.unshift(first);
  }
  for (const b of order) {
    const key = path.startsWith(`${b}/`) && !bucket ? path.slice(b.length + 1) : path;
    for (const k of key === path ? [path] : [key, path]) {
      const { data } = await supabase.storage.from(b).createSignedUrl(k, 3600);
      if (data?.signedUrl) return data.signedUrl;
    }
  }
  return m ? ref : null;
}
