export interface InstallmentBalance {
  id: string;
  amount: number | string;
  paid_amount?: number | string | null;
}

export function allocateInstallmentPayment(rows: InstallmentBalance[], amount: number) {
  let left = Math.round(amount * 100);
  return rows.flatMap(row => {
    const paid = Math.round(Number(row.paid_amount || 0) * 100);
    const total = Math.round(Number(row.amount) * 100);
    const allocated = Math.min(Math.max(total - paid, 0), left);
    if (allocated <= 0) return [];
    left -= allocated;
    return [{ id: row.id, paid_amount: (paid + allocated) / 100, status: paid + allocated >= total - 1 ? 'paid' : 'partial' }];
  });
}