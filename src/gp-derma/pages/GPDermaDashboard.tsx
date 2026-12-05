import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { PatientQuickCreate } from '../components/PatientQuickCreate';
import { UserPlus, UserX, ShieldAlert, Scan, ChevronRight, Loader2 } from 'lucide-react';
import { GPDermaHeader } from '../components/GPDermaHeader';
import { diagnosisText } from '@/gp-derma/utils/diagnosisText';


interface RecentReport {
  id: string;
  scan_type: string;
  created_at: string;
  ai_result: any;
  patient_id: string;
}

export const GPDermaDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [picker, setPicker] = useState<null | 'anon' | 'named'>(null);
  const [pendingPatientId, setPendingPatientId] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentReport[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('gp_derma_reports')
        .select('id, scan_type, created_at, ai_result, patient_id')
        .eq('gp_user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      setRecent((data as RecentReport[]) ?? []);
      setLoadingRecent(false);
    })();
  }, [user?.id]);

  const handlePatientReady = (patientId: string) => {
    setPicker(null);
    setPendingPatientId(patientId);
  };

  const startScan = (scanType: 'targeted' | 'cancer') => {
    if (!pendingPatientId) return;
    navigate(`/gp-derma/scan/${pendingPatientId}/${scanType}`);
  };

  return (
    <div className="w-full bg-gradient-to-b from-muted/40 to-background pb-20 md:pb-8">
      <GPDermaHeader subtitle="GP Dermatoscope" meta={user?.email ?? undefined} showLogout />


      <main className="p-4 max-w-2xl mx-auto space-y-5">
        {!pendingPatientId && !picker && (
          <>
            {/* Hero — light emerald, matches landing/consumer */}
            <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/60 p-6">
              <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-emerald-400/20 blur-3xl" />
              <div className="absolute -bottom-10 -left-10 w-40 h-40 rounded-full bg-emerald-300/20 blur-3xl" />
              <div className="relative z-10">
                <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-700/80 font-medium">Welcome back</p>
                <h1 className="sr-only">GP Dermatoscope</h1>
                <h2 className="text-2xl font-bold mt-1 text-foreground">Start a new scan</h2>
                <p className="text-sm text-muted-foreground mt-1 max-w-md">
                  Pick a patient and scan type to get an AI-assisted dual-system report.
                </p>
              </div>
            </div>

            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="text-base">Choose patient</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button onClick={() => setPicker('anon')}
                  className="group relative overflow-hidden border border-emerald-100 rounded-xl p-4 text-left hover:border-emerald-600 hover:shadow-md hover:bg-emerald-50/40 transition-all flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <UserX className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Anonymous patient</p>
                    <p className="text-xs text-muted-foreground mt-0.5">One-tap. No personal details.</p>
                  </div>
                </button>
                <button onClick={() => setPicker('named')}
                  className="group relative overflow-hidden border border-emerald-100 rounded-xl p-4 text-left hover:border-emerald-600 hover:shadow-md hover:bg-emerald-50/40 transition-all flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Add patient details</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Name, age, sex, phone.</p>
                  </div>
                </button>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-base">Recent scans</CardTitle>
                {recent.length > 0 && <Badge variant="secondary" className="text-[10px]">{recent.length}</Badge>}
              </CardHeader>
              <CardContent>
                {loadingRecent ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
                ) : recent.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                      <Scan className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">No scans yet. Your first report will appear here.</p>
                  </div>
                ) : (
                  <ul className="divide-y -mx-2">
                    {recent.map((r) => {
                      const isCancer = r.scan_type === 'cancer';
                      return (
                        <li key={r.id}>
                          <button onClick={() => navigate(`/gp-derma/report/${r.id}`)}
                            className="w-full py-3 flex items-center gap-3 hover:bg-emerald-50/60 px-2 rounded-lg transition-colors">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isCancer ? 'bg-destructive/10 text-destructive' : 'bg-emerald-100 text-emerald-700'}`}>
                              {isCancer ? <ShieldAlert className="w-4 h-4" /> : <Scan className="w-4 h-4" />}
                            </div>
                            <div className="flex-1 text-left min-w-0">
                              <p className="text-sm font-medium truncate">{diagnosisText(r.ai_result?.diagnosis) ?? 'Pending'}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(r.created_at).toLocaleString()} · {isCancer ? 'Skin cancer' : 'Targeted'}
                              </p>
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
          </>
        )}

        {picker && (
          <PatientQuickCreate
            mode={picker}
            gpUserId={user?.id ?? ''}
            onCancel={() => setPicker(null)}
            onCreated={handlePatientReady}
            onError={(m) => toast({ title: 'Could not create patient', description: m, variant: 'destructive' })}
          />
        )}

        {pendingPatientId && (
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Choose scan type</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button onClick={() => startScan('targeted')}
                className="group border border-emerald-100 rounded-xl p-5 text-left hover:border-emerald-600 hover:shadow-md hover:bg-emerald-50/40 transition-all">
                <div className="w-11 h-11 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Scan className="w-5 h-5" />
                </div>
                <p className="font-semibold">Targeted skin lesion</p>
                <p className="text-xs text-muted-foreground mt-1">General dermatology Dx + dual-system Rx.</p>
              </button>
              <button onClick={() => startScan('cancer')}
                className="group border border-emerald-100 rounded-xl p-5 text-left hover:border-destructive hover:shadow-md transition-all">
                <div className="w-11 h-11 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <p className="font-semibold">Skin cancer screening</p>
                <p className="text-xs text-muted-foreground mt-1">ABCDE focus + biopsy verdict.</p>
              </button>
              <Button variant="ghost" className="col-span-full" onClick={() => setPendingPatientId(null)}>
                Cancel
              </Button>
            </CardContent>
          </Card>
        )}

        <Badge variant="outline" className="block text-center text-[10px] py-2 mt-6 font-normal text-muted-foreground">
          AI screening aid. Not a substitute for specialist evaluation.
        </Badge>
      </main>
    </div>
  );
};

export default GPDermaDashboard;
