import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Loader2, Save } from 'lucide-react';

export const GPDermaAccount: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: '', medical_license_number: '', specialization: '',
    phone: '', email: '', address: '',
  });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('gp_profiles')
        .select('full_name, medical_license_number, specialization, phone, email, address')
        .eq('user_id', user.id).maybeSingle();
      if (data) setForm(f => ({ ...f, ...data }));
      setLoading(false);
    })();
  }, [user?.id]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from('gp_profiles').upsert({
      user_id: user.id, ...form, email: form.email || user.email,
    }, { onConflict: 'user_id' });
    setSaving(false);
    toast({
      title: error ? 'Save failed' : 'Saved',
      description: error?.message,
      variant: error ? 'destructive' : 'default',
    });
  };

  const field = (k: keyof typeof form, label: string, type = 'text') => (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input type={type} value={form[k] ?? ''} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} className="h-11" />
    </div>
  );

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="My account" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-4">
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">GP profile</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {field('full_name', 'Full name')}
              {field('medical_license_number', 'Medical Council registration no.')}
              {field('specialization', 'Specialisation')}
              {field('phone', 'Phone', 'tel')}
              {field('email', 'Email', 'email')}
              {field('address', 'Clinic address')}
              <Button onClick={save} disabled={saving} className="w-full h-12">
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save changes
              </Button>
              <p className="text-[11px] text-muted-foreground pt-1">
                Registered email: <span className="font-medium">{user?.email}</span> · Contact support to change.
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
};

export default GPDermaAccount;
