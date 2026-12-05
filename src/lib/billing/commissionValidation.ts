export interface CommissionShare {
  staff_id: string;
  share_percent: number;
}

export function commissionSplitError(shares: CommissionShare[]): string | null {
  if (!shares.length || shares.some(share => !Number.isFinite(share.share_percent) || share.share_percent < 0 || share.share_percent > 100)) {
    return 'Each share must be between 0% and 100%';
  }
  if (shares.some(share => !share.staff_id)) return 'Pick a staff member for each row';
  if (new Set(shares.map(share => share.staff_id)).size !== shares.length) return 'Each staff member can appear only once';
  const total = shares.reduce((sum, share) => sum + Math.round(share.share_percent * 100), 0);
  return total === 10000 ? null : 'Share percentages must total 100%';
}