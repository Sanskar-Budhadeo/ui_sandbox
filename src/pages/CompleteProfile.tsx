import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Loader2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { ClinicFormHeader, type FormBranding } from '@/components/intake/ClinicFormHeader';
import { PROFILE_FIELDS } from '@/lib/supabase-shared/profile-completion';
import { legacyClinicFormUrl } from '@/lib/publicFormRecovery';

const FIELDS: Record<string, { label: string; type?: string; options?: string[] }> = {
  email: { label: 'Email', type: 'email' },
  birth_date: { label: 'Date of birth', type: 'date' },
  gender: { label: 'Gender', options: ['male', 'female', 'other'] },
  address_line1: { label: 'Address' },
  city: { label: 'City' },
  state: { label: 'State' },
  postal_code: { label: 'PIN code', type: 'tel' },
  blood_group: { label: 'Blood group', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
  emergency_contact_name: { label: 'Emergency contact name' },
  emergency_contact_phone: { label: 'Emergency contact phone', type: 'tel' },
  occupation: { label: 'Occupation' },
};

export default function CompleteProfile({ previewClinicId }: { previewClinicId?: string } = {}) {
  const { token } = useParams<{ token: string }>();
  const recoveryUrl = legacyClinicFormUrl(window.location.origin, 'complete-profile', token);
  const [state, setState] = useState<'loading' | 'form' | 'done' | 'invalid'>('loading');
  const [info, setInfo] = useState<{ clinic_name?: string; branding?: FormBranding; first_name?: string; missing: string[] }>({ missing: [] });
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (previewClinicId) {
      supabase.from('clinics').select('clinic_name,clinic_logo_url,address,phone').eq('id', previewClinicId).single().then(({ data }) => {
        setInfo({ clinic_name: data?.clinic_name, branding: data ?? undefined, first_name: 'Patient', missing: [...PROFILE_FIELDS] });
        setState('form');
      });
      return;
    }
    supabase.functions.invoke('profile-completion', { body: { action: 'load', token } }).then(({ data, error }) => {
      if (error || !data) return setState('invalid');
      setInfo(data);
      setState(data.status === 'completed' || !data.missing?.length ? 'done' : 'form');
    });
  }, [token, previewClinicId]);

  const submit = async () => {
    if (previewClinicId) { toast.info('Preview only — nothing was saved'); return; }
    setSaving(true);
    const { error } = await supabase.functions.invoke('profile-completion', { body: { action: 'submit', token, fields: values } });
    setSaving(false);
    if (error) return toast.error('Could not save your details. Please try again.');
    setState('done');
  };

  return (
    <div className="min-h-screen bg-muted flex items-start justify-center p-4">
      <Card className="w-full max-w-lg rounded-2xl shadow-xl">
        <ClinicFormHeader branding={info.branding} />
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm"><UserRound className="h-5 w-5 text-primary" />{info.clinic_name || 'Complete your profile'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === 'loading' && <Loader2 className="h-5 w-5 animate-spin mx-auto" />}
          {state === 'invalid' && <div className="space-y-4"><p className="text-muted-foreground">This link is unavailable or has expired. Please contact the clinic.</p>{recoveryUrl && <Button asChild><a href={recoveryUrl} referrerPolicy="no-referrer">Open clinic form</a></Button>}</div>}
          {state === 'done' && <div className="text-center space-y-2 py-6"><CheckCircle2 className="h-10 w-10 text-primary mx-auto" /><p>Thank you! Your details have been saved.</p></div>}
          {state === 'form' && <>
            <p className="text-body-sm text-muted-foreground">Hello {info.first_name}, please fill in the details below. All fields are optional.</p>
            {info.missing.filter(f => FIELDS[f]).map(f => (
              <div key={f} className="space-y-1">
                <Label htmlFor={f}>{FIELDS[f].label}</Label>
                {FIELDS[f].options ? (
                  <Select value={values[f]} onValueChange={v => setValues(s => ({ ...s, [f]: v }))}>
                    <SelectTrigger id={f} className="h-10"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{FIELDS[f].options?.map(o => <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Input id={f} type={FIELDS[f].type || 'text'} className="h-10" value={values[f] || ''} onChange={e => setValues(s => ({ ...s, [f]: e.target.value }))} />
                )}
              </div>
            ))}
            <Button className="w-full h-11" onClick={submit} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save details</Button>
          </>}
        </CardContent>
      </Card>
    </div>
  );
}
