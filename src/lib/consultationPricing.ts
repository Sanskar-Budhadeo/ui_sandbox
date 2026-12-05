export const isFollowUpService = (name: string) => /follow[\s_-]*up/i.test(name);

export function clinicConsultationPrice(name: string, settings: Record<string, unknown>): number | null {
  const value = isFollowUpService(name)
    ? settings.follow_up_consultation_fee ?? settings.default_follow_up_price ?? settings.follow_up_price ?? settings.follow_up_fee
    : settings.default_consultation_price ?? settings.consultation_price ?? settings.consultation_fee;
  if (value === '' || value === null || value === undefined) return null;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}