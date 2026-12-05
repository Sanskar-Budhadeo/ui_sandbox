/**
 * Generic inline add/edit/delete table for onboarding checklist masters that
 * have no bulk importer wired (equipment, promo codes, insurance providers,
 * memberships …). Driven entirely by a per-item field spec so one component
 * covers every one of them, and every write is audited.
 */
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { useClinicSettingsPermission } from '../../hooks/useClinicSettingsPermission';

export interface SimpleMasterField {
  column: string;
  label: string;
  kind?: 'text' | 'number' | 'boolean' | 'select' | 'date';
  options?: string[];
  required?: boolean;
  placeholder?: string;
  defaultValue?: string | number | boolean;
}

export interface SimpleMasterSpec {
  table: string;
  /** Column shown as the row title in the list. */
  labelColumn: string;
  fields: SimpleMasterField[];
}

interface Props {
  clinicId: string | null;
  itemId: string;
  spec: SimpleMasterSpec;
  onChanged: () => void;
}

export function SimpleMasterInlineEditor({ clinicId, itemId, spec, onChanged }: Props) {
  const queryClient = useQueryClient();
  const { canEdit, reason } = useClinicSettingsPermission(clinicId);
  const [values, setValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  const selectColumns = useMemo(
    () => ['id', spec.labelColumn, ...spec.fields.map((f) => f.column)].filter((v, i, a) => a.indexOf(v) === i),
    [spec],
  );

  const { data: rows = [], isLoading, refetch } = useQuery({
    queryKey: ['simpleMasterRows', spec.table, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from(spec.table as any)
        .select(selectColumns.join(', '))
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const refresh = () => {
    void refetch();
    queryClient.invalidateQueries({ queryKey: ['clinicSettingsAudit', clinicId] });
    onChanged();
  };

  const add = async () => {
    if (!clinicId) return;
    const missing = spec.fields.filter(
      (f) => f.required && (values[f.column] === undefined || String(values[f.column]).trim() === ''),
    );
    if (missing.length) {
      toast.error(`Fill required fields: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }
    const payload: Record<string, any> = { clinic_id: clinicId };
    for (const f of spec.fields) {
      const raw = values[f.column] ?? f.defaultValue;
      if (raw === undefined || raw === '') continue;
      payload[f.column] = f.kind === 'number' ? Number(raw) : raw;
    }

    setSaving(true);
    const { data, error } = await supabase.from(spec.table as any).insert(payload as any).select('id').maybeSingle();
    setSaving(false);
    if (error) {
      toast.error(`Could not save: ${error.message}`);
      return;
    }
    toast.success('Record added.');
    void logClinicSettingsChange({
      clinicId,
      area: 'master_data',
      itemId,
      action: 'created',
      targetTable: spec.table,
      targetId: (data as any)?.id ?? null,
      summary: String(payload[spec.labelColumn] ?? spec.table),
      after: payload,
    });
    setValues({});
    refresh();
  };

  const remove = async (row: any) => {
    if (!clinicId) return;
    const { error } = await supabase.from(spec.table as any).delete().eq('id', row.id);
    if (error) {
      toast.error(`Could not delete: ${error.message}`);
      return;
    }
    toast.success('Record removed.');
    void logClinicSettingsChange({
      clinicId,
      area: 'master_data',
      itemId,
      action: 'deleted',
      targetTable: spec.table,
      targetId: row.id,
      summary: String(row[spec.labelColumn] ?? spec.table),
      before: row,
    });
    refresh();
  };

  if (!clinicId) return <p className="py-4 text-sm text-muted-foreground">Select a clinic first.</p>;

  const disabled = !canEdit || saving;

  return (
    <div className="space-y-4 pt-2">
      {!canEdit ? (
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription>{reason ?? 'You do not have permission to edit this master.'}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {spec.fields.map((f) => (
          <div key={f.column} className="space-y-1.5">
            <Label className="text-xs">
              {f.label}
              {f.required ? <span className="text-destructive"> *</span> : null}
            </Label>
            {f.kind === 'boolean' ? (
              <div className="flex h-10 items-center gap-2">
                <Switch
                  checked={values[f.column] ?? f.defaultValue ?? true}
                  disabled={disabled}
                  onCheckedChange={(c) => setValues((p) => ({ ...p, [f.column]: c }))}
                />
                <span className="text-sm text-muted-foreground">
                  {(values[f.column] ?? f.defaultValue ?? true) ? 'Yes' : 'No'}
                </span>
              </div>
            ) : f.kind === 'select' ? (
              <Select
                value={values[f.column] ?? undefined}
                disabled={disabled}
                onValueChange={(v) => setValues((p) => ({ ...p, [f.column]: v }))}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {(f.options ?? []).map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                className="h-10"
                type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : 'text'}
                value={values[f.column] ?? ''}
                placeholder={f.placeholder}
                disabled={disabled}
                onChange={(e) => setValues((p) => ({ ...p, [f.column]: e.target.value }))}
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <Button onClick={add} disabled={disabled}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
          Add record
        </Button>
      </div>

      <div className="rounded-lg border border-border">
        <div className="border-b border-border px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">
          Existing records for this clinic
        </div>
        {isLoading ? (
          <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : rows.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">Nothing set up yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-sm">{String(row[spec.labelColumn] ?? row.id)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={!canEdit}
                  onClick={() => remove(row)}
                  aria-label="Remove record"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
