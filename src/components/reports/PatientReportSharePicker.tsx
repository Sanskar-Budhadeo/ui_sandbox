import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ManualReportShareModal } from './ManualReportShareModal';
import { Send, Loader2 } from 'lucide-react';

interface Props { clinicId: string; patientId: string; patientName: string; branchId?: string | null; patientPhone?: string | null }
export function PatientReportSharePicker(props: Props) {
  const [open, setOpen] = useState(false);
  const reports = useQuery({ queryKey: ['patient-shareable-reports', props.clinicId, props.patientId], enabled: open, queryFn: async () => {
    const { data: sessions, error } = await supabase.from('patient_scan_sessions').select('id').eq('clinic_id', props.clinicId).eq('patient_id', props.patientId).order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    const ids = (sessions || []).map(s => s.id);
    if (!ids.length) return [];
    const [facial, hair, skin] = await Promise.all([
      supabase.from('comprehensive_facial_analysis').select('id,created_at').eq('patient_id', props.patientId).in('session_id', ids).is('deleted_at', null).not('overall_analysis', 'is', null).order('created_at', { ascending: false }).limit(10),
      supabase.from('comprehensive_hair_analysis').select('id,created_at').eq('patient_id', props.patientId).in('session_id', ids).is('deleted_at', null).not('overall_analysis', 'is', null).order('created_at', { ascending: false }).limit(10),
      supabase.from('targeted_skin_analysis').select('id,created_at').eq('patient_id', props.patientId).in('session_id', ids).not('analysis_data', 'is', null).order('created_at', { ascending: false }).limit(10),
    ]);
    for (const result of [facial, hair, skin]) if (result.error) throw result.error;
    return [
      ...(facial.data || []).map(r => ({ ...r, type: 'facial' as const, label: 'Facial report' })),
      ...(hair.data || []).map(r => ({ ...r, type: 'hair' as const, label: 'Hair report' })),
      ...(skin.data || []).map(r => ({ ...r, type: 'skin' as const, label: 'Skin report' })),
    ].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }});
  return <>
    <Button variant="outline" className="h-10 gap-2 w-full" onClick={() => setOpen(true)}><Send className="h-4 w-4" />Send Patient Report</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-md"><DialogHeader><DialogTitle>Patient Reports · {props.patientName}</DialogTitle></DialogHeader>
      <div className="max-h-96 overflow-y-auto space-y-3">
        {reports.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : reports.error ? <div role="alert"><p>Could not load reports.</p><Button variant="outline" onClick={() => reports.refetch()}>Retry</Button></div> : !reports.data?.length ? <p className="text-sm text-muted-foreground">No recent scan reports available.</p> : reports.data.map(report => <div key={`${report.type}-${report.id}`} className="flex items-center justify-between gap-3 border-b border-border pb-3"><div className="min-w-0"><p className="text-sm font-medium">{report.label}</p><p className="text-xs text-muted-foreground">{report.created_at ? new Date(report.created_at).toLocaleDateString('en-IN') : ''}</p></div><ManualReportShareModal {...props} analysisId={report.id} analysisType={report.type} triggerLabel="Review & Send" /></div>)}
      </div>
    </DialogContent></Dialog>
  </>;
}