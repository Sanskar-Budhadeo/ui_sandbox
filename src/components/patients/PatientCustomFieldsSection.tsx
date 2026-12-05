import { useQuery } from '@tanstack/react-query';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Sparkles } from 'lucide-react';

export interface PatientCustomField {
  id: string;
  label: string;
  field_key: string;
  field_type: string;
  options: any;
  is_required: boolean;
  display_order: number;
}

/** Active custom patient fields configured for a clinic by the platform admin. */
export function usePatientCustomFields(clinicId?: string | null) {
  return useQuery({
    queryKey: ['patient-custom-fields', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_custom_fields')
        .select('id, label, field_key, field_type, options, is_required, display_order')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return (data || []) as PatientCustomField[];
    },
  });
}

/** Persists custom field answers for a patient (best-effort upsert). */
export async function savePatientCustomFieldValues(
  patientId: string,
  values: Record<string, any>,
  fields: PatientCustomField[],
) {
  const rows = fields
    .filter((f) => values[f.id] !== undefined && values[f.id] !== '')
    .map((f) => ({ patient_id: patientId, field_id: f.id, value: values[f.id] as any }));
  if (!rows.length) return;
  await supabase.from('patient_custom_field_values').insert(rows as any);
}

function toOptionList(options: any): string[] {
  if (Array.isArray(options)) return options.map((o) => String(o));
  return [];
}

interface Props {
  fields: PatientCustomField[];
  values: Record<string, any>;
  onChange: (fieldId: string, value: any) => void;
  compact?: boolean;
}

export function PatientCustomFieldsSection({ fields, values, onChange, compact = true }: Props) {
  if (!fields.length) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <div className="rounded bg-primary/10 p-0.5">
          <Sparkles className="h-3 w-3 text-primary" />
        </div>
        <h3 className="text-xs font-semibold">Clinic-specific details</h3>
        <Badge variant="secondary" className="text-[10px]">Custom fields</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {fields.map((f) => {
          const value = values[f.id] ?? '';
          const opts = toOptionList(f.options);
          return (
            <div key={f.id} className="space-y-1">
              <Label className="text-xs font-medium">
                {f.label}
                {f.is_required ? <span className="text-destructive"> *</span> : null}
              </Label>
              {f.field_type === 'select' && opts.length ? (
                <select
                  value={String(value)}
                  onChange={(e) => onChange(f.id, e.target.value)}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select</option>
                  {opts.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : f.field_type === 'boolean' ? (
                <select
                  value={value === '' ? '' : String(value)}
                  onChange={(e) => onChange(f.id, e.target.value === '' ? '' : e.target.value === 'true')}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : (
                <Input
                  type={f.field_type === 'number' ? 'number' : f.field_type === 'date' ? 'date' : 'text'}
                  value={String(value)}
                  onChange={(e) =>
                    onChange(f.id, f.field_type === 'number' ? Number(e.target.value) : e.target.value)
                  }
                  className={compact ? 'h-8 text-xs' : 'h-10'}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default PatientCustomFieldsSection;
