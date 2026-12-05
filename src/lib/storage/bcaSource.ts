import { resolveStorageUrl } from './resolveStorageUrl';

/** Keep the durable reference for retries; resolve private access only at invocation. */
export async function bcaSource(fileRef: string) {
  const url = await resolveStorageUrl(fileRef);
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error('Could not access the BCA file. Please try again.');
  }
  return { file_url: fileRef, image_url: url };
}