import { Haptics, ImpactStyle } from "@capacitor/haptics";

/** Light tap feedback on phones; silently ignored where unsupported. */
export async function tap() {
  try { await Haptics.impact({ style: ImpactStyle.Light }); }
  catch { try { navigator.vibrate?.(15); } catch { /* noop */ } }
}
