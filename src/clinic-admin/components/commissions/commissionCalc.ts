export interface ProfileLevel {
  id: string;
  level_name: string;
  level_number: number;
  commission_percent: number;
  start_amount: number;
  end_amount: number;
}

export interface MultilevelCalcResult {
  matchedLevel: ProfileLevel | null;
  percent: number;
  commission: number;
}

/**
 * Find the level whose [start_amount, end_amount] range contains totalSales
 * and compute commission = totalSales * percent / 100.
 */
export function calculateMultilevelCommission(
  totalSales: number,
  levels: ProfileLevel[]
): MultilevelCalcResult {
  const matched = levels.find(
    (l) => totalSales >= Number(l.start_amount) && totalSales <= Number(l.end_amount)
  );
  if (!matched) return { matchedLevel: null, percent: 0, commission: 0 };
  const percent = Number(matched.commission_percent);
  return {
    matchedLevel: matched,
    percent,
    commission: +(totalSales * (percent / 100)).toFixed(2),
  };
}
