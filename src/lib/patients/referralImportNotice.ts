import { toast } from "sonner";

export interface MissingReferral { patient: string | null; referrer: string }

/** Extract referrers that weren't found in this clinic's patient list. */
export function missingReferrals(referralMatch: unknown): MissingReferral[] {
  const list = (referralMatch as { not_found_list?: unknown })?.not_found_list;
  return Array.isArray(list) ? (list as MissingReferral[]).filter((m) => m?.referrer) : [];
}

/** Warn staff that referral names were skipped; the patients themselves were still created. */
export function notifyMissingReferrals(referralMatch: unknown) {
  const missing = missingReferrals(referralMatch);
  if (!missing.length) return;
  const preview = missing.slice(0, 5).map((m) => `${m.referrer}${m.patient ? ` (for ${m.patient})` : ""}`).join(", ");
  toast.warning(`${missing.length} referral patient${missing.length > 1 ? "s" : ""} not found in this clinic`, {
    description: `Patients were created without a referral name: ${preview}${missing.length > 5 ? ` and ${missing.length - 5} more` : ""}.`,
    duration: 15000,
  });
}
