/**
 * "Change history" panel: who changed a clinic setting / letterhead / document
 * template / checklist master, when, and what the values were before and after.
 */
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { fetchClinicSettingsAudit, type ClinicAuditArea } from '@/lib/audit/clinicSettingsAudit';

interface Props {
  clinicId: string | null;
  itemId?: string | null;
  area?: ClinicAuditArea;
  limit?: number;
}

const roleLabel = (role: string | null) => {
  if (!role) return 'Unknown user';
  const [scope, name] = role.split(':');
  return `${name?.replace(/_/g, ' ') ?? role}${scope === 'platform' ? ' (platform)' : ''}`;
};

const diffLines = (before: any, after: any): string[] => {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const lines: string[] = [];
  for (const k of keys) {
    const b = before?.[k];
    const a = after?.[k];
    if (JSON.stringify(b) === JSON.stringify(a)) continue;
    lines.push(`${k}: ${b ?? '—'} → ${a ?? '—'}`);
  }
  return lines.slice(0, 8);
};

export function ChecklistChangeHistory({ clinicId, itemId, area, limit = 30 }: Props) {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['clinicSettingsAudit', clinicId, itemId ?? null, area ?? null, limit],
    enabled: !!clinicId,
    queryFn: () => fetchClinicSettingsAudit(clinicId!, { itemId, area, limit }),
  });

  if (!clinicId) return <p className="py-4 text-sm text-muted-foreground">Select a clinic first.</p>;

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading change history…
      </div>
    );
  }

  if (error) {
    return <p className="py-4 text-sm text-destructive">Could not load the change history.</p>;
  }

  if (data.length === 0) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        No changes recorded yet — every future edit made here is logged with the user and time.
      </p>
    );
  }

  return (
    <ul className="space-y-2 pt-2">
      {data.map((entry) => {
        const lines = diffLines(entry.before_data, entry.after_data);
        return (
          <li key={entry.id} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[11px] capitalize">
                {entry.action}
              </Badge>
              <span className="text-sm font-medium">{entry.summary ?? entry.target_table ?? entry.area}</span>
              <span className="ml-auto text-xs text-muted-foreground">
                {new Date(entry.created_at).toLocaleString()}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              by {roleLabel(entry.changed_by_role)}
              {entry.target_table ? ` · ${entry.target_table}` : ''}
            </p>
            {lines.length ? (
              <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                {lines.map((l) => (
                  <li key={l} className="truncate">
                    {l}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
