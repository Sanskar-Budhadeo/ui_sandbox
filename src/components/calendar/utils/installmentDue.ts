/**
 * KAN-41/61: a package sold on an installment plan is only "due" for whatever
 * installment's due_date has arrived (today or earlier) and isn't fully paid.
 * Future installments must never count toward today's balance/Collect Balance,
 * otherwise the calendar nags for the full remaining package price the moment
 * the down payment is taken.
 */
export interface InstallmentRow {
  id?: string;
  installment_no?: number;
  amount: number | string;
  paid_amount: number | string | null;
  due_date: string;
  status?: string | null;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

/** Total amount due right now across all installments whose due date has arrived. */
export function amountDueNowFromInstallments(installments: InstallmentRow[], today = todayStr()): number {
  return installments.reduce((sum, r) => {
    if (!r.due_date || r.due_date > today) return sum;
    const owed = Number(r.amount || 0) - Number(r.paid_amount || 0);
    return sum + Math.max(owed, 0);
  }, 0);
}

/** The earliest installment that is due (today or earlier) and not fully paid, or null. */
export function nextDueInstallment<T extends InstallmentRow>(installments: T[], today = todayStr()): T | null {
  return (
    installments.find(
      (r) => !!r.due_date && r.due_date <= today && Number(r.paid_amount || 0) < Number(r.amount || 0) - 0.01,
    ) || null
  );
}

const dayOf = (v?: string | null) => (v ? String(v).slice(0, 10) : '');

/**
 * KAN-41: what a package session collects. Every session takes the next
 * installment, even if its calendar due date is later — unless an installment
 * was already paid on this visit's day (e.g. the down payment at the first
 * session), in which case only overdue installments are asked for.
 */
export function sessionInstallmentDue<T extends InstallmentRow & { paid_at?: string | null; updated_at?: string | null }>(
  installments: T[],
  visitDay = todayStr(),
): { next: T | null; amount: number } {
  const unpaid = installments.filter((r) => Number(r.paid_amount || 0) < Number(r.amount || 0) - 0.01);
  const owed = (r: T) => Math.max(Number(r.amount || 0) - Number(r.paid_amount || 0), 0);
  const overdue = unpaid.filter((r) => !!r.due_date && r.due_date <= visitDay);
  if (overdue.length) return { next: overdue[0], amount: overdue.reduce((t, r) => t + owed(r), 0) };
  const paidThisVisit = installments.some(
    (r) => Number(r.paid_amount || 0) > 0 && dayOf(r.paid_at || r.updated_at) === visitDay,
  );
  if (paidThisVisit || !unpaid.length) return { next: null, amount: 0 };
  return { next: unpaid[0], amount: owed(unpaid[0]) };
}

/** KAN-41: a visit belongs to a package when it is marked package-covered or linked to a package session. */
export function isPackageSession(a: { paymentStatus?: unknown; procedureSessionId?: string | null }): boolean {
  return String(a.paymentStatus) === 'package_covered' || !!a.procedureSessionId;
}
