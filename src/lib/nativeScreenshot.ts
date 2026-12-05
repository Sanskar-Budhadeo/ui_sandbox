/**
 * Native viewport screenshot capture.
 *
 * On Capacitor native builds, uses the `capacitor-screenshot` community plugin
 * to capture the current native WebView frame. On the web, returns null.
 *
 * The plugin is loaded dynamically to keep the web bundle slim and to avoid
 * import-time errors when the plugin isn't installed (e.g., dev preview).
 */
import { Capacitor } from "@capacitor/core";

export function isNativeScreenshotAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, b64] = dataUrl.split(",");
  const mime = /data:(.*?);/.exec(meta)?.[1] || "image/png";
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

/**
 * Captures the current native screen and returns a File suitable for the
 * existing screenshot upload pipeline. Returns null on web or on failure.
 */
export async function captureNativeScreenshot(): Promise<File | null> {
  if (!Capacitor.isNativePlatform()) return null;

  try {
    // Dynamic import via runtime-computed specifier so the web bundler doesn't
    // try to resolve the optional native plugin.
    const pkgName = "capacitor" + "-screenshot";
    const mod: any = await import(/* @vite-ignore */ pkgName).catch(() => null);

    const Screenshot = mod?.Screenshot;
    if (!Screenshot?.take) {
      console.warn(
        "[nativeScreenshot] capacitor-screenshot plugin not installed. " +
          "Run `npm i capacitor-screenshot && npx cap sync` in your local checkout."
      );
      return null;
    }

    const result = await Screenshot.take();
    const base64 = result?.base64 as string | undefined;
    if (!base64) return null;

    const dataUrl = base64.startsWith("data:")
      ? base64
      : `data:image/png;base64,${base64}`;
    const filename = `screenshot-${Date.now()}.png`;
    return dataUrlToFile(dataUrl, filename);
  } catch (err) {
    console.warn("[nativeScreenshot] capture failed:", err);
    return null;
  }
}
