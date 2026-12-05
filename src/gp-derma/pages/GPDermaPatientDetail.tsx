import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { Loader2, Scan, ShieldAlert, ChevronRight } from 'lucide-react';
import { diagnosisText } from '@/gp-derma/utils/diagnosisText';

export const GPDermaPatientDetail: React.FC = () => {
  const { patientId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !patientId) return;
    (async () => {
      const [{ data: pt }, { data: rp }] = await Promise.all([
        supabase.from('gp_patients').select('*').eq('id', patientId).maybeSingle(),
        supabase.from('gp_derma_reports')
          .select('id, scan_type, created_at, ai_result')
          .eq('gp_user_id', user.id).eq('patient_id', patientId)
          .order('created_at', { ascending: false }),
      ]);
      setPatient(pt); setReports(rp ?? []); setLoading(false);
    })();
  }, [user?.id, patientId]);

  if (loading) return (
    <div className="w-full"><GPDermaHeader subtitle="Patient" showBack />
      <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
    </div>
  );

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="Patient" showBack />
      <main className="p-4 max-w-2xl mx-auto space-y-4">
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="text-base">{patient?.is_anonymous ? 'Anonymous patient' : patient?.full_name}</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-3 gap-3 text-xs">
            <div><p className="text-muted-foreground">Age</p><p className="font-medium">{patient?.age ?? '—'}</p></div>
            <div><p className="text-muted-foreground">Sex</p><p className="font-medium">{patient?.gender ?? '—'}</p></div>
            <div><p className="text-muted-foreground">Phone</p><p className="font-medium truncate">{patient?.phone ?? '—'}</p></div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Scan history</CardTitle>
            <Badge variant="secondary" className="text-[10px]">{reports.length}</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {reports.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No scans for this patient.</p>
            ) : (
              <ul className="divide-y">
                {reports.map(r => {
                  const isCancer = r.scan_type === 'cancer';
                  return (
                    <li key={r.id}>
                      <button onClick={() => navigate(`/gp-derma/report/${r.id}`)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-emerald-50/60 text-left">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isCancer ? 'bg-destructive/10 text-destructive' : 'bg-emerald-100 text-emerald-700'}`}>
                          {isCancer ? <ShieldAlert className="w-4 h-4" /> : <Scan className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{diagnosisText(r.ai_result?.diagnosis) ?? 'Pending'}</p>
                          <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default GPDermaPatientDetail;
