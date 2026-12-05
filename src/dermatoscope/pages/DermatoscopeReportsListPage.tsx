import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, ChevronRight, Loader2, Eye, Scissors, Stethoscope } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';
import { formatDistanceToNow, format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X } from 'lucide-react';
import { ReportSchemaBadge } from '@/components/reports/reportSchemaBadge';

interface ReportRow {
  id: string;
  type: 'facial' | 'hair' | 'skin';
  created_at: string;
  patient_id: string | null;
  session_id?: string | null;
  scan_id?: string | null;
  appointment_id?: string | null;
  analysis_data?: any;
  patient_name?: string;
  label?: string;
}

const typeMeta = {
  facial: { label: 'Facial', icon: Eye, color: 'text-category-skin bg-category-skin-light' },
  hair: { label: 'Hair', icon: Scissors, color: 'text-category-hair bg-category-hair-light' },
  skin: { label: 'Skin', icon: Stethoscope, color: 'text-category-medicine bg-category-medicine-light' },
};

export const DermatoscopeReportsListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [scanDate, setScanDate] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        const [skin, facial, hair, hairOld] = await Promise.all([
          supabase
            .from('targeted_skin_analysis')
            .select('id, created_at, patient_id, session_id, scan_id, region, primary_diagnosis, analysis_data')
            .order('created_at', { ascending: false })
            .limit(60),
          supabase
            .from('comprehensive_facial_analysis')
            .select('id, created_at, patient_id, session_id, overall_analysis, primary_diagnosis, unified_analysis_data')
            .order('created_at', { ascending: false })
            .limit(60),
          supabase
            .from('comprehensive_hair_analysis')
            .select('id, created_at, patient_id, session_id, overall_analysis')
            .order('created_at', { ascending: false })
            .limit(60),
          (supabase as any)
            .from('hair_analysis')
            .select('id, created_at, user_id, scan_id, health_status, overall_health_score')
            .order('created_at', { ascending: false })
            .limit(60),
        ]);

        const txt = (...vals: any[]): string | undefined => {
          for (const v of vals) {
            if (v == null) continue;
            if (typeof v === 'string' && v.trim()) return v;
            if (typeof v === 'number') return String(v);
            if (typeof v === 'object') {
              const n = v.name || v.condition || v.label || v.diagnosis || v.title;
              if (typeof n === 'string' && n.trim()) return n;
            }
          }
          return undefined;
        };
        const rows: ReportRow[] = [
          ...(skin.data || []).map((r: any) => ({
            ...r,
            type: 'skin' as const,
            label: txt(r.primary_diagnosis, r.analysis_data?.classification?.primary_prediction, r.region) || 'Targeted skin report',
          })),
          ...(facial.data || []).map((r: any) => ({
            ...r,
            type: 'facial' as const,
            analysis_data: r.unified_analysis_data || r.overall_analysis,
            label: txt(r.primary_diagnosis, r.overall_analysis?.primary_concern) || 'Facial analysis report',
          })),
          ...(hair.data || []).map((r: any) => ({
            ...r,
            type: 'hair' as const,
            analysis_data: r.overall_analysis,
            label: txt(r.overall_analysis?.primary_concern, r.overall_analysis?.diagnosis) || 'Hair analysis report',
          })),
          ...(hairOld.data || []).map((r: any) => ({
            ...r,
            patient_id: r.user_id,
            type: 'hair' as const,
            label: r.health_status || 'Hair analysis report',
          })),
        ].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        const sessionIds = Array.from(
          new Set(rows.map((r) => r.session_id).filter(Boolean))
        ) as string[];
        if (sessionIds.length) {
          const { data: sessions } = await supabase
            .from('patient_scan_sessions')
            .select('id, appointment_id')
            .in('id', sessionIds);
          const sessionMap = new Map((sessions || []).map((s: any) => [s.id, s]));
          rows.forEach((r) => {
            const session = r.session_id ? sessionMap.get(r.session_id) : null;
            if (session?.appointment_id) r.appointment_id = session.appointment_id;
          });
        }

        const patientIds = Array.from(
          new Set(rows.map((r) => r.patient_id).filter(Boolean))
        ) as string[];
        if (patientIds.length) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', patientIds);
          const nameMap = new Map((profiles || []).map((p: any) => [p.id, p.full_name]));
          rows.forEach((r) => {
            if (r.patient_id) r.patient_name = nameMap.get(r.patient_id) || undefined;
          });
        }

        setReports(rows.slice(0, 80));
      } catch (e) {
        console.error('Load reports error:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.id]);

  const today = format(new Date(), 'yyyy-MM-dd');
  const q = query.trim().toLowerCase();
  const filtered = reports.filter((r) => {
    if (q && !`${r.patient_name || ''} ${r.label || ''}`.toLowerCase().includes(q)) return false;
    // Quick reference: phone shows today's scans only; older reports are on desktop.
    if (format(new Date(r.created_at), 'yyyy-MM-dd') !== today) return false;
    return true;
  });

  return (
    <DermatoscopeLayout title="Reports">
      <div className="p-3 space-y-2 max-w-lg mx-auto w-full">
        <div className="flex gap-2 pb-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search patient name" className="h-10 pl-8" aria-label="Search by patient name" />
          </div>
          {query && (
            <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" onClick={() => { setQuery(''); setScanDate(''); }} aria-label="Clear search">
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground px-1">Today's scans · older reports are on the desktop portal</p>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{q ? 'No reports today match your search.' : 'No scans yet today.'}</p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((r) => {
            const meta = typeMeta[r.type];
            const Icon = meta.icon;
            return (
              <button
                key={`${r.type}-${r.id}`}
                onClick={() => {
                  const params = new URLSearchParams();
                  if (r.patient_id) params.set('patientId', r.patient_id);
                  if (r.session_id) params.set('sessionId', r.session_id);
                  if (r.appointment_id) params.set('appointmentId', r.appointment_id);
                  navigate(`/dermatoscope/report/${r.type}/${r.id}${params.toString() ? `?${params.toString()}` : ''}`);
                }}
                className="w-full text-left"
              >
                <Card className="hover:border-primary/40 transition-colors">
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${meta.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{r.patient_name || 'Patient'}</p>
                      <p className="text-xs text-foreground line-clamp-2">{r.label}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <Badge variant="outline" className="text-[10px]">{meta.label}</Badge>
                        {r.type === 'skin' && <ReportSchemaBadge data={r.analysis_data} />}
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(r.created_at), 'dd MMM yyyy')} · {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  </CardContent>
                </Card>
              </button>
            );
          })
        )}
      </div>
    </DermatoscopeLayout>
  );
};

export default DermatoscopeReportsListPage;
