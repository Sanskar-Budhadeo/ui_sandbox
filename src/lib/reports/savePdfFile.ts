import { Capacitor } from '@capacitor/core';

export type PdfSaveResult =
  | { ok: true; where: 'device'; path?: string }
  | { ok: true; where: 'browser' }
  | { ok: false; error: string };

const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the generated PDF'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      // strip the `data:application/pdf;base64,` prefix
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.readAsDataURL(blob);
  });

/**
 * Save a PDF blob and report where it actually landed.
 *
 * On the native apps the browser's anchor-download trick silently does nothing,
 * so we write the file through the Filesystem plugin and only report success
 * once the write resolves. In the browser we trigger a real download and
 * surface any failure instead of assuming it worked.
 */
export async function savePdfBlob(blob: Blob, filename: string): Promise<PdfSaveResult> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      const data = await blobToBase64(blob);
      // KAN-46: on Android the app's Documents folder isn't where people look.
      // Write into the public Downloads folder first, and confirm the file exists.
      const attempts: { directory: any; path: string; label: string }[] =
        Capacitor.getPlatform() === 'android'
          ? [
              { directory: Directory.ExternalStorage, path: `Download/Medikno/${filename}`, label: 'Downloads/Medikno' },
              { directory: Directory.Documents, path: `Medikno/${filename}`, label: 'Documents/Medikno' },
            ]
          : [{ directory: Directory.Documents, path: filename, label: 'Files › Medikno' }];
      let lastErr: unknown = null;
      for (const a of attempts) {
        try {
          const written = await Filesystem.writeFile({ path: a.path, data, directory: a.directory, recursive: true });
          const st = await Filesystem.stat({ path: a.path, directory: a.directory });
          if (!st || !(Number(st.size) > 0)) throw new Error('File was not written');
          return { ok: true, where: 'device', path: a.label || written.uri };
        } catch (e) {
          lastErr = e;
        }
      }
      throw lastErr ?? new Error('Could not save the PDF to this device');
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not save the PDF to this device',
      };
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return { ok: true, where: 'browser' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'The browser blocked the download',
    };
  }
}

/** Message that matches where the file really went. */
export function describePdfSave(result: PdfSaveResult, label: string): string {
  if (result.ok === false) return `${label} could not be saved: ${result.error}`;
  if (result.where === 'device') return `${label} saved to ${result.path || 'your Documents folder'}`;
  return `${label} downloaded`;
}

export type PdfShareResult =
  | { ok: true; how: 'shared' }
  | { ok: true; how: 'saved' }
  | { ok: true; how: 'cancelled' }
  | { ok: false; error: string };

const isCancellation = (err: unknown) => {
  const name = (err as any)?.name;
  const message = String((err as any)?.message || '').toLowerCase();
  return (
    name === 'AbortError' ||
    message.includes('abort') ||
    message.includes('cancel') ||
    message.includes('share canceled')
  );
};

/**
 * Hand a PDF to the operating system's share sheet so the user can send it
 * through WhatsApp, Gmail, Drive, Files, etc.
 *
 * Native (Capacitor): the blob is written to the app cache and shared as a file
 * URI through the Share plugin — the browser `navigator.share` file flow does
 * nothing inside the Android WebView, which is why sharing silently failed there.
 * Web: uses Web Share Level 2 when the browser can share files, otherwise falls
 * back to a plain download and says so.
 */
export async function sharePdfBlob(
  blob: Blob,
  filename: string,
  title: string,
  text?: string,
): Promise<PdfShareResult> {
  if (Capacitor.isNativePlatform()) {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);
      const data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: filename,
        data,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({
        title,
        text: text || title,
        files: [written.uri],
        dialogTitle: 'Share report',
      });
      return { ok: true, how: 'shared' };
    } catch (err) {
      if (isCancellation(err)) return { ok: true, how: 'cancelled' };
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not open the share sheet',
      };
    }
  }

  const file = new File([blob], filename, { type: 'application/pdf' });
  const nav = navigator as any;
  if (typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title, text: text || title });
      return { ok: true, how: 'shared' };
    } catch (err) {
      if (isCancellation(err)) return { ok: true, how: 'cancelled' };
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not share the report',
      };
    }
  }

  // Desktop browsers have no file share sheet — save the PDF instead.
  const saved = await savePdfBlob(blob, filename);
  if (saved.ok === false) return { ok: false, error: saved.error };
  return { ok: true, how: 'saved' };
}

/** Toast copy that matches what actually happened. */
export function describePdfShare(result: PdfShareResult, label: string) {
  if (result.ok === false) {
    return { title: 'Share failed', description: `${label}: ${result.error}`, failed: true };
  }
  if (result.how === 'saved') {
    return {
      title: 'Saved instead of shared',
      description: 'This browser cannot open a share sheet, so the PDF was downloaded.',
      failed: false,
    };
  }
  if (result.how === 'cancelled') return null;
  return { title: 'Share sheet opened', description: `${label} is ready to send.`, failed: false };
}

