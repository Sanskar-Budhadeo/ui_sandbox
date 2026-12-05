/** Review state is authoritative even when an old action still says create. */
export function isImportEligible(row: { status: string; action: string; result?: string }): boolean {
  return (row.status === 'ready' || row.status === 'needs_review' || row.status === 'review_required')
    && (row.action === 'create' || row.action === 'create_family')
    && row.result !== 'success';
}