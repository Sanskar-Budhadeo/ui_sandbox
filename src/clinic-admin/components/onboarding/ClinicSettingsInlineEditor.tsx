/**
 * Inline clinic settings & branding editor used by the onboarding checklist so
 * an admin never has to leave the dialog. Covers the clinic profile, logo,
 * tax identity, prescription header/footer layout and the patient-ID rule,
 * with a live letterhead preview and a full audit entry on every save.
 */
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Save, ShieldAlert, Upload } from 'lucide-react';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { useClinicSettingsPermission } from '../../hooks/useClinicSettingsPermission';
import { LetterheadPreview } from './LetterheadPreview';
import { AiLetterheadHtmlAssistant } from '@/components/templates/AiLetterheadHtmlAssistant';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';


export type ClinicSettingsSection =
  | 'profile'
  | 'logo'
  | 'tax'
  | 'rx_layout'
  | 'patient_id';

interface Props {
  clinicId: string | null;
  section: ClinicSettingsSection;
  itemId: string;
  onChanged: () => void;
}

interface ClinicRow {
  id: string;
  clinic_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  state_code: string | null;
  clinic_logo_url: string | null;
  prescription_header_html: string | null;
  prescription_footer_html: string | null;
  updated_at?: string | null;
}

interface IdRuleRow {
  id?: string;
  pattern: string;
  sequence_length: number;
  start_number: number;
  sequence_per_branch: boolean;
  reset_scope: string;
  is_active: boolean;
}

const DEFAULT_RULE: IdRuleRow = {
  pattern: 'YYMM-####',
  sequence_length: 4,
  start_number: 1,
  sequence_per_branch: false,
  reset_scope: 'monthly',
  is_active: true,
};

export function ClinicSettingsInlineEditor({ clinicId, section, itemId, onChanged }: Props) {
  const queryClient = useQueryClient();
  const { canEdit, loading: permissionLoading, reason } = useClinicSettingsPermission(clinicId);

  const [form, setForm] = useState<Partial<ClinicRow>>({});
  const [rule, setRule] = useState<IdRuleRow>(DEFAULT_RULE);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const { data: clinic, isLoading } = useQuery({
    queryKey: ['clinicSettingsInline', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select(
          'id, clinic_name, address, phone, email, gstin, state_code, clinic_logo_url, prescription_header_html, prescription_footer_html, updated_at',
        )
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as ClinicRow | null;
    },
  });

  const { data: idRule } = useQuery({
    queryKey: ['clinicPatientIdRuleInline', clinicId],
    enabled: !!clinicId && section === 'patient_id',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_patient_id_rules')
        .select('id, pattern, sequence_length, start_number, sequence_per_branch, reset_scope, is_active')
        .eq('clinic_id', clinicId!)
        .is('branch_id', null)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as IdRuleRow | null) ?? null;
    },
  });

  useEffect(() => {
    // Re-sync local form state whenever the refetched clinic row changes so a
    // save (which invalidates the query) or a reopen always shows the value
    // that is actually persisted, instead of a stale pre-save snapshot.
    if (clinic) setForm(clinic);
  }, [clinic, (clinic as any)?.updated_at]);

  useEffect(() => {
    if (idRule) setRule({ ...DEFAULT_RULE, ...idRule });
  }, [idRule]);

  const previewData = useMemo(
    () => ({
      clinicName: form.clinic_name ?? clinic?.clinic_name,
      logoUrl: form.clinic_logo_url ?? clinic?.clinic_logo_url,
      address: form.address ?? clinic?.address,
      phone: form.phone ?? clinic?.phone,
      email: form.email ?? clinic?.email,
      gstin: form.gstin ?? clinic?.gstin,
      headerHtml: form.prescription_header_html ?? clinic?.prescription_header_html,
      footerHtml: form.prescription_footer_html ?? clinic?.prescription_footer_html,
    }),
    [form, clinic],
  );

  const set = (key: keyof ClinicRow, value: string) => setForm((p) => ({ ...p, [key]: value }));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['clinicSettingsInline', clinicId] });
    queryClient.invalidateQueries({ queryKey: ['clinicPatientIdRuleInline', clinicId] });
    queryClient.invalidateQueries({ queryKey: ['clinicSettingsAudit', clinicId] });
    void invalidateClinicState(queryClient, clinicId);
    onChanged();
  };

  const saveClinic = async (fields: (keyof ClinicRow)[], summary: string) => {
    if (!clinicId || !clinic) return;
    const payload: Record<string, any> = {};
    const before: Record<string, any> = {};
    for (const f of fields) {
      payload[f as string] = (form as any)[f] ?? null;
      before[f as string] = (clinic as any)[f] ?? null;
    }
    setSaving(true);
    const { error } = await supabase.from('clinics').update(payload as any).eq('id', clinicId);
    setSaving(false);
    if (error) {
      toast.error(`Could not save: ${error.message}`);
      return;
    }
    toast.success(`${summary} saved.`);
    void logClinicSettingsChange({
      clinicId,
      area: section === 'logo' ? 'branding' : 'clinic_settings',
      itemId,
      action: 'updated',
      targetTable: 'clinics',
      targetId: clinicId,
      summary,
      before,
      after: payload,
    });
    refresh();
  };

  const savePatientIdRule = async () => {
    if (!clinicId) return;
    setSaving(true);
    const payload = { ...rule, clinic_id: clinicId, branch_id: null };
    const { error } = idRule?.id
      ? await supabase.from('clinic_patient_id_rules').update(payload as any).eq('id', idRule.id)
      : await supabase.from('clinic_patient_id_rules').insert(payload as any);
    setSaving(false);
    if (error) {
      toast.error(`Could not save: ${error.message}`);
      return;
    }
    toast.success('Patient ID format saved.');
    void logClinicSettingsChange({
      clinicId,
      area: 'clinic_settings',
      itemId,
      action: idRule?.id ? 'updated' : 'created',
      targetTable: 'clinic_patient_id_rules',
      targetId: idRule?.id ?? null,
      summary: 'Patient ID format',
      before: idRule ?? null,
      after: rule,
    });
    refresh();
  };

  const uploadLogo = async (file: File) => {
    if (!clinicId) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const path = `clinic-logos/${clinicId}/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('doctor-branding')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('doctor-branding').getPublicUrl(path);
      const url = pub.publicUrl;
      const { error } = await supabase.from('clinics').update({ clinic_logo_url: url }).eq('id', clinicId);
      if (error) throw error;
      setForm((p) => ({ ...p, clinic_logo_url: url }));
      toast.success('Logo uploaded.');
      void logClinicSettingsChange({
        clinicId,
        area: 'branding',
        itemId,
        action: 'uploaded',
        targetTable: 'clinics',
        targetId: clinicId,
        summary: 'Clinic logo',
        before: { clinic_logo_url: clinic?.clinic_logo_url ?? null },
        after: { clinic_logo_url: url },
      });
      refresh();
    } catch (e: any) {
      toast.error(e?.message || 'Could not upload the logo.');
    } finally {
      setUploading(false);
    }
  };

  if (isLoading || permissionLoading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading clinic settings…
      </div>
    );
  }

  if (!clinicId) {
    return <p className="py-4 text-sm text-muted-foreground">Select a clinic first.</p>;
  }

  const readOnlyNote = !canEdit ? (
    <Alert variant="destructive">
      <ShieldAlert className="h-4 w-4" />
      <AlertDescription>{reason ?? 'You do not have permission to edit these settings.'}</AlertDescription>
    </Alert>
  ) : null;

  const disabled = !canEdit || saving;

  return (
    <div className="space-y-4 pt-2">
      {readOnlyNote}

      {section === 'profile' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Clinic name *</Label>
            <Input
              className="h-10"
              value={form.clinic_name ?? ''}
              disabled={disabled}
              onChange={(e) => set('clinic_name', e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Address</Label>
            <Textarea
              rows={2}
              value={form.address ?? ''}
              disabled={disabled}
              onChange={(e) => set('address', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Phone</Label>
            <Input
              className="h-10"
              value={form.phone ?? ''}
              disabled={disabled}
              onChange={(e) => set('phone', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Email</Label>
            <Input
              className="h-10"
              value={form.email ?? ''}
              disabled={disabled}
              onChange={(e) => set('email', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button
              disabled={disabled}
              onClick={() => saveClinic(['clinic_name', 'address', 'phone', 'email'], 'Clinic profile')}
            >
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Save profile
            </Button>
          </div>
        </div>
      ) : null}

      {section === 'tax' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">GSTIN</Label>
            <Input
              className="h-10"
              value={form.gstin ?? ''}
              disabled={disabled}
              placeholder="27ABCDE1234F1Z5"
              onChange={(e) => set('gstin', e.target.value.toUpperCase())}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">State code</Label>
            <Input
              className="h-10"
              value={form.state_code ?? ''}
              disabled={disabled}
              placeholder="27"
              onChange={(e) => set('state_code', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button disabled={disabled} onClick={() => saveClinic(['gstin', 'state_code'], 'GSTIN & state code')}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Save tax identity
            </Button>
          </div>
        </div>
      ) : null}

      {section === 'logo' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {form.clinic_logo_url ? (
              <img
                src={form.clinic_logo_url}
                alt="Clinic logo"
                className="h-16 w-16 rounded-md border border-border object-contain"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-border text-[10px] text-muted-foreground">
                No logo
              </div>
            )}
            <label className="inline-flex">
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                disabled={disabled || uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadLogo(f);
                  e.currentTarget.value = '';
                }}
              />
              <Button asChild variant="outline" disabled={disabled || uploading}>
                <span>
                  {uploading ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-1.5 h-4 w-4" />
                  )}
                  {form.clinic_logo_url ? 'Replace logo' : 'Upload logo'}
                </span>
              </Button>
            </label>
          </div>
          <LetterheadPreview data={previewData} />
        </div>
      ) : null}

      {section === 'rx_layout' ? (
        <div className="space-y-3">
          <AiLetterheadHtmlAssistant
            disabled={disabled}
            clinic={{
              clinic_name: form.clinic_name,
              address: form.address,
              phone: form.phone,
              email: form.email,
              gstin: form.gstin,
              logo_url: form.clinic_logo_url,
            }}
            currentHeader={form.prescription_header_html ?? ''}
            currentFooter={form.prescription_footer_html ?? ''}
            onGenerated={({ header_html, footer_html }) => {
              set('prescription_header_html', header_html);
              set('prescription_footer_html', footer_html);
            }}
          />
          <div className="space-y-1.5">
            <Label className="text-xs">Prescription header block (HTML)</Label>

            <Textarea
              rows={3}
              value={form.prescription_header_html ?? ''}
              disabled={disabled}
              onChange={(e) => set('prescription_header_html', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Prescription footer block (HTML)</Label>
            <Textarea
              rows={3}
              value={form.prescription_footer_html ?? ''}
              disabled={disabled}
              onChange={(e) => set('prescription_footer_html', e.target.value)}
            />
          </div>
          <LetterheadPreview data={previewData} />
          <div className="flex justify-end">
            <Button
              disabled={disabled}
              onClick={() =>
                saveClinic(
                  ['prescription_header_html', 'prescription_footer_html'],
                  'Prescription header & footer',
                )
              }
            >
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Save layout
            </Button>
          </div>
        </div>
      ) : null}

      {section === 'patient_id' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Pattern</Label>
            <Input
              className="h-10"
              value={rule.pattern}
              disabled={disabled}
              placeholder="YYMM-####"
              onChange={(e) => setRule((p) => ({ ...p, pattern: e.target.value }))}
            />
            <p className="text-xs text-muted-foreground">
              YY = year, MM = month, #### = running registration number.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Sequence length</Label>
            <Input
              className="h-10"
              type="number"
              value={rule.sequence_length}
              disabled={disabled}
              onChange={(e) => setRule((p) => ({ ...p, sequence_length: Number(e.target.value) || 4 }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Start number</Label>
            <Input
              className="h-10"
              type="number"
              value={rule.start_number}
              disabled={disabled}
              onChange={(e) => setRule((p) => ({ ...p, start_number: Number(e.target.value) || 1 }))}
            />
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Switch
              checked={rule.sequence_per_branch}
              disabled={disabled}
              onCheckedChange={(c) => setRule((p) => ({ ...p, sequence_per_branch: c }))}
            />
            <span className="text-sm text-muted-foreground">Separate sequence per branch</span>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button disabled={disabled} onClick={savePatientIdRule}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Save ID format
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
