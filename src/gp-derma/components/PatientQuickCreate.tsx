import React, { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { PhoneInput } from '@/components/ui/phone-input';
import { validatePhone } from '@/lib/phone';

interface Props {
  mode: 'anon' | 'named';
  gpUserId: string;
  onCreated: (patientId: string) => void;
  onCancel: () => void;
  onError: (msg: string) => void;
}

function randomId(len = 6) {
  return Math.random().toString(36).slice(2, 2 + len).toUpperCase();
}

export const PatientQuickCreate: React.FC<Props> = ({ mode, gpUserId, onCreated, onCancel, onError }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'male' | 'female' | 'other'>('male');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const isAnon = mode === 'anon';
      const fullName = isAnon ? `Anonymous-${randomId()}` : name.trim();
      if (!isAnon && !fullName) { onError('Name is required'); setLoading(false); return; }

      const payload: any = {
        full_name: fullName,
        is_anonymous: isAnon,
        gp_user_id: gpUserId,
      };
      if (!isAnon) {
        if (age) payload.age = Number(age);
        if (sex) payload.gender = sex;
        if (phone) {
          const result = validatePhone(phone);
          if (!result.valid) { onError(result.error || 'Invalid phone number'); return; }
          payload.phone = result.normalized;
        }
      }

      const { data, error } = await supabase
        .from('gp_patients')
        .insert(payload)
        .select('id')
        .single();

      if (error) throw error;

      onCreated((data as any).id);
    } catch (err: any) {
      onError(err?.message ?? 'Failed to create patient');
    } finally {
      setLoading(false);
    }
  };

  // For anonymous, auto-submit on mount via button
  if (mode === 'anon') {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Create anonymous patient</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            An anonymous record will be created (no name, no phone). You can scan immediately.
          </p>
          <div className="flex gap-2">
            <Button onClick={() => submit()} disabled={loading} className="flex-1">
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating…</> : 'Create & continue'}
            </Button>
            <Button variant="ghost" onClick={onCancel} disabled={loading}>Cancel</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">New patient</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Full name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Age</Label>
              <Input type="number" min={0} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div>
              <Label>Sex</Label>
              <select value={sex} onChange={(e) => setSex(e.target.value as any)}
                className="w-full h-10 px-3 rounded-md border bg-background text-sm">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <Label>Phone (optional)</Label>
            <PhoneInput value={phone} onChange={setPhone} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating…</> : 'Create & continue'}
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel} disabled={loading}>Cancel</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default PatientQuickCreate;
