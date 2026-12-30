import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { getScoringTextColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { TrendingUp, Activity, BarChart3, Search, ChevronRight } from 'lucide-react';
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Panel: Patient Search & Selection */}
      <Card className="lg:col-span-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950">Select Patient</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Search or pick an active patient</p>
          </div>
          {patients && (
            <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-700 border-neutral-200 text-xs tabular-nums">
              {patients.length}
            </Badge>
          )}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
          <Input
            placeholder="Search patients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 rounded-lg border-neutral-200 bg-[#FAF8F4]/60 focus:bg-white focus-visible:ring-neutral-950 text-sm"
          />
        </div>
        {patients && patients.length > 0 ? (
          <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 overflow-hidden">
            {patients.map((p: any) => {
              const isSelected = selectedPatientId === p.patient_id;
              const name = p.profiles?.full_name || 'Patient';
              const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
              return (
                <button
                  key={p.patient_id}
                  type="button"
                  onClick={() => setSelectedPatientId(p.patient_id)}
                  className={`w-full px-3 py-2.5 text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-neutral-950 text-white'
                      : 'bg-white text-neutral-800 hover:bg-[#FAF8F4]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        isSelected
                          ? 'bg-emerald-500 text-neutral-950'
                          : 'bg-[#FAF8F4] text-neutral-700 border border-neutral-200'
                      }`}
                    >
                      {initials}
                    </span>
                    <span className="truncate">{name}</span>
                  </div>
                  <ChevronRight className={`h-4 w-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-neutral-400'}`} />
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-neutral-500 py-2">No matching patients found.</p>
        )}
      </Card>

      {/* Right Panel: Selected Patient Outcomes */}
      <div className="lg:col-span-8 space-y-4">
        {selectedPatient && (
          <div className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/70 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Selected Patient</div>
              <div className="text-base font-semibold text-neutral-950 truncate">{selectedPatient.profiles?.full_name}</div>
            </div>
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs shrink-0">
              Active
            </Badge>
          </div>
        )}
        {!selectedPatientId && (
          <Card className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-8 sm:p-10 min-h-[360px] flex flex-col items-center justify-center text-center shadow-none">
            <div className="max-w-lg mx-auto space-y-5">
              <div className="h-12 w-12 rounded-xl bg-white border border-neutral-200 mx-auto flex items-center justify-center shadow-xs">
                <TrendingUp className="h-6 w-6 text-neutral-800" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-neutral-950">Select a patient to view outcomes</h3>
                <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed">
                  Choose a patient from the directory on the left to inspect their AI improvement trends and clinical scoring instruments.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left pt-2">
                <div className="rounded-lg border border-neutral-200 bg-white p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950">
                    <Activity className="h-3.5 w-3.5 text-emerald-700" />
                    AI Improvement Trends
                  </div>
                  <p className="text-[11px] text-neutral-500 leading-snug">
                    View longitudinal improvement and confidence scores from completed comparisons.
                  </p>
                </div>
                <div className="rounded-lg border border-neutral-200 bg-white p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950">
                    <BarChart3 className="h-3.5 w-3.5 text-emerald-700" />
                    Clinical Scoring
                  </div>
                  <p className="text-[11px] text-neutral-500 leading-snug">
                    Track SCORAD, PASI, DLQI, and MASI assessments recorded in case sheets.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        )}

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
            <Card className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 shadow-none">
              <CardContent className="py-10 text-center text-xs sm:text-sm text-neutral-500">
                No outcome data available for this patient yet.
              </CardContent>
            </Card>
          )}
        </>
      )}
      </div>
    </div>
  );
};
