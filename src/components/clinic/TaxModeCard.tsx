import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Receipt } from 'lucide-react';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';

interface Props { clinicId: string; withCard?: boolean; reloadOnSave?: boolean }

/** GST registered Yes / No. Available to clinic admins and super admins. */
export function TaxModeCard({ clinicId, withCard = true, reloadOnSave = true }: Props) {
  const qc = useQueryClient();
  const { isNoGst, gstin, loading } = useClinicTaxMode(clinicId);
  const [saving, setSaving] = useState(false);
  const [askGstin, setAskGstin] = useState(false);
  const [gstinInput, setGstinInput] = useState('');

  const save = async (mode: 'gst' | 'none', newGstin?: string) => {
    setSaving(true);
    try {
      const patch: any = { tax_mode: mode, updated_at: new Date().toISOString() };
      if (newGstin) patch.gstin = newGstin.trim().toUpperCase();
      const { error } = await supabase.from('clinics').update(patch).eq('id', clinicId);
      if (error) throw error;
      await logClinicSettingsChange({
        clinicId, area: 'clinic_settings', action: 'update', targetTable: 'clinics', targetId: clinicId,
        summary: mode === 'gst' ? 'GST turned on' : 'GST turned off (No-GST: bills print as Receipt)',
        before: { tax_mode: mode === 'gst' ? 'none' : 'gst' }, after: { tax_mode: mode, ...(newGstin ? { gstin: newGstin.trim().toUpperCase() } : {}) },
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['clinic-tax-mode', clinicId] }),
        qc.invalidateQueries({ queryKey: ['clinic-bootstrap'] }),
        qc.invalidateQueries({ queryKey: ['admin-clinics'] }),
      ]);
      setAskGstin(false);
      toast.success(mode === 'gst' ? 'GST enabled. New bills will include GST.' : 'GST turned off. New bills will be Receipts with no tax.');
      if (reloadOnSave) setTimeout(() => window.location.reload(), 600);
    } catch (e: any) {
      toast.error(e.message || 'Failed to update GST setting');
    } finally {
      setSaving(false);
    }
  };

  const onToggle = (on: boolean) => {
    if (on) {
      if (gstin) save('gst');
      else { setGstinInput(''); setAskGstin(true); }
    } else save('none');
  };

  const body = (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor={`tax-mode-${clinicId}`} className="text-body-sm font-medium">GST registered</Label>
          <p className="text-body-xs text-muted-foreground max-w-md">
            Turn off if the clinic has no GST registration. Bills then show no tax, no HSN and print as a
            "Receipt". Past bills stay as they are.
          </p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          {(saving || loading) && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <Switch id={`tax-mode-${clinicId}`} checked={!isNoGst || askGstin} disabled={saving || loading} onCheckedChange={onToggle} />
        </div>
      </div>
      {askGstin && (
        <div className="flex flex-col sm:flex-row gap-2">
          <Input placeholder="Enter GSTIN (15 characters)" value={gstinInput} onChange={(e) => setGstinInput(e.target.value)} maxLength={15} className="h-10" />
          <Button disabled={gstinInput.trim().length !== 15 || saving} onClick={() => save('gst', gstinInput)}>Enable GST</Button>
          <Button variant="ghost" onClick={() => setAskGstin(false)}>Cancel</Button>
        </div>
      )}
      <Badge variant={isNoGst ? 'secondary' : 'default'}>{isNoGst ? 'No GST: bills print as Receipt' : `GST on${gstin ? ` · ${gstin}` : ''}`}</Badge>
    </div>
  );

  if (!withCard) return body;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-heading-sm"><Receipt className="h-4 w-4 text-primary" />GST / Tax</CardTitle>
        <CardDescription>Is this clinic registered under GST?</CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
