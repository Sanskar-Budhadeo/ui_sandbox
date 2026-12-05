import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ExternalLink, Loader2, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { ScanReportActions } from '@/components/reports/ScanReportActions';

type Category = 'facial' | 'hair' | 'targeted';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysisId: string | null;
  category: Category | null;
  patientId?: string;
  patientName?: string;
}

const tableFor = (c: Category) =>
  c === 'facial'
    ? 'comprehensive_facial_analysis'
    : c === 'hair'
    ? 'comprehensive_hair_analysis'
    : 'targeted_skin_analysis';

export const AnalysisReportDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  analysisId,
  category,
  patientId,
  patientName,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [row, setRow] = useState<any>(null);

  useEffect(() => {
    if (!open || !analysisId || !category) return;
    let cancelled = false;
    setLoading(true);
    setRow(null);
    (async () => {
      const { data } = await supabase
        .from(tableFor(category) as any)
        .select('*')
        .eq('id', analysisId)
        .maybeSingle();
      if (!cancelled) {
        setRow(data || null);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, analysisId, category]);

  const openFullPage = () => {
    if (!analysisId || !category) return;
    const qs = patientId ? `?patientId=${patientId}` : '';
    if (category === 'targeted') {
      navigate(`/doctor/report/skin/${analysisId}${patientId ? `?patientId=${patientId}` : ''}`);
    } else if (category === 'facial') {
      navigate(`/doctor/report/facial/${analysisId}${qs}`);
    } else if (category === 'hair') {
      navigate(`/doctor/report/hair/${analysisId}${qs}`);
    }
  };

  const reportBodyRef = useRef<HTMLDivElement>(null);
  const reportTypeForActions: 'facial' | 'hair' | 'targeted' = category || 'facial';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[95vw] max-h-[92vh] overflow-hidden p-0">
        <DialogHeader className="px-6 pt-5 pb-3 border-b flex flex-row items-center justify-between gap-2 space-y-0">
          <DialogTitle className="text-base font-semibold">Scan Report</DialogTitle>
          <div className="flex items-center gap-1">
            <ScanReportActions
              analysisData={row}
              reportType={reportTypeForActions}
              patientName={patientName || ''}
              doctorContainerRef={reportBodyRef}
              disabled={!row}
            />
            <Button variant="ghost" size="sm" onClick={openFullPage} disabled={!row}>
              <ExternalLink className="h-4 w-4 mr-1" />
              Open in full page
            </Button>
          </div>
        </DialogHeader>

        <div ref={reportBodyRef} className="overflow-y-auto max-h-[calc(92vh-64px)] p-4">
          {loading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Loading scan report…
            </div>
          )}

          {!loading && !row && (
            <div className="text-center py-16">
              <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <h3 className="font-semibold mb-1">No analysis available</h3>
              <p className="text-sm text-muted-foreground">
                The AI analysis for this session could not be loaded.
              </p>
            </div>
          )}

          {!loading && row && category === 'facial' && (
            <UnifiedDoctorFacialReport
              analysis={row}
              patientName={patientName || ''}
              mode="embedded"
              showClinicalActions={false}
            />
          )}
          {!loading && row && category === 'hair' && (
            <UnifiedDoctorHairReport
              analysis={row}
              patientName={patientName || ''}
              mode="embedded"
              showClinicalActions={false}
            />
          )}
          {!loading && row && category === 'targeted' && (
            <TargetedSkinHtmlReport
              htmlReport={row.html_report || '<p>No report data available</p>'}
              patientName={patientName || ''}
              analysisData={row}
              patientId={patientId}
              sessionId={row.session_id || undefined}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AnalysisReportDialog;
