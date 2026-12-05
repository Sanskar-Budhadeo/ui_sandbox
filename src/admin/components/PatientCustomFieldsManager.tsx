import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Trash2 } from 'lucide-react';

const FIELD_TYPES = ['text', 'number', 'date', 'select', 'boolean'] as const;

interface Props {
  clinicId: string;
  withCard?: boolean;
}

/**
 * Platform-admin editor for extra patient-registry fields a clinic asked for.
 * Definitions live in `patient_custom_fields`; answers in `patient_custom_field_values`.
 */
export function PatientCustomFieldsManager({ clinicId, withCard = true }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [label, setLabel] = useState('');
  const [fieldType, setFieldType] = useState<string>('text');
  const [options, setOptions] = useState('');
  const [required, setRequired] = useState(false);

  const { data: fields = [], isLoading } = useQuery({
    queryKey: ['admin-patient-custom-fields', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_custom_fields')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-patient-custom-fields', clinicId] });
    queryClient.invalidateQueries({ queryKey: ['patient-custom-fields', clinicId] });
  };

  const addField = useMutation({
    mutationFn: async () => {
      const key = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      if (!key) throw new Error('Enter a field label');
      const { error } = await supabase.from('patient_custom_fields').insert({
        clinic_id: clinicId,
        field_key: key,
        label: label.trim(),
        field_type: fieldType,
        options: fieldType === 'select'
          ? options.split(',').map((o) => o.trim()).filter(Boolean)
          : null,
        is_required: required,
        is_active: true,
        show_in_registry: true,
        display_order: fields.length,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Field added' });
      setLabel(''); setOptions(''); setRequired(false); setFieldType('text');
      invalidate();
    },
    onError: (e: any) => toast({ title: 'Could not add field', description: e.message, variant: 'destructive' }),
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('patient_custom_fields').update({ is_active } as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const removeField = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('patient_custom_fields').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: 'Field removed' }); invalidate(); },
    onError: (e: any) => toast({ title: 'Could not remove field', description: e.message, variant: 'destructive' }),
  });

  const body = (
    <div className="space-y-4">
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">No custom fields yet. The registry shows standard fields only.</p>
      ) : (
        <div className="space-y-2">
          {fields.map((f: any) => (
            <div key={f.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{f.label}</p>
                <p className="text-xs text-muted-foreground">
                  {f.field_key} · {f.field_type}
                  {f.is_required ? ' · required' : ''}
                  {Array.isArray(f.options) && f.options.length ? ` · ${f.options.join(', ')}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={f.is_active ? 'default' : 'secondary'} className="text-[10px]">
                  {f.is_active ? 'Active' : 'Hidden'}
                </Badge>
                <Switch
                  checked={!!f.is_active}
                  onCheckedChange={(v) => toggleActive.mutate({ id: f.id, is_active: v })}
                />
                <Button variant="ghost" size="sm" onClick={() => removeField.mutate(f.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs">Field label</Label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Insurance number" className="h-9" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <select
            value={fieldType}
            onChange={(e) => setFieldType(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
          >
            {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        {fieldType === 'select' && (
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Options (comma separated)</Label>
            <Input value={options} onChange={(e) => setOptions(e.target.value)} placeholder="Option A, Option B" className="h-9" />
          </div>
        )}
        <div className="flex items-center gap-2 sm:col-span-2">
          <Switch checked={required} onCheckedChange={setRequired} />
          <span className="text-xs text-muted-foreground">Required in patient registration</span>
        </div>
      </div>

      <Button onClick={() => addField.mutate()} disabled={addField.isPending || !label.trim()} className="w-full sm:w-auto">
        {addField.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
        Add custom field
      </Button>
    </div>
  );

  if (!withCard) return body;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Custom patient fields</CardTitle>
        <CardDescription>
          Extra fields this clinic wants in its patient registry, on top of the standard set.
        </CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}

export default PatientCustomFieldsManager;
