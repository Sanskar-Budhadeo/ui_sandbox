import React, { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { FlaskConical, Loader2 } from 'lucide-react';

const CONSENT_VERSION = 'research-v1';
const CONSENT_WORDING = `I agree that Medikno may use my clinical data — with my name, phone, email, address and face removed — for medical research aimed at improving dermatology AI and public-health insights. I can withdraw this consent at any time. This is optional and does not affect my treatment.`;

/**
 * Opt-in toggle for pseudonymised research use.
 * DPDPA §6 aligned: specific, informed, unambiguous, revocable.
 */
export const ResearchConsentToggle: React.FC<{ variant?: 'consumer' | 'gp' }> = ({ variant = 'consumer' }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [consent, setConsent] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const { data } = await supabase
        .from('profiles')
        .select('research_consent')
        .eq('id', user.id)
        .maybeSingle();
      setConsent(!!data?.research_consent);
      setLoading(false);
    })();
  }, []);

  const onToggle = async (checked: boolean) => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not signed in');
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('profiles')
        .update({
          research_consent: checked,
          research_consent_at: now,
          research_consent_version: CONSENT_VERSION,
        })
        .eq('id', user.id);
      if (error) throw error;

      await supabase.from('research_consent_audit').insert({
        subject_user_id: user.id,
        subject_table: 'profiles',
        subject_row_id: user.id,
        action: checked ? 'granted' : 'withdrawn',
        consent_version: CONSENT_VERSION,
        consent_wording: CONSENT_WORDING,
        actor_user_id: user.id,
        user_agent: navigator.userAgent,
      });

      setConsent(checked);
      toast({
        title: checked ? 'Thank you' : 'Consent withdrawn',
        description: checked
          ? 'Your anonymised data may contribute to medical research.'
          : 'Your data will no longer be used for research from tonight onwards.',
      });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Could not save', description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const accent = variant === 'gp' ? 'text-emerald-700 bg-emerald-100' : 'text-primary bg-primary/10';

  return (
    <Card className="border-0 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-lg ${accent} flex items-center justify-center flex-shrink-0`}>
            <FlaskConical className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium">Contribute anonymised data to research</p>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              ) : (
                <Switch checked={consent} onCheckedChange={onToggle} disabled={saving} />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Optional. If you turn this on, your clinical records — with name, phone, email, address and face
              removed — may be used to improve dermatology AI and for public-health research. You can turn it
              off at any time.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ResearchConsentToggle;
