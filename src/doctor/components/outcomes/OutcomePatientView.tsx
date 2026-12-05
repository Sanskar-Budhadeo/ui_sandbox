import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { getScoringTextColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { TrendingUp, Activity, BarChart3, Search } from 'lucide-react';
import { motion } from 'framer-motion';

interface OutcomePatientViewProps {
  doctorId: string;
}

export const OutcomePatientView: React.FC<OutcomePatientViewProps> = ({ doctorId }) => {
  const [search, setSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  const { data: patients } = useQuery({
    queryKey: ['outcome-patients', doctorId, search],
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

  const { data: comparisons } = useQuery({
    queryKey: ['outcome-comparisons', selectedPatientId],
    queryFn: async () => {
      if (!selectedPatientId) return [];
      const { data, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('improvement_score, treatment_effectiveness, comparison_summary, key_changes, analysis_type, comparison_confidence, created_at')
        .eq('patient_id', selectedPatientId)
        .eq('doctor_id', doctorId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedPatientId,
  });

  const { data: caseSheets } = useQuery({
    queryKey: ['outcome-casesheets', selectedPatientId],
    queryFn: async () => {
      if (!selectedPatientId) return [];
      const { data, error } = await supabase
        .from('derma_case_sheets')
        .select('scoring_instruments, created_at, case_sheet_number')
        .eq('patient_id', selectedPatientId)
        .eq('doctor_id', doctorId)
        .not('scoring_instruments', 'is', null)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedPatientId,
  });

  const trendData = (comparisons || []).map((c: any, i: number) => ({
    name: new Date(c.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    improvement: c.improvement_score ?? 0,
    confidence: c.comparison_confidence ?? 0,
  }));

  const scoringData = (caseSheets || []).map((cs: any) => {
    const si = cs.scoring_instruments as any;
    return {
      name: new Date(cs.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      SCORAD: si?.scorad?.total_score ?? null,
      PASI: si?.pasi?.total_score ?? null,
      DLQI: si?.dlqi?.total_score ?? null,
      MASI: si?.masi?.total_score ?? null,
    };
  }).filter((d: any) => d.SCORAD !== null || d.PASI !== null || d.DLQI !== null || d.MASI !== null);

  const latestComparison = comparisons?.length ? comparisons[comparisons.length - 1] : null;
  const latestScore = latestComparison?.improvement_score ?? 0;

  const selectedPatient = patients?.find((p: any) => p.patient_id === selectedPatientId);

  return (
    <div className="space-y-6">
      {/* Patient Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search patients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          {patients && patients.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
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

      {selectedPatientId && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardContent className="pt-6 text-center">
                  <TrendingUp className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Latest Improvement</p>
                  <p className={`text-3xl font-bold ${getScoringTextColor(latestScore)}`}>
                    {latestScore}%
                  </p>
                  <p className="text-xs text-muted-foreground">{getScoringLabel(latestScore)}</p>
                </CardContent>
              </Card>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card>
                <CardContent className="pt-6 text-center">
                  <Activity className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Treatment Effectiveness</p>
                  <p className="text-lg font-semibold text-foreground">
                    {latestComparison?.treatment_effectiveness
                      ? (typeof latestComparison.treatment_effectiveness === 'object'
                          ? (latestComparison.treatment_effectiveness as any)?.rating || 'N/A'
                          : String(latestComparison.treatment_effectiveness))
                      : 'N/A'}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card>
                <CardContent className="pt-6 text-center">
                  <BarChart3 className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Total Comparisons</p>
                  <p className="text-3xl font-bold text-foreground">{comparisons?.length ?? 0}</p>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* Improvement Trend Chart */}
          {trendData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Improvement Score Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="improvement" stroke="hsl(var(--primary))" strokeWidth={2} name="Improvement %" />
                      <Line type="monotone" dataKey="confidence" stroke="hsl(142 76% 36%)" strokeWidth={1.5} strokeDasharray="5 5" name="Confidence" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Scoring Instruments Trend */}
          {scoringData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Clinical Scoring Instruments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={scoringData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                      <YAxis tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="SCORAD" fill="hsl(262 83% 58%)" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="PASI" fill="hsl(217 91% 60%)" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="DLQI" fill="hsl(142 76% 36%)" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="MASI" fill="hsl(45 93% 47%)" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {trendData.length === 0 && scoringData.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No outcome data available for this patient yet.
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};
