import React, { useEffect, useRef, useState } from 'react';
import { PATIENT_LANGUAGES } from '@/lib/patientLanguage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { PatientReferralCard } from '@/shared/components/patients/PatientReferralCard';
import { Switch } from '@/components/ui/switch';
import { AlertTriangle, CheckCircle2, Pencil, Save, X, User, Phone, Shield, Heart, Droplets, Megaphone } from 'lucide-react';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface ConsentRow { consent_type: string; consent_given: boolean | null; consent_date: string | null; }

interface Props { patientId: string; appointmentId?: string | null; }

const PATIENT_SPOKEN_LANGUAGES = ['English', 'Hindi', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi', 'Urdu', 'Odia', 'Assamese'];


const DemographicsTab: React.FC<Props> = ({ patientId }) => {
  const queryClient = useQueryClient();
  const { clinic } = useClinic();
  const [editing, setEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});

  const { data: fallbackClinicId } = useQuery({
    queryKey: ['patient-clinic-rel-id', patientId],
    enabled: !clinic?.id && !!patientId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_patient_relationships')
        .select('clinic_id')
        .eq('patient_id', patientId)
        .is('deleted_at', null)
        .limit(1)
        .maybeSingle();
      return data?.clinic_id ?? null;
    },
  });
  const resolvedClinicId = clinic?.id || fallbackClinicId || null;

  const saveProfileChanges = async (rawUpdates: Record<string, any>) => {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(rawUpdates)) {
      if (k === 'height' || k === 'weight') {
        cleaned[k] = v === '' || v === null || v === undefined ? null : Number(v);
      } else if (Array.isArray(v)) {
        cleaned[k] = v;
      } else {
        cleaned[k] = v === '' ? null : v;
      }
    }
    if (resolvedClinicId) {
      const { error } = await supabase.rpc('update_clinic_patient_profile', {
        p_clinic_id: resolvedClinicId,
        p_patient_id: patientId,
        p_changes: cleaned,
      });
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from('profiles')
        .update(cleaned as any)
        .eq('id', patientId);
      if (error) throw error;
    }
  };

  const { data: profile, isLoading } = useQuery({
    queryKey: ['patient-demographics', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', patientId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: consents = [] } = useQuery({
    queryKey: ['patient-comm-consents', patientId],
    queryFn: async () => {
      const { data } = await supabase
        .from('patient_marketing_consent')
        .select('consent_type, consent_given, consent_date, created_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      const map: Record<string, ConsentRow> = {};
      (data || []).forEach((r: any) => { if (!map[r.consent_type]) map[r.consent_type] = r; });
      return Object.values(map);
    },
  });

  const promoConsent = consents.find(c => c.consent_type === 'promotional')?.consent_given ?? null;
  const txnConsent = consents.find(c => c.consent_type === 'transactional')?.consent_given ?? null;

  const consentMut = useMutation({
    mutationFn: async ({ type, value }: { type: 'promotional' | 'transactional'; value: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase.from('patient_marketing_consent').insert({
        patient_id: patientId,
        doctor_id: user.id,
        consent_type: type,
        consent_given: value,
        consent_date: new Date().toISOString(),
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patient-comm-consents', patientId] });
      toast.success('Consent updated');
    },
    onError: (e: any) => toast.error(e.message || 'Failed to update consent'),
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      await saveProfileChanges(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['patient-demographics', patientId] });
      queryClient.invalidateQueries({ queryKey: ['patient-profile-hub', patientId] });
      toast.success('Profile updated');
      setEditing(null);
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to update profile'),
  });

  const startEdit = (section: string) => {
    setEditing(section);
    setFormData({ ...profile, email: patientContactEmail(profile?.email) });
  };

  const saveSection = (fields: string[]) => {
    const updates: Record<string, any> = {};
    fields.forEach(f => { updates[f] = formData[f] ?? null; });
    updateMutation.mutate(updates);
  };

  const cancelEdit = () => { setEditing(null); setFormData({}); };

  const renderField = (label: string, field: string, type: 'text' | 'select' = 'text', options?: string[]) => {
    const isEditing = editing !== null;
    const rawValue = isEditing ? (formData[field] ?? '') : (profile?.[field as keyof typeof profile] ?? '');
    const value = field === 'email' && !isEditing ? patientContactEmail(String(rawValue || '')) : rawValue;

    if (!isEditing) {
      return (
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{label}</Label>
          <p className="text-sm font-medium text-foreground">{String(value) || '—'}</p>
        </div>
      );
    }

    if (type === 'select' && options) {
      return (
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{label}</Label>
          <Select value={String(value)} onValueChange={(v) => setFormData(prev => ({ ...prev, [field]: v }))}>
            <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      );
    }

    return (
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <Input
          className="h-8 text-sm"
          value={String(value)}
          onChange={(e) => setFormData(prev => ({ ...prev, [field]: e.target.value }))}
        />
      </div>
    );
  };

  const renderMultiLanguage = (label: string, field: string, options: string[]) => {
    const isEditing = editing !== null;
    const raw = (isEditing ? formData[field] : profile?.[field as keyof typeof profile]) as string[] | null;
    const selected = Array.isArray(raw) ? raw : [];

    if (!isEditing) {
      return (
        <div className="space-y-1 col-span-2">
          <Label className="text-xs text-muted-foreground">{label}</Label>
          <div className="flex flex-wrap gap-1">
            {selected.length > 0 ? selected.map((item, i) => (
              <Badge key={i} variant="outline" className="text-xs">{item}</Badge>
            )) : <span className="text-sm text-muted-foreground">—</span>}
          </div>
        </div>
      );
    }

    const toggle = (opt: string) => {
      setFormData(prev => {
        const current: string[] = Array.isArray(prev[field]) ? prev[field] : [];
        const next = current.includes(opt) ? current.filter(l => l !== opt) : [...current, opt];
        return { ...prev, [field]: next };
      });
    };

    return (
      <div className="space-y-1 col-span-2">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <div className="flex flex-wrap gap-1.5">
          {options.map(opt => {
            const active = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:bg-muted'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderTags = (label: string, field: string) => {
    const items = (profile?.[field as keyof typeof profile] as string[] | null) || [];
    return (
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <div className="flex flex-wrap gap-1">
          {items.length > 0 ? items.map((item, i) => (
            <Badge key={i} variant="outline" className="text-xs">{item}</Badge>
          )) : <span className="text-sm text-muted-foreground">—</span>}
        </div>
      </div>
    );
  };


  const SectionHeader = ({ title, icon: Icon, section, fields }: { title: string; icon: React.ElementType; section: string; fields: string[] }) => (
    <CardHeader className="pb-3">
      <div className="flex items-center justify-between">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </CardTitle>
        {editing === section ? (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={cancelEdit}><X className="h-3.5 w-3.5" /></Button>
            <Button size="sm" onClick={() => saveSection(fields)} disabled={updateMutation.isPending}>
              <Save className="h-3.5 w-3.5 mr-1" />Save
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => startEdit(section)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </CardHeader>
  );

  // Auto-save: while editing, changed fields save ~1.2s after typing stops
  const [autoState, setAutoState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastSaved = useRef<Record<string, any>>({});
  useEffect(() => {
    if (!editing || !profile) return;
    const changed: Record<string, any> = {};
    Object.keys(formData).forEach((k) => {
      const base = k in lastSaved.current ? lastSaved.current[k] : (profile as any)[k];
      const cur = formData[k];
      const equal = Array.isArray(cur) || Array.isArray(base)
        ? JSON.stringify(cur ?? []) === JSON.stringify(base ?? [])
        : cur === base;
      if (!equal && (typeof cur !== 'object' || cur === null || Array.isArray(cur))) {
        changed[k] = cur === '' ? null : cur;
      }
    });
    if (!Object.keys(changed).length) return;
    const t = window.setTimeout(async () => {
      setAutoState('saving');
      try {
        await saveProfileChanges(changed);
        Object.assign(lastSaved.current, changed);
        setAutoState('saved');
        queryClient.invalidateQueries({ queryKey: ['patient-demographics', patientId] });
        queryClient.invalidateQueries({ queryKey: ['patient-profile-hub', patientId] });
      } catch (err: any) {
        setAutoState('idle');
        toast.error(err?.message || 'Auto-save failed');
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [formData, editing, profile, patientId, queryClient, resolvedClinicId]);
  useEffect(() => { if (!editing) { lastSaved.current = {}; setAutoState('idle'); } }, [editing]);

  const { data: alerts = [] } = useQuery({
    queryKey: ['patient-skin-alerts', patientId, 'demo'],
    queryFn: async () => {
      const { data } = await supabase.from('patient_skin_profiles')
        .select('known_allergies, contraindications, pregnancy_status, keloid_history, herpes_history')
        .eq('patient_id', patientId).maybeSingle();
      const d: any = data || {};
      const list = (v: any) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v ? String(v) : '');
      const out: string[] = [];
      if (list(d.known_allergies)) out.push(`Allergies: ${list(d.known_allergies)}`);
      if (list(d.contraindications)) out.push(`Contraindications: ${list(d.contraindications)}`);
      if (d.pregnancy_status && !['no', 'not_pregnant', 'none', 'na'].includes(String(d.pregnancy_status).toLowerCase())) out.push(`Pregnancy: ${d.pregnancy_status}`);
      if (d.keloid_history) out.push('Keloid history');
      if (d.herpes_history) out.push('Herpes history');
      return out;
    },
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading demographics...</div>;

  return (
    <div className="space-y-4">
      <div className="space-y-2 pb-2">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">Patient Demographics</h3>
          {editing && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              {autoState === 'saving' ? 'Saving…' : autoState === 'saved' ? <><CheckCircle2 className="h-3.5 w-3.5 text-primary" /> All changes saved</> : 'Changes save automatically'}
            </span>
          )}
        </div>
        {alerts.length > 0 && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span><strong>Medical alert:</strong> {alerts.join(' · ')}</span>
          </div>
        )}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lg:col-span-2"><PatientReferralCard patientId={patientId} /></div>
        {/* Personal Information */}
        <Card>
          <SectionHeader title="Personal Information" icon={User} section="personal" 
            fields={['full_name', 'birth_date', 'gender', 'marital_status', 'blood_group', 'occupation', 'nationality', 'language_code', 'preferred_language', 'languages_spoken']} />
          <CardContent className="grid grid-cols-2 gap-3">
            {renderField('Full Name', 'full_name')}
            {renderField('Date of Birth', 'birth_date')}
            {renderField('Gender', 'gender', 'select', ['Male', 'Female', 'Other'])}
            {renderField('Marital Status', 'marital_status', 'select', ['Single', 'Married', 'Divorced', 'Widowed'])}
            {renderField('Blood Group', 'blood_group', 'select', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])}
            {renderField('Occupation', 'occupation')}
            {renderField('Nationality', 'nationality')}
            {renderField('Language (M/H/E)', 'language_code', 'select', PATIENT_LANGUAGES.map((l) => l.code))}
            {renderField('Preferred Language', 'preferred_language', 'select', PATIENT_SPOKEN_LANGUAGES)}
            {renderMultiLanguage('Languages Spoken (select all)', 'languages_spoken', PATIENT_SPOKEN_LANGUAGES)}

          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card>
          <SectionHeader title="Contact Information" icon={Phone} section="contact"
            fields={['phone', 'email', 'address_line1', 'address_line2', 'city', 'state', 'country', 'postal_code']} />
          <CardContent className="grid grid-cols-2 gap-3">
            {renderField('Phone', 'phone')}
            {renderField('Email', 'email')}
            {renderField('Address Line 1', 'address_line1')}
            {renderField('Address Line 2', 'address_line2')}
            {renderField('City', 'city')}
            {renderField('State', 'state')}
            {renderField('Country', 'country')}
            {renderField('Postal Code', 'postal_code')}
          </CardContent>
        </Card>

        {/* Emergency Contact */}
        <Card>
          <SectionHeader title="Emergency Contact" icon={Shield} section="emergency"
            fields={['emergency_contact_name', 'emergency_contact_phone']} />
          <CardContent className="grid grid-cols-2 gap-3">
            {renderField('Contact Name', 'emergency_contact_name')}
            {renderField('Contact Phone', 'emergency_contact_phone')}
          </CardContent>
        </Card>

        {/* ID & Insurance */}
        <Card>
          <SectionHeader title="ID & Insurance" icon={Shield} section="id"
            fields={['id_type', 'id_number', 'insurance_provider', 'insurance_policy_number']} />
          <CardContent className="grid grid-cols-2 gap-3">
            {renderField('ID Type', 'id_type', 'select', ['Aadhaar', 'PAN', 'Passport', 'Driving License', 'Voter ID'])}
            {renderField('ID Number', 'id_number')}
            {renderField('Insurance Provider', 'insurance_provider')}
            {renderField('Policy Number', 'insurance_policy_number')}
          </CardContent>
        </Card>

        {/* Medical Information */}
        <Card>
          <SectionHeader title="Medical Information" icon={Heart} section="medical"
            fields={['height', 'weight']} />
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {renderField('Height (cm)', 'height')}
              {renderField('Weight (kg)', 'weight')}
            </div>
            {renderTags('Allergies', 'allergies')}
            {renderTags('Medical Conditions', 'medical_conditions')}
          </CardContent>
        </Card>

        {/* Skin & Hair Profile */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Droplets className="h-4 w-4 text-primary" />
              Skin & Hair Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Skin Type</Label>
                <p className="text-sm font-medium">{profile?.skin_type || '—'}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Sensitivity</Label>
                <p className="text-sm font-medium">{profile?.sensitivity_level || '—'}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Hair Type</Label>
                <p className="text-sm font-medium">{profile?.hair_type || '—'}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Scalp Condition</Label>
                <p className="text-sm font-medium">{profile?.scalp_condition || '—'}</p>
              </div>
            </div>
            {renderTags('Skin Concerns', 'skin_concerns')}
            {renderTags('Hair Concerns', 'hair_concerns')}
          </CardContent>
        </Card>

        {/* Communication Consent */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              Communication Consent
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Promotional SMS / Email</p>
                <p className="text-xs text-muted-foreground">Marketing campaigns, offers, and reminders for new services.</p>
              </div>
              <Switch
                checked={!!promoConsent}
                onCheckedChange={(v) => consentMut.mutate({ type: 'promotional', value: v })}
                disabled={consentMut.isPending}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Transactional SMS / Email</p>
                <p className="text-xs text-muted-foreground">Appointment confirmations, reports, and payment receipts.</p>
              </div>
              <Switch
                checked={!!txnConsent}
                onCheckedChange={(v) => consentMut.mutate({ type: 'transactional', value: v })}
                disabled={consentMut.isPending}
              />
            </div>
            {(promoConsent === null && txnConsent === null) && (
              <p className="text-xs text-muted-foreground italic">No consent recorded yet — toggling will create the first record.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DemographicsTab;
