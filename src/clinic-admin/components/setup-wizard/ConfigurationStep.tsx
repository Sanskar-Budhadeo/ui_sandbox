import { useState, useEffect } from 'react';
import { TaxModeCard } from '@/components/clinic/TaxModeCard';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Loader2, Save, DollarSign, Percent, Wallet, Info } from 'lucide-react';
import { CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';

interface ClinicSettings {
  default_consultation_price: number;
  default_follow_up_price: number | null;
  default_consultation_duration: number;
  default_procedure_duration: number;
  tax_percent: number;
  tax_name: string;
  default_inventory_gst: number;
  wallet_enabled: boolean;
  wallet_min_balance: number;
}

interface ConfigurationStepProps {
  clinicId: string;
}

export function ConfigurationStep({ clinicId }: ConfigurationStepProps) {
  const { clinic, refetch } = useClinic();
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<ClinicSettings>({
    default_consultation_price: CLINIC_DEFAULTS.default_consultation_price,
    default_follow_up_price: CLINIC_DEFAULTS.default_follow_up_price,
    default_consultation_duration: CLINIC_DEFAULTS.default_consultation_duration,
    default_procedure_duration: CLINIC_DEFAULTS.default_procedure_duration,
    tax_percent: CLINIC_DEFAULTS.tax_percent,
    tax_name: CLINIC_DEFAULTS.tax_name,
    default_inventory_gst: CLINIC_DEFAULTS.default_inventory_gst,
    wallet_enabled: CLINIC_DEFAULTS.wallet_enabled,
    wallet_min_balance: CLINIC_DEFAULTS.wallet_min_balance,
  });

  useEffect(() => {
    if (clinic?.settings) {
      const clinicSettings = clinic.settings as Record<string, any>;
      setSettings({
        default_consultation_price: clinicSettings.default_consultation_price ?? CLINIC_DEFAULTS.default_consultation_price,
        default_follow_up_price: clinicSettings.default_follow_up_price ?? null,
        default_consultation_duration: clinicSettings.default_consultation_duration ?? CLINIC_DEFAULTS.default_consultation_duration,
        default_procedure_duration: clinicSettings.default_procedure_duration ?? CLINIC_DEFAULTS.default_procedure_duration,
        tax_percent: clinicSettings.tax_percent ?? CLINIC_DEFAULTS.tax_percent,
        tax_name: clinicSettings.tax_name ?? CLINIC_DEFAULTS.tax_name,
        default_inventory_gst: clinicSettings.default_inventory_gst ?? CLINIC_DEFAULTS.default_inventory_gst,
        wallet_enabled: clinicSettings.wallet_enabled ?? CLINIC_DEFAULTS.wallet_enabled,
        wallet_min_balance: clinicSettings.wallet_min_balance ?? CLINIC_DEFAULTS.wallet_min_balance,
      });
    }
  }, [clinic]);

  const handleSave = async () => {
    if (!clinicId) return;

    setIsSaving(true);
    try {
      const existingSettings = (clinic?.settings as Record<string, any>) || {};
      const updatedSettings = { ...existingSettings, ...settings };

      const { error } = await supabase
        .from('clinics')
        .update({
          settings: updatedSettings,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);

      if (error) throw error;

      toast.success('Configuration saved!');
      refetch();
    } catch (error: any) {
      console.error('Error saving settings:', error);
      toast.error(error.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Inline Help */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border">
        <Info className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
        <p className="text-sm text-muted-foreground">
          Set your clinic's default pricing, tax rates, and wallet settings. These can be updated
          anytime from <span className="font-medium text-foreground">Settings → Configuration</span>.
        </p>
      </div>

      {/* Pricing & Duration */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">Pricing & Duration</CardTitle>
              <CardDescription>Default pricing for consultations and procedures</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="wizard_consultation_price">Consultation Price (₹)</Label>
            <Input
              id="wizard_consultation_price"
              type="number"
              min={0}
              value={settings.default_consultation_price}
              onChange={(e) => updateSetting('default_consultation_price', Number(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard_follow_up_price">Follow-up Price (₹)</Label>
            <Input id="wizard_follow_up_price" type="number" min={0} value={settings.default_follow_up_price ?? ''} onChange={e => updateSetting('default_follow_up_price', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard_consultation_duration">Consultation Duration (min)</Label>
            <Input
              id="wizard_consultation_duration"
              type="number"
              min={5}
              value={settings.default_consultation_duration}
              onChange={(e) => updateSetting('default_consultation_duration', Number(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard_procedure_duration">Procedure Duration (min)</Label>
            <Input
              id="wizard_procedure_duration"
              type="number"
              min={5}
              value={settings.default_procedure_duration}
              onChange={(e) => updateSetting('default_procedure_duration', Number(e.target.value))}
            />
          </div>
        </CardContent>
      </Card>

      {clinicId && <TaxModeCard clinicId={clinicId} />}

      {/* Tax Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">Tax Settings</CardTitle>
              <CardDescription>Tax rates applied to invoices and billing</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="wizard_tax_name">Tax Name</Label>
            <Input
              id="wizard_tax_name"
              value={settings.tax_name}
              onChange={(e) => updateSetting('tax_name', e.target.value)}
              placeholder="GST"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard_tax_percent">Tax Rate (%)</Label>
            <Input
              id="wizard_tax_percent"
              type="number"
              min={0}
              max={100}
              value={settings.tax_percent}
              onChange={(e) => updateSetting('tax_percent', Number(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wizard_inventory_gst">Inventory GST (%)</Label>
            <Input
              id="wizard_inventory_gst"
              type="number"
              min={0}
              max={100}
              value={settings.default_inventory_gst}
              onChange={(e) => updateSetting('default_inventory_gst', Number(e.target.value))}
            />
          </div>
        </CardContent>
      </Card>

      {/* Wallet Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">Patient Wallet</CardTitle>
              <CardDescription>Prepaid wallet for patient payments</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Patient Wallet</Label>
              <p className="text-sm text-muted-foreground">
                Allow patients to maintain a prepaid balance
              </p>
            </div>
            <Switch
              checked={settings.wallet_enabled}
              onCheckedChange={(checked) => updateSetting('wallet_enabled', checked)}
            />
          </div>
          {settings.wallet_enabled && (
            <div className="space-y-2">
              <Label htmlFor="wizard_wallet_min">Minimum Wallet Balance (₹)</Label>
              <Input
                id="wizard_wallet_min"
                type="number"
                min={0}
                value={settings.wallet_min_balance}
                onChange={(e) => updateSetting('wallet_min_balance', Number(e.target.value))}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Configuration
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
