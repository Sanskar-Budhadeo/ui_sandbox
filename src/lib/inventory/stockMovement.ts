/** Transactions historically use both signed quantities and positive magnitudes. */
export function stockMovement(type: string, quantity: number): number {
  const magnitude = Math.abs(Number(quantity) || 0);
  if (['purchase', 'grn', 'return', 'adjustment_in', 'transfer_in'].includes(type)) return magnitude;
  if (['sale', 'consumption', 'consume', 'writeoff', 'adjustment_out', 'transfer_out'].includes(type)) return -magnitude;
  // Unknown/adjustment transactions retain their recorded direction.
  return Number(quantity) || 0;
}

export function stockMovementTotals(entries: { transaction_type: string; quantity: number }[]) {
  return entries.reduce((totals, entry) => {
    const movement = stockMovement(entry.transaction_type, entry.quantity);
    totals.totalIn += Math.max(0, movement);
    totals.totalOut += Math.max(0, -movement);
    totals.net += movement;
    return totals;
  }, { totalIn: 0, totalOut: 0, net: 0 });
}