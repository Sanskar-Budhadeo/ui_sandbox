import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getScoringTextColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { Printer, Search, CheckCircle, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

interface PatientProgressReportProps {
  doctorId: string;
  clinicName?: string;
}

export const PatientProgressReport: React.FC<PatientProgressReportProps> = ({ doctorId, clinicName }) => {
  const [search, setSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  const { data: patients } = useQuery({
    queryKey: ['report-patients', doctorId, search],
    queryFn: async () => {
      let query = supabase
        .from('clinic_patient_relationships')
        .select('patient_id, profiles!clinic_patient_relationships_patient_id_fkey(id, full_name)')
        .eq('clinic_id', await doctorClinicId(doctorId))
        .eq('relationship_status', 'active')
        .limit(20);
      if (search.trim()) {
        query = query.ilike('profiles.full_name', `%${search}%`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).filter((d: any) => d.profiles?.full_name);
    },
  });

  const { data: latestComparison } = useQuery({
    queryKey: ['report-comparison', selectedPatientId],
    queryFn: async () => {
      if (!selectedPatientId) return null;
      const { data, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('*')
        .eq('patient_id', selectedPatientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!selectedPatientId,
  });

  const { data: patientProfile } = useQuery({
    queryKey: ['report-profile', selectedPatientId],
    queryFn: async () => {
      if (!selectedPatientId) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', selectedPatientId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!selectedPatientId,
  });

  const handlePrint = () => window.print();

  const score = latestComparison?.improvement_score ?? 0;
  const keyChanges = (latestComparison?.key_changes as string[]) || [];
  const recommendations = (latestComparison?.recommendations as string[]) || [];
  const nextSteps = (latestComparison?.next_steps as string[]) || [];

  return (
    <div className="space-y-6">
      {/* Patient Selector (hidden in print) */}
      <div className="print:hidden">
        <Card>
          <CardContent className="pt-6">
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search patient for report..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            {patients && patients.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {patients.map((p: any) => (
                  <Badge
                    key={p.patient_id}
                    variant={selectedPatientId === p.patient_id ? 'default' : 'outline'}
                    className="cursor-pointer"
                    onClick={() => setSelectedPatientId(p.patient_id)}
                  >
                    {p.profiles?.full_name}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Report Card */}
      {selectedPatientId && latestComparison && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="print:shadow-none print:border-none" id="progress-report">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-xl">Patient Progress Report</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {clinicName || 'Medikno Clinic'} • Generated {new Date().toLocaleDateString('en-IN')}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handlePrint} className="print:hidden">
                <Printer className="h-4 w-4 mr-2" /> Print
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Patient Info */}
              <div className="grid grid-cols-2 gap-4 bg-muted/30 rounded-lg p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Patient</p>
                  <p className="font-semibold text-foreground">{patientProfile?.full_name || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Analysis Type</p>
                  <p className="font-medium text-foreground capitalize">{latestComparison.analysis_type?.replace(/_/g, ' ')}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Report Date</p>
                  <p className="font-medium text-foreground">{new Date(latestComparison.created_at).toLocaleDateString('en-IN')}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Confidence</p>
                  <p className="font-medium text-foreground">{latestComparison.comparison_confidence ?? 'N/A'}%</p>
                </div>
              </div>

              <Separator />

              {/* Improvement Score */}
              <div className="text-center py-4">
                <p className="text-sm text-muted-foreground mb-1">Overall Improvement</p>
                <p className={`text-5xl font-bold ${getScoringTextColor(score)}`}>{score}%</p>
                <Badge variant="outline" className="mt-2">{getScoringLabel(score)}</Badge>
              </div>

              <Separator />

              {/* Summary */}
              {latestComparison.comparison_summary && (
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Summary</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">{latestComparison.comparison_summary}</p>
                </div>
              )}

              {/* Key Changes */}
              {keyChanges.length > 0 && (
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Key Changes</h4>
                  <ul className="space-y-1.5">
                    {keyChanges.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4 text-scoring-good mt-0.5 shrink-0" />
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recommendations */}
              {recommendations.length > 0 && (
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Recommendations</h4>
                  <ul className="space-y-1.5">
                    {recommendations.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <AlertTriangle className="h-4 w-4 text-scoring-average mt-0.5 shrink-0" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Next Steps */}
              {nextSteps.length > 0 && (
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Next Steps</h4>
                  <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                    {nextSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {selectedPatientId && !latestComparison && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No comparison data found for this patient. Run an AI comparison first.
          </CardContent>
        </Card>
      )}
    </div>
  );
};
