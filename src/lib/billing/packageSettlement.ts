export type InstallmentRow = { amount: number | string; paid_amount?: number | string | null; due_date: string };

/** A package visit is the final one when its session number reaches the package's total. */
export function isFinalPackageSession(sessionNumber?: number | null, totalSessions?: number | null): boolean {
  if (!totalSessions || totalSessions <= 0 || !sessionNumber) return false;
  return sessionNumber >= totalSessions;
}

/**
 * Amount to collect after a package session.
 * Intermediate sessions: only installments due up to today.
 * Final session: the whole remaining balance (settlement), whatever the due dates.
 */
export function packageAmountToCollect(rows: InstallmentRow[], today: string, isFinal: boolean): number {
  const owed = (r: InstallmentRow) => Math.max(0, Number(r.amount) - Number(r.paid_amount || 0));
  const total = rows.filter((r) => isFinal || r.due_date <= today).reduce((t, r) => t + owed(r), 0);
  return Math.round(total * 100) / 100;
}
