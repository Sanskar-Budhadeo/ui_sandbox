import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Loader2, Search, User, ChevronRight } from 'lucide-react';

interface Patient {
  id: string;
  full_name: string;
  is_anonymous: boolean;
  age: number | null;
  gender: string | null;
  phone: string | null;
  created_at: string;
}

export const GPDermaPatients: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [scanCounts, setScanCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: pts } = await supabase
        .from('gp_patients')
        .select('id, full_name, is_anonymous, age, gender, phone, created_at')
        .eq('gp_user_id', user.id)
        .order('created_at', { ascending: false });
      const list = (pts as Patient[]) ?? [];
      setPatients(list);

      const { data: reps } = await supabase
        .from('gp_derma_reports')
        .select('patient_id')
        .eq('gp_user_id', user.id);
      const counts: Record<string, number> = {};
      (reps ?? []).forEach((r: any) => { counts[r.patient_id] = (counts[r.patient_id] ?? 0) + 1; });
      setScanCounts(counts);
      setLoading(false);
    })();
  }, [user?.id]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return patients;
    return patients.filter(p =>
      p.full_name.toLowerCase().includes(t) || (p.phone ?? '').includes(t)
    );
  }, [patients, q]);

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="Patients" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or phone"
            value={q}
            onChange={e => setQ(e.target.value)}
            className="pl-9 h-11"
          />
        </div>

        <Card className="border-0 shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2">
                  <User className="w-5 h-5 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">No patients yet.</p>
              </div>
            ) : (
              <ul className="divide-y">
                {filtered.map(p => (
                  <li key={p.id}>
                    <button
                      onClick={() => navigate(`/gp-derma/settings/patients/${p.id}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-emerald-50/60 text-left"
                    >
                      <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 font-semibold text-xs">
                        {p.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            {p.is_anonymous ? 'Anonymous' : p.full_name}
                          </p>
                          {p.is_anonymous && <Badge variant="outline" className="text-[9px] py-0">ANON</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {[p.age && `${p.age}y`, p.gender, p.phone].filter(Boolean).join(' · ') || 'No details'}
                        </p>
                      </div>
                      <div className="text-right flex items-center gap-1">
                        <Badge variant="secondary" className="text-[10px]">
                          {scanCounts[p.id] ?? 0} scan{(scanCounts[p.id] ?? 0) === 1 ? '' : 's'}
                        </Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default GPDermaPatients;
