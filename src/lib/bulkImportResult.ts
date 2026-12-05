export interface ImportFailure { row: number; message: string; }
export interface ImportResult { success: number; failed: number; errors?: ImportFailure[]; }

export function importOutcome(result: ImportResult): 'failed' | 'partial' | 'complete' {
  return result.failed > 0 ? (result.success > 0 ? 'partial' : 'failed') : 'complete';
}

/** One row per write: a bad catalog row must not invalidate unrelated medicines. */
export async function importRowsIndividually<T>(
  rows: T[], write: (row: T) => PromiseLike<{ error: { message: string } | null }>,
  sourceRow: (row: T, index: number) => number,
): Promise<ImportResult> {
  const result: ImportResult = { success: 0, failed: 0, errors: [] };
  for (const [index, row] of rows.entries()) {
    // Thrown/network failures stop the run: don't replay an uncertain write.
    const { error } = await write(row);
    if (error) {
      result.failed++;
      result.errors?.push({ row: sourceRow(row, index), message: error.message });
    } else result.success++;
  }
  return result;
}