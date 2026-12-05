import JSZip from 'jszip';

const MIME: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};

/** Unpack PDFs/images from a ZIP (any folder depth). Skips hidden/system entries. */
export async function extractHistoricalZip(zipFile: File): Promise<File[]> {
  const zip = await JSZip.loadAsync(zipFile);
  const entries = Object.values(zip.files).filter(e => {
    if (e.dir) return false;
    const name = e.name.split(/[/\\]/).pop() || '';
    if (!name || name.startsWith('.') || e.name.includes('__MACOSX/')) return false;
    return !!MIME[(name.split('.').pop() || '').toLowerCase()];
  });
  const out: File[] = [];
  for (const e of entries) {
    const name = e.name.split(/[/\\]/).pop();
    if (!name) continue;
    const blob = await e.async('blob');
    const extension = name.split('.').pop()?.toLowerCase() ?? '';
    out.push(new File([blob], name, { type: MIME[extension] }));
    // Let the page paint between entries of large archives.
    if (out.length % 20 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  return out;
}
