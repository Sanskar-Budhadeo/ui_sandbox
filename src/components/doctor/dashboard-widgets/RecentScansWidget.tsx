import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Camera, ExternalLink } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { EmptyStateMessage } from '@/components/doctor/dashboard-widgets';

interface RecentScansWidgetProps {
  doctorId?: string;
  clinicId?: string;
  branchId?: string;
}

interface ScanRow {
  id: string;
  session_type: string;
  session_category: string;
  session_status: string | null;
  session_date: string | null;
  created_at: string | null;
  patient_id: string;
  patient_name?: string;
}

export const RecentScansWidget: React.FC<RecentScansWidgetProps> = ({ doctorId, clinicId, branchId }) => {
  const navigate = useNavigate();

  const { data: scans = [], isLoading } = useQuery({
    queryKey: ['recent-scans', doctorId, clinicId, branchId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      let q = supabase
        .from('patient_scan_sessions')
        .select('id, session_type, session_category, session_status, session_date, created_at, patient_id, doctor_id, clinic_id, branch_id')
        .order('created_at', { ascending: false })
        .limit(8);

      if (doctorId) q = q.eq('doctor_id', doctorId);
      if (clinicId) q = q.eq('clinic_id', clinicId);
      if (branchId && branchId !== 'all') q = q.eq('branch_id', branchId);

      const { data, error } = await q;
      if (error) throw error;

      const patientIds = [...new Set((data || []).map(d => d.patient_id))];
      const nameMap: Record<string, string> = {};
      if (patientIds.length) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', patientIds);
        (profs || []).forEach(p => { nameMap[p.id] = p.full_name || 'Patient'; });
      }

      return (data || []).map(s => ({
        ...s,
        patient_name: nameMap[s.patient_id] || 'Patient',
      })) as ScanRow[];
    },
    refetchInterval: 60_000,
  });

  const openScan = (s: ScanRow) => {
    navigate(`/doctor/patient/${s.patient_id}?tab=scans&session=${s.id}`);
  };

  const openInNewTab = (s: ScanRow, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/doctor/patient/${s.patient_id}?tab=scans&session=${s.id}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Card className="h-full border-border/40">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Camera className="h-4 w-4 text-primary" />
          Recent Scans
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-14 bg-muted rounded-lg animate-pulse" />
            ))}
          </div>
        ) : scans.length === 0 ? (
          <EmptyStateMessage
            title="No recent scans"
            description="Scans performed at the kiosk or in-clinic will appear here"
            icon={Camera}
          />
        ) : (
          <ScrollArea className="h-[280px]">
            <div className="px-3 pb-3 space-y-1.5">
              {scans.map(s => (
                <div
                  key={s.id}
                  onClick={() => openScan(s)}
                  className="p-2.5 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/30 cursor-pointer transition-all flex items-center gap-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Camera className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{s.patient_name}</p>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 capitalize shrink-0">
                        {s.session_category || s.session_type}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {s.created_at ? formatDistanceToNow(new Date(s.created_at), { addSuffix: true }) : '—'}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 shrink-0"
                    onClick={(e) => openInNewTab(s, e)}
                    title="Open in new tab"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};

export default RecentScansWidget;
