/**
 * Inline editor for onboarding items backed by a single settings row per clinic
 * (alert settings, SMS preferences, booking settings …). Loads the clinic's row
 * if it exists, otherwise creates it on save, and audits every write.
 */
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Save, ShieldAlert } from 'lucide-react';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { useClinicSettingsPermission } from '../../hooks/useClinicSettingsPermission';
import type { SimpleMasterField } from './SimpleMasterInlineEditor';

export interface SingletonSettingsSpec {
  table: string;
  fields: SimpleMasterField[];
  description?: string;
}

interface Props {
  clinicId: string | null;
  itemId: string;
  spec: SingletonSettingsSpec;
  onChanged: () => void;
}

export function SingletonSettingsInlineEditor({ clinicId, itemId, spec, onChanged }: Props) {
  const queryClient = useQueryClient();
  const { canEdit, reason } = useClinicSettingsPermission(clinicId);
  const [values, setValues] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  const { data: row, isLoading, refetch } = useQuery({
    queryKey: ['singletonSetting', spec.table, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from(spec.table as any)
        .select('*')
        .eq('clinic_id', clinicId!)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as any;
    },
  });

  useEffect(() => {
    if (!row) return;
    const next: Record<string, any> = {};
    for (const f of spec.fields) next[f.column] = row[f.column];
    setValues(next);
  }, [row, spec.fields]);

  const save = async () => {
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
    const query = row?.id
      ? supabase.from(spec.table as any).update(payload as any).eq('id', row.id)
      : supabase.from(spec.table as any).insert(payload as any);
    const { error } = await query;
    setSaving(false);

    if (error) {
      toast.error(`Could not save: ${error.message}`);
      return;
    }
    toast.success('Settings saved.');
    void logClinicSettingsChange({
      clinicId,
      area: 'clinic_settings',
      itemId,
      action: row?.id ? 'updated' : 'created',
      targetTable: spec.table,
      targetId: row?.id ?? null,
      summary: spec.table,
      before: row ?? undefined,
      after: payload,
    });
    void refetch();
    queryClient.invalidateQueries({ queryKey: ['clinicSettingsAudit', clinicId] });
    onChanged();
  };

  if (!clinicId) return <p className="py-4 text-sm text-muted-foreground">Select a clinic first.</p>;

  const disabled = !canEdit || saving;

  return (
    <div className="space-y-4 pt-2">
      {!canEdit ? (
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription>{reason ?? 'You do not have permission to edit these settings.'}</AlertDescription>
        </Alert>
      ) : null}

      {spec.description ? (
        <p className="text-sm text-muted-foreground">{spec.description}</p>
      ) : null}

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading current settings…
        </div>
      ) : (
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
                    checked={values[f.column] ?? (f.defaultValue as boolean) ?? false}
                    disabled={disabled}
                    onCheckedChange={(c) => setValues((p) => ({ ...p, [f.column]: c }))}
                  />
                  <span className="text-sm text-muted-foreground">
                    {values[f.column] ?? f.defaultValue ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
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
      )}

      <div className="flex justify-end">
        <Button onClick={save} disabled={disabled}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          Save settings
        </Button>
      </div>
    </div>
  );
}
