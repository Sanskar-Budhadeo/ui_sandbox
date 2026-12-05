import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Camera, Loader2, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { motion } from 'framer-motion';

interface HistoryPanelProps {
  patientId: string;
  models: any[];
  assessments: any[];
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ patientId, models, assessments }) => {
  const [caseSheets, setCaseSheets] = useState<any[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(true);

  useEffect(() => {
    const loadCaseSheets = async () => {
      const { data } = await supabase
        .from('derma_case_sheets')
        .select('id, case_sheet_number, chief_complaint, primary_diagnosis, status, created_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(10);
      setCaseSheets(data || []);
      setLoadingSheets(false);
    };
    loadCaseSheets();
  }, [patientId]);

  const sessionSummaries = assessments.filter((a: any) => a.assessment_type === 'session_summary');

  return (
    <ScrollArea className="h-[500px]">
      <div className="space-y-6">
        {/* Previous Scans — Timeline */}
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Previous Scans</h4>
          {models.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No scans yet</p>
          ) : (
            <div className="relative pl-6">
              {/* Timeline line */}
              <div className="absolute left-[9px] top-2 bottom-2 w-px bg-border" />
              <div className="space-y-3">
                {models.map((model: any, i: number) => (
                  <motion.div
                    key={model.id}
                    className="relative flex items-start gap-3"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    {/* Timeline dot */}
                    <div className={`absolute -left-6 top-2 w-3 h-3 rounded-full border-2 ${model.is_active ? 'bg-primary border-primary' : 'bg-card border-border'}`} />
                    <div className="flex items-center gap-3 p-2.5 rounded-lg border border-border/50 hover:bg-accent/30 hover:shadow-sm transition-all flex-1">
                      {model.texture_url ? (
                        <img src={model.texture_url} alt="Scan" className="w-12 h-12 rounded-lg object-cover border border-border/50 shrink-0 hover:scale-105 transition-transform" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                          <Camera className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium capitalize">{model.model_type}</p>
                        <p className="text-xs text-muted-foreground">{new Date(model.created_at).toLocaleDateString()}</p>
                      </div>
                      <Badge variant={model.is_active ? 'default' : 'secondary'} className="text-[10px] shrink-0">
                        {model.is_active ? 'Active' : 'Past'}
                      </Badge>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* DermaSheet Links */}
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">DermaSheets</h4>
          {loadingSheets ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : caseSheets.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No case sheets</p>
          ) : (
            <div className="space-y-2">
              {caseSheets.map((cs: any, i: number) => (
                <motion.a
                  key={cs.id}
                  href={`/doctor/case-sheet/${patientId}`}
                  className="block p-3 rounded-lg border border-border/50 hover:bg-accent/30 hover:shadow-sm transition-all"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{cs.case_sheet_number || 'Case Sheet'}</span>
                    </div>
                    <Badge variant="outline" className="text-[10px] capitalize">{cs.status}</Badge>
                  </div>
                  {cs.chief_complaint && (
                    <p className="text-xs text-muted-foreground mt-1.5 line-clamp-1">{cs.chief_complaint}</p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(cs.created_at).toLocaleDateString()}</p>
                </motion.a>
              ))}
            </div>
          )}
        </div>

        {/* Session Summaries */}
        {sessionSummaries.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Session Summaries</h4>
            <div className="space-y-2">
              {sessionSummaries.map((s: any, i: number) => (
                <motion.div
                  key={s.id}
                  className="p-3 rounded-lg border border-border/50"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Session Summary</span>
                    <span className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</span>
                  </div>
                  {s.assessment_data?.pinCount != null && (
                    <div className="flex gap-2 mt-1.5">
                      <Badge variant="secondary" className="text-[10px]">{s.assessment_data.pinCount} pins</Badge>
                      <Badge variant="secondary" className="text-[10px]">{s.assessment_data.assessmentCount} assessments</Badge>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  );
};
