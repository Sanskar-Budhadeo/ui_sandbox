import { cn } from '@/lib/utils';

const GROUPS: Record<string, string[]> = {
  excellent: ['completed', 'paid', 'success', 'successful', 'confirmed', 'delivered', 'received', 'closed', 'approved', 'active'],
  average: ['in_progress', 'in progress', 'partial', 'partially_paid', 'pending_payment', 'scheduled', 'draft', 'open', 'sent', 'processing'],
  good: ['pending', 'on_hold', 'awaiting', 'new', 'booked'],
  poor: ['no_show', 'no show', 'missed', 'overdue', 'low-stock', 'low_stock'],
  critical: ['cancelled', 'canceled', 'void', 'voided', 'refund', 'refunded', 'failed', 'expired', 'rejected'],
};

function classify(value: string): keyof typeof GROUPS | 'neutral' {
  const v = value.toLowerCase().trim();
  for (const k of Object.keys(GROUPS) as Array<keyof typeof GROUPS>) {
    if (GROUPS[k].includes(v)) return k;
  }
  return 'neutral';
}

const CLASS_MAP: Record<string, string> = {
  excellent: 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30',
  average: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30',
  good: 'bg-scoring-good/15 text-scoring-good border-scoring-good/30',
  poor: 'bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30',
  critical: 'bg-scoring-critical/15 text-scoring-critical border-scoring-critical/30',
  neutral: 'bg-muted text-muted-foreground border-border',
};

function format(value: string) {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function StatusBadge({ value, className }: { value?: string | null; className?: string }) {
  if (!value) return null;
  const group = classify(String(value));
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        CLASS_MAP[group],
        className,
      )}
    >
      {format(String(value))}
    </span>
  );
}
