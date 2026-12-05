import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Building2, MapPin, Save, Loader2, Shield } from 'lucide-react';
import { ClinicLogoUpload } from '@/shared/components/clinic';
import { PhoneInput } from '@/components/ui/phone-input';
import { Switch } from '@/components/ui/switch';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { requiresPatientDob } from '@/lib/supabase-shared/patient-dob-policy';
import { GoogleMapsLocationField } from '@/shared/components/location/GoogleMapsLocationField';
import { PatientLinksFields } from '@/shared/components/location/PatientLinksFields';
import { botPatientLinks, resolvePatientLinks, validPatientUrl, type PatientLinks } from '@/lib/supabase-shared/clinic-patient-links';
import { validateClinicProfile, type ClinicProfileErrors } from '../lib/clinicProfileValidation';

export default function ClinicSettings() {
  const queryClient = useQueryClient();
  const [requirePatientDob, setRequirePatientDob] = useState(false);
  const { clinic, licenseTier, refetch } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const activeTab = 'info';
  const [isSaving, setIsSaving] = useState(false);
  
  // Clinic edit state
  const [clinicName, setClinicName] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [clinicEmail, setClinicEmail] = useState('');
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null);
  const [clinicGstin, setClinicGstin] = useState('');
  const [clinicStateCode, setClinicStateCode] = useState('');
  const [clinicBillingAddress, setClinicBillingAddress] = useState('');
  const [clinicGoogleMapsUrl, setClinicGoogleMapsUrl] = useState('');
  const [patientLinks, setPatientLinks] = useState<PatientLinks>({});
  const [fieldErrors, setFieldErrors] = useState<ClinicProfileErrors>({});

  // Initialize state from clinic data
  useEffect(() => {
    if (clinic) {
      setClinicName(clinic.clinic_name || '');
      setClinicAddress(clinic.address || '');
      setClinicPhone(clinic.phone || '');
      setClinicEmail(clinic.email || '');
      setClinicLogoUrl(clinic.clinic_logo_url || null);
      setClinicGstin(clinic.gstin || '');
      setClinicStateCode(clinic.state_code || '');
      const s = clinic.settings as Record<string, any> | undefined;
      setRequirePatientDob(requiresPatientDob(s));
      setClinicBillingAddress(s?.billing_address || '');
      setClinicGoogleMapsUrl((clinic as any).google_maps_url || s?.google_maps_url || '');
      setPatientLinks(resolvePatientLinks(null, clinic as any));
    }
  }, [clinic]);
  useEffect(() => {
    if (!clinic?.id) return;
    let active = true;
    supabase.from('whatsapp_bot_settings').select('receptionist,receptionist_config').eq('clinic_id', clinic.id).maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const links = resolvePatientLinks(null, clinic as any, botPatientLinks(data));
        setPatientLinks(current => ({ ...links, ...current }));
        setClinicGoogleMapsUrl(current => current || links.google_map || '');
      });
    return () => { active = false; };
  }, [clinic]);

  // Set header actions for save button when on info tab
  useEffect(() => {
    if (activeTab === 'info') {
      setActions(
        <Button onClick={handleSaveClinicInfo} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </>
          )}
        </Button>
      );
    } else {
      clearActions();
    }
    return () => clearActions();
  }, [activeTab, isSaving, clinicName, clinicAddress, clinicGoogleMapsUrl, patientLinks, clinicPhone, clinicEmail, clinicLogoUrl, clinicGstin, clinicStateCode, clinicBillingAddress, requirePatientDob, setActions, clearActions]);

  const handleSaveClinicInfo = async () => {
    if (!clinic?.id) return;

    const validation = validateClinicProfile({
      clinicName,
      phone: clinicPhone,
      email: clinicEmail,
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      toast.error(validation.firstError || 'Please fix the highlighted fields');
      return;
    }
    setFieldErrors({});

    setIsSaving(true);
    try {
      for (const value of [clinicGoogleMapsUrl, ...Object.values(patientLinks)]) {
        if (value?.trim() && !validPatientUrl(value)) throw new Error('Enter a valid http:// or https:// patient link');
      }
      // Merge billing_address and google_maps_url into settings JSONB
      const existingSettings = (clinic.settings as Record<string, any>) || {};
      const updatedSettings = {
        ...existingSettings,
        require_patient_dob: requirePatientDob,
        billing_address: clinicBillingAddress || null,
        google_maps_url: clinicGoogleMapsUrl?.trim() || null,
        patient_links: { ...patientLinks, google_map: clinicGoogleMapsUrl.trim() },
      };

      // Update clinic table
      const { error: clinicError } = await supabase
        .from('clinics')
        .update({
          clinic_name: validation.normalized.clinicName,
          address: clinicAddress,
          google_maps_url: clinicGoogleMapsUrl?.trim() || null,
          phone: validation.normalized.phone,
          email: validation.normalized.email,
          clinic_logo_url: clinicLogoUrl,
          gstin: clinicGstin || null,
          state_code: clinicStateCode || null,
          settings: updatedSettings,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', clinic.id);

      if (clinicError) throw clinicError;

      // Sync to all doctor_profiles in this clinic
      const { error: syncError } = await supabase
        .from('doctor_profiles')
        .update({
          clinic_name: validation.normalized.clinicName,
          clinic_address: clinicAddress,
          clinic_logo_url: clinicLogoUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('clinic_id', clinic.id);

      if (syncError) throw syncError;

      toast.success('Clinic information updated!');
      await invalidateClinicState(queryClient, clinic.id);
      await refetch();
    } catch (error: any) {
      console.error('Error saving clinic info:', error);
      toast.error(error.message || 'Failed to save clinic information');
    } finally {
      setIsSaving(false);
    }
  };

  if (!clinic) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Building2 className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Clinic Found</h3>
          <p className="text-muted-foreground">
            You are not associated with any clinic.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Clinic Information</CardTitle>
              <CardDescription>
                Update your clinic details, logo, and contact information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <ClinicLogoUpload
                logoUrl={clinicLogoUrl}
                onLogoUrlChange={setClinicLogoUrl}
              />
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="clinic_name">Clinic Name</Label>
                  <Input
                    id="clinic_name"
                    value={clinicName}
                    onChange={(e) => {
                      setClinicName(e.target.value);
                      if (fieldErrors.clinicName) setFieldErrors((prev) => ({ ...prev, clinicName: undefined }));
                    }}
                    placeholder="Enter clinic name"
                    aria-invalid={!!fieldErrors.clinicName}
                  />
                  {fieldErrors.clinicName && (
                    <p className="text-xs text-destructive">{fieldErrors.clinicName}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="clinic_code">Clinic Code</Label>
                  <Input
                    id="clinic_code"
                    value={clinic.clinic_code}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Clinic code cannot be changed
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="clinic_phone">Phone Number</Label>
                  <PhoneInput
                    id="clinic_phone"
                    value={clinicPhone}
                    onChange={(val) => {
                      setClinicPhone(val);
                      if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-destructive">{fieldErrors.phone}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="clinic_email">Email</Label>
                  <Input
                    id="clinic_email"
                    type="email"
                    value={clinicEmail}
                    onChange={(e) => {
                      setClinicEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="clinic@example.com"
                    aria-invalid={!!fieldErrors.email}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-destructive">{fieldErrors.email}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="clinic_address">Address</Label>
                <Textarea
                  id="clinic_address"
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                  placeholder="Enter clinic address"
                  rows={3}
                />
              </div>

              <GoogleMapsLocationField
                id="clinic_google_maps_url"
                value={clinicGoogleMapsUrl}
                onChange={setClinicGoogleMapsUrl}
                addressContext={clinicAddress || clinicName}
                label="Google Maps Location URL"
                placeholder="https://maps.google.com/?q=... or https://maps.app.goo.gl/..."
                helperText="Default Google Maps location used in WhatsApp appointment confirmations if a branch has not configured its own link."
              />

              {/* GST Compliance Section */}
              <section className="space-y-3 border-t border-border pt-4" aria-label="Online presence and patient links">
                <h3 className="font-medium">Online Presence &amp; Patient Links</h3>
                <PatientLinksFields value={patientLinks} onChange={setPatientLinks} prefix="clinic-links" />
              </section>
              <div className="flex items-center justify-between gap-4 border-t pt-4">
                <Label htmlFor="require_patient_dob">Require Date of Birth / Age</Label>
                <Switch id="require_patient_dob" checked={requirePatientDob} onCheckedChange={setRequirePatientDob} />
              </div>

              <div className="p-4 rounded-lg border bg-muted/30 space-y-4">
                <Label className="flex items-center gap-2 text-sm font-medium">
                  <Shield className="h-4 w-4" />
                  GST & Billing Compliance
                </Label>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="clinic_gstin">GSTIN</Label>
                    <Input
                      id="clinic_gstin"
                      value={clinicGstin}
                      onChange={(e) => setClinicGstin(e.target.value.toUpperCase())}
                      placeholder="22AAAAA0000A1Z5"
                      maxLength={15}
                    />
                    <p className="text-xs text-muted-foreground">
                      15-digit GST Identification Number
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clinic_state_code">State Code</Label>
                    <Input
                      id="clinic_state_code"
                      value={clinicStateCode}
                      onChange={(e) => setClinicStateCode(e.target.value)}
                      placeholder="e.g. 27 (Maharashtra)"
                      maxLength={2}
                    />
                    <p className="text-xs text-muted-foreground">
                      2-digit state code for GST
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="clinic_billing_address">Billing Address</Label>
                  <Textarea
                    id="clinic_billing_address"
                    value={clinicBillingAddress}
                    onChange={(e) => setClinicBillingAddress(e.target.value)}
                    placeholder="Billing address for invoices (defaults to clinic address if blank)"
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground">
                    Used on GST invoices. If blank, the clinic address above will be used.
                  </p>
                </div>
              </div>

              {/* License Plan Section */}
              {licenseTier && (
                <div className="p-4 rounded-lg border bg-muted/30 space-y-2">
                  <Label className="flex items-center gap-2 text-sm font-medium">
                    <Shield className="h-4 w-4" />
                    License Plan
                  </Label>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Plan</p>
                      <p className="font-medium">{licenseTier.tier_label}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Max Branches</p>
                      <p className="font-medium">{licenseTier.max_branches}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Max Kiosks</p>
                      <p className="font-medium">{licenseTier.max_kiosks}</p>
                    </div>
                  </div>
                  {licenseTier.description && (
                    <p className="text-xs text-muted-foreground">{licenseTier.description}</p>
                  )}
                </div>
              )}
              <div className="flex justify-end border-t pt-4">
                <Button onClick={handleSaveClinicInfo} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </CardContent>
          </Card>
    </div>
  );
}
