import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Loader2, Send, Phone } from 'lucide-react';

export const GPDermaReferrals: React.FC = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      setError(null);

      // referrals.gp_id stores gp_profiles.id; keep the auth id as a fallback
      // for any legacy rows written with the user id.
      const { data: gpProfile } = await supabase
        .from('gp_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      const gpIds = [gpProfile?.id, user.id].filter(Boolean) as string[];

      const { data, error: queryError } = await supabase
        .from('referrals')
        .select('id, referral_type, referred_specialty, referral_reason, referral_notes, referral_date, status, priority, external_doctor_name, external_doctor_phone, external_doctor_specialty, patient_id, created_at')
        .in('gp_id', gpIds)
        .order('created_at', { ascending: false });

      if (queryError) {
        console.error('Failed to load referrals:', queryError);
        setError(queryError.message);
      }
      setRows(data ?? []);
      setLoading(false);
    })();
  }, [user?.id]);

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="Referrals" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-3">
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : error ? (
          <Card className="border-0 shadow-sm"><CardContent className="py-10 text-center">
            <p className="text-sm text-destructive">Couldn't load referrals.</p>
            <p className="text-xs text-muted-foreground mt-1">{error}</p>
          </CardContent></Card>
        ) : rows.length === 0 ? (
          <Card className="border-0 shadow-sm"><CardContent className="py-10 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2">
              <Send className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No referrals yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Generate a referral from any report flagged for specialist review.</p>
          </CardContent></Card>
        ) : rows.map(r => (
          <Card key={r.id} className="border-0 shadow-sm">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {r.external_doctor_name || r.referred_specialty || 'Specialist'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {r.external_doctor_specialty || r.referred_specialty}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <Badge variant={r.status === 'completed' ? 'secondary' : 'outline'} className="text-[10px]">{r.status ?? 'pending'}</Badge>
                  {r.priority && <Badge className="text-[10px] bg-amber-100 text-amber-800 hover:bg-amber-100">{r.priority}</Badge>}
                </div>
              </div>
              {r.referral_reason && <p className="text-xs"><span className="text-muted-foreground">Reason: </span>{r.referral_reason}</p>}
              {r.referral_notes && <p className="text-xs text-muted-foreground line-clamp-2">{r.referral_notes}</p>}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-muted-foreground">
                  {r.referral_date ? new Date(r.referral_date).toLocaleDateString() : new Date(r.created_at).toLocaleDateString()}
                </span>
                {r.external_doctor_phone && (
                  <a href={`tel:${r.external_doctor_phone}`} className="text-[11px] text-emerald-700 flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {r.external_doctor_phone}
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </main>
    </div>
  );
};

export default GPDermaReferrals;
