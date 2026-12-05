import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ExportDataButton } from '@/admin/components/ExportDataButton';
import {
  Users, UserCheck, UserX, Clock, AlertTriangle, CheckCircle2, XCircle,
  AlertCircle, TrendingUp, Download, FileJson, BarChart3, Activity, Shield
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

// ─── Cohen's Kappa (reused from ConcordanceDashboard) ───
function computeKappa(cases: any[]): { kappa: number; po: number; pe: number; n: number } {
  const rated = cases.filter(c => c.ai_diagnosis && c.expert_diagnosis && c.concordance_result);
  const n = rated.length;
  if (n === 0) return { kappa: 0, po: 0, pe: 0, n: 0 };
  const labels = new Set<string>();
  rated.forEach(c => { labels.add(norm(c.ai_diagnosis)); labels.add(norm(c.expert_diagnosis)); });
  const labelArr = Array.from(labels);
  const matrix: Record<string, Record<string, number>> = {};
  labelArr.forEach(a => { matrix[a] = {}; labelArr.forEach(b => { matrix[a][b] = 0; }); });
  rated.forEach(c => { const ai = norm(c.ai_diagnosis); const ex = norm(c.expert_diagnosis); if (matrix[ai]?.[ex] !== undefined) matrix[ai][ex]++; });
  let agree = 0; labelArr.forEach(l => { agree += matrix[l][l] || 0; });
  const po = agree / n;
  let pe = 0;
  labelArr.forEach(l => {
    const aiC = labelArr.reduce((s, e) => s + (matrix[l]?.[e] || 0), 0);
    const exC = labelArr.reduce((s, a) => s + (matrix[a]?.[l] || 0), 0);
    pe += (aiC / n) * (exC / n);
  });
  const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);
  return { kappa: Math.round(kappa * 1000) / 1000, po: Math.round(po * 1000) / 1000, pe: Math.round(pe * 1000) / 1000, n };
}
function norm(s: string) { return (s || '').toLowerCase().trim(); }
function kappaLabel(k: number) {
  if (k >= 0.81) return { label: 'Almost Perfect', color: 'text-scoring-excellent' };
  if (k >= 0.61) return { label: 'Substantial', color: 'text-scoring-good' };
  if (k >= 0.41) return { label: 'Moderate', color: 'text-scoring-average' };
  if (k >= 0.21) return { label: 'Fair', color: 'text-scoring-poor' };
  return { label: 'Slight/Poor', color: 'text-scoring-critical' };
}

export default function TrialDashboard() {
  const navigate = useNavigate();

  // ─── Data fetching ───
  const { data: subjects = [] } = useQuery({
    queryKey: ['trial-dashboard-subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clinical_trial_subjects').select('*').order('enrollment_date');
      if (error) throw error;
      return data;
    },
  });

  const { data: cases = [] } = useQuery({
    queryKey: ['trial-dashboard-cases'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_cases')
        .select('*, clinical_trial_subjects(subject_code, site_name, fitzpatrick_type)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ['trial-dashboard-ae'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trial_adverse_events')
        .select('*, clinical_trial_subjects(subject_code)')
        .order('reported_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // ─── Enrollment Funnel ───
  const funnel = useMemo(() => {
    const screening = subjects.filter((s: any) => s.status === 'screening').length;
    const enrolled = subjects.filter((s: any) => s.status === 'enrolled').length;
    const active = subjects.filter((s: any) => s.status === 'active').length;
    const completed = subjects.filter((s: any) => s.status === 'completed').length;
    const withdrawn = subjects.filter((s: any) => s.status === 'withdrawn').length;
    const screenFailed = subjects.filter((s: any) => s.status === 'screen_failed').length;
    return { screening, enrolled, active, completed, withdrawn, screenFailed, total: subjects.length };
  }, [subjects]);

  // By site
  const bySite = useMemo(() => {
    const sites = [...new Set(subjects.map((s: any) => s.site_name))];
    return sites.map(site => {
      const subs = subjects.filter((s: any) => s.site_name === site);
      return {
        site,
        total: subs.length,
        active: subs.filter((s: any) => s.status === 'active').length,
        completed: subs.filter((s: any) => s.status === 'completed').length,
        withdrawn: subs.filter((s: any) => ['withdrawn', 'screen_failed'].includes(s.status)).length,
      };
    });
  }, [subjects]);

  // ─── Concordance Heatmap Data ───
  const completedCases = cases.filter((c: any) => c.ai_completed_at && c.expert_completed_at);
  const overallKappa = useMemo(() => computeKappa(completedCases), [completedCases]);

  // Heatmap: analysis_type × fitzpatrick_type
  const heatmapData = useMemo(() => {
    const types = [...new Set(completedCases.map((c: any) => c.analysis_type))].sort();
    const fitzArr = [...new Set(completedCases.map((c: any) => (c.clinical_trial_subjects as any)?.fitzpatrick_type).filter(Boolean))].sort();
    const grid: { type: string; fitz: string; n: number; kappa: number; agree: number }[] = [];
    types.forEach(t => {
      fitzArr.forEach(f => {
        const subset = completedCases.filter((c: any) => c.analysis_type === t && (c.clinical_trial_subjects as any)?.fitzpatrick_type === f);
        if (subset.length > 0) {
          const k = computeKappa(subset);
          const agr = subset.filter((c: any) => c.concordance_result === 'full_agreement').length;
          grid.push({ type: t, fitz: f, n: subset.length, kappa: k.kappa, agree: agr });
        }
      });
    });
    return { grid, types, fitzArr };
  }, [completedCases]);

  // ─── AE Summary ───
  const aeSummary = useMemo(() => {
    const total = events.length;
    const serious = events.filter((e: any) => e.is_serious).length;
    const pending24h = events.filter((e: any) => e.requires_24h_report && !e.report_submitted_at).length;
    const bySeverity: Record<string, number> = {};
    events.forEach((e: any) => { bySeverity[e.severity] = (bySeverity[e.severity] || 0) + 1; });
    const byCausality: Record<string, number> = {};
    events.forEach((e: any) => { byCausality[e.causality] = (byCausality[e.causality] || 0) + 1; });
    // Timeline: AEs per month
    const byMonth: Record<string, number> = {};
    events.forEach((e: any) => {
      const m = (e.onset_date || '').substring(0, 7);
      if (m) byMonth[m] = (byMonth[m] || 0) + 1;
    });
    return { total, serious, pending24h, bySeverity, byCausality, byMonth };
  }, [events]);

  // ─── Regulatory Export ───
  const exportRegulatoryJSON = () => {
    const payload = {
      export_date: new Date().toISOString(),
      trial_summary: {
        total_subjects: funnel.total,
        enrollment_funnel: funnel,
        sites: bySite,
      },
      concordance: {
        overall_kappa: overallKappa,
        total_cases: cases.length,
        completed_cases: completedCases.length,
        by_analysis_type: heatmapData.types.map(t => {
          const subset = completedCases.filter((c: any) => c.analysis_type === t);
          const k = computeKappa(subset);
          return { type: t, ...k, cases: subset.length };
        }),
      },
      adverse_events: {
        summary: aeSummary,
        events: events.map((e: any) => ({
          subject: (e.clinical_trial_subjects as any)?.subject_code,
          description: e.event_description,
          severity: e.severity,
          causality: e.causality,
          onset_date: e.onset_date,
          outcome: e.outcome,
          is_serious: e.is_serious,
          reported_at: e.reported_at,
        })),
      },
      cases: completedCases.map((c: any) => ({
        subject: (c.clinical_trial_subjects as any)?.subject_code,
        case_number: c.case_number,
        analysis_type: c.analysis_type,
        visit_number: c.visit_number,
        ai_diagnosis: c.ai_diagnosis,
        ai_confidence: c.ai_confidence,
        expert_diagnosis: c.expert_diagnosis,
        expert_confidence: c.expert_confidence,
        concordance_result: c.concordance_result,
        status: c.status,
        fitzpatrick_type: (c.clinical_trial_subjects as any)?.fitzpatrick_type,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `clinical-trial-export-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success('Regulatory JSON exported');
  };

  const exportRegulatoryCSV = () => {
    // Multi-sheet Excel workbook
    const wb = XLSX.utils.book_new();

    // Sheet 1: Subjects
    const subjectRows = subjects.map((s: any) => ({
      Subject: s.subject_code, Site: s.site_name, Status: s.status,
      Age: s.age, Gender: s.gender, Fitzpatrick: s.fitzpatrick_type,
      Consent_Date: s.consent_date, Enrollment_Date: s.enrollment_date,
      Inclusion_Met: s.inclusion_criteria_met ? 'Yes' : 'No',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(subjectRows), 'Subjects');

    // Sheet 2: Cases
    const caseRows = completedCases.map((c: any) => ({
      Subject: (c.clinical_trial_subjects as any)?.subject_code,
      Case: c.case_number, Type: c.analysis_type, Visit: c.visit_number,
      AI_Diagnosis: c.ai_diagnosis, AI_Confidence: c.ai_confidence,
      Expert_Diagnosis: c.expert_diagnosis, Expert_Confidence: c.expert_confidence,
      Concordance: c.concordance_result, Status: c.status,
      Fitzpatrick: (c.clinical_trial_subjects as any)?.fitzpatrick_type,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(caseRows), 'Cases');

    // Sheet 3: Adverse Events
    const aeRows = events.map((e: any) => ({
      Subject: (e.clinical_trial_subjects as any)?.subject_code,
      Description: e.event_description, Severity: e.severity, Causality: e.causality,
      Onset: e.onset_date, Outcome: e.outcome, Serious: e.is_serious ? 'Yes' : 'No',
      Expected: e.is_expected ? 'Yes' : 'No', Reported: e.reported_at,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(aeRows), 'Adverse_Events');

    // Sheet 4: Concordance Summary
    const concRows = heatmapData.types.map(t => {
      const subset = completedCases.filter((c: any) => c.analysis_type === t);
      const k = computeKappa(subset);
      return { Type: t, Cases: subset.length, Kappa: k.kappa, Observed_Agreement: k.po, Expected_Agreement: k.pe };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(concRows), 'Concordance');

    XLSX.writeFile(wb, `clinical-trial-regulatory-${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Regulatory Excel exported (4 sheets)');
  };

  const sevColor = (s: string) => {
    switch (s) {
      case 'mild': return 'bg-scoring-excellent/20 text-scoring-excellent';
      case 'moderate': return 'bg-scoring-average/20 text-scoring-average';
      case 'severe': return 'bg-scoring-poor/20 text-scoring-poor';
      default: return 'bg-scoring-critical/20 text-scoring-critical';
    }
  };

  const kappaI = kappaLabel(overallKappa.kappa);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Clinical Trial Dashboard</h2>
          <p className="text-sm text-muted-foreground">Real-time trial metrics, concordance analysis, and regulatory export</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportRegulatoryJSON}>
            <FileJson className="h-4 w-4 mr-2" />Export JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportRegulatoryCSV}>
            <Download className="h-4 w-4 mr-2" />Export Excel
          </Button>
        </div>
      </div>

      {/* Top-level KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Users className="h-8 w-8 text-muted-foreground" />
            <div><p className="text-2xl font-bold">{funnel.total}</p><p className="text-xs text-muted-foreground">Total Subjects</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Activity className="h-8 w-8 text-primary" />
            <div><p className="text-2xl font-bold">{cases.length}</p><p className="text-xs text-muted-foreground">Total Cases</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <TrendingUp className={`h-8 w-8 ${kappaI.color}`} />
            <div><p className={`text-2xl font-bold ${kappaI.color}`}>{overallKappa.n > 0 ? `κ ${overallKappa.kappa.toFixed(2)}` : '—'}</p><p className="text-xs text-muted-foreground">Cohen's Kappa</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <AlertTriangle className="h-8 w-8 text-scoring-poor" />
            <div><p className="text-2xl font-bold text-scoring-poor">{aeSummary.serious}</p><p className="text-xs text-muted-foreground">Serious AEs</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Shield className="h-8 w-8 text-scoring-excellent" />
            <div><p className="text-2xl font-bold">{completedCases.length > 0 ? `${Math.round((completedCases.filter((c: any) => c.concordance_result === 'full_agreement').length / completedCases.length) * 100)}%` : '—'}</p><p className="text-xs text-muted-foreground">Agreement Rate</p></div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="enrollment" className="space-y-4">
        <TabsList>
          <TabsTrigger value="enrollment">Enrollment Funnel</TabsTrigger>
          <TabsTrigger value="concordance">Concordance Heatmap</TabsTrigger>
          <TabsTrigger value="adverse">Adverse Events</TabsTrigger>
        </TabsList>

        {/* ═══ Enrollment Funnel ═══ */}
        <TabsContent value="enrollment" className="space-y-4">
          {/* Funnel Visualization */}
          <Card>
            <CardHeader><CardTitle>Enrollment Funnel</CardTitle><CardDescription>Subject progression through trial stages</CardDescription></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { label: 'Screening', count: funnel.screening, color: 'bg-muted-foreground' },
                  { label: 'Enrolled', count: funnel.enrolled, color: 'bg-primary' },
                  { label: 'Active', count: funnel.active, color: 'bg-scoring-excellent' },
                  { label: 'Completed', count: funnel.completed, color: 'bg-scoring-good' },
                ].map(stage => {
                  const pct = funnel.total > 0 ? (stage.count / funnel.total) * 100 : 0;
                  return (
                    <div key={stage.label} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{stage.label}</span>
                        <span className="text-muted-foreground">{stage.count} ({pct.toFixed(0)}%)</span>
                      </div>
                      <div className="h-8 bg-muted rounded-md overflow-hidden">
                        <div className={`h-full ${stage.color} rounded-md transition-all flex items-center pl-3`} style={{ width: `${Math.max(pct, 2)}%` }}>
                          {pct > 15 && <span className="text-xs font-medium text-white">{stage.count}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {/* Dropout row */}
                <div className="flex gap-4 pt-2 border-t">
                  <div className="flex items-center gap-2 text-sm">
                    <UserX className="h-4 w-4 text-scoring-poor" />
                    <span>Withdrawn: <strong>{funnel.withdrawn}</strong></span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <XCircle className="h-4 w-4 text-scoring-critical" />
                    <span>Screen Failed: <strong>{funnel.screenFailed}</strong></span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Site Comparison */}
          {bySite.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Site Comparison</CardTitle></CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Site</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">Active</TableHead>
                      <TableHead className="text-center">Completed</TableHead>
                      <TableHead className="text-center">Withdrawn/Failed</TableHead>
                      <TableHead className="text-center">Completion Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bySite.map(s => (
                      <TableRow key={s.site}>
                        <TableCell className="font-medium">{s.site}</TableCell>
                        <TableCell className="text-center">{s.total}</TableCell>
                        <TableCell className="text-center">{s.active}</TableCell>
                        <TableCell className="text-center">{s.completed}</TableCell>
                        <TableCell className="text-center">{s.withdrawn}</TableCell>
                        <TableCell className="text-center font-mono">
                          {s.total > 0 ? `${Math.round((s.completed / s.total) * 100)}%` : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ═══ Concordance Heatmap ═══ */}
        <TabsContent value="concordance" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Kappa Summary */}
            <Card>
              <CardHeader><CardTitle className="text-lg">Overall κ</CardTitle></CardHeader>
              <CardContent className="text-center space-y-2">
                <p className={`text-5xl font-bold ${kappaI.color}`}>{overallKappa.n > 0 ? overallKappa.kappa.toFixed(3) : '—'}</p>
                <p className={`text-sm font-medium ${kappaI.color}`}>{overallKappa.n > 0 ? kappaI.label : 'No data'}</p>
                <div className="text-xs text-muted-foreground space-y-1 pt-2">
                  <p>Pₒ = {overallKappa.po.toFixed(3)} · Pₑ = {overallKappa.pe.toFixed(3)}</p>
                  <p>{overallKappa.n} rated cases</p>
                </div>
              </CardContent>
            </Card>

            {/* Heatmap Grid */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg">Concordance Heatmap</CardTitle>
                <CardDescription>Cohen's κ by Analysis Type × Fitzpatrick Type</CardDescription>
              </CardHeader>
              <CardContent>
                {heatmapData.grid.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No completed cases with Fitzpatrick data yet</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="text-left py-2 px-3 font-medium">Type \ Fitz</th>
                          {heatmapData.fitzArr.map(f => (
                            <th key={f} className="text-center py-2 px-3 font-medium">Type {f}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {heatmapData.types.map(t => (
                          <tr key={t} className="border-t">
                            <td className="py-2 px-3 font-medium capitalize">{t.replace(/_/g, ' ')}</td>
                            {heatmapData.fitzArr.map(f => {
                              const cell = heatmapData.grid.find(g => g.type === t && g.fitz === f);
                              if (!cell) return <td key={f} className="text-center py-2 px-3 text-muted-foreground">—</td>;
                              const ki = kappaLabel(cell.kappa);
                              return (
                                <td key={f} className="text-center py-2 px-3">
                                  <div className={`inline-flex flex-col items-center rounded-md px-2 py-1 ${cell.kappa >= 0.61 ? 'bg-scoring-excellent/10' : cell.kappa >= 0.41 ? 'bg-scoring-average/10' : 'bg-scoring-poor/10'}`}>
                                    <span className={`font-mono font-bold ${ki.color}`}>{cell.kappa.toFixed(2)}</span>
                                    <span className="text-[10px] text-muted-foreground">n={cell.n}</span>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground border-t pt-3">
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-scoring-excellent/20" /> κ ≥ 0.61</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-scoring-average/20" /> κ 0.41–0.60</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-scoring-poor/20" /> κ &lt; 0.41</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick nav to detailed concordance */}
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => navigate('/admin/clinical-trials/concordance')}>
              <BarChart3 className="h-4 w-4 mr-2" />Detailed Concordance View
            </Button>
          </div>
        </TabsContent>

        {/* ═══ Adverse Events ═══ */}
        <TabsContent value="adverse" className="space-y-4">
          {/* AE Alert */}
          {aeSummary.pending24h > 0 && (
            <Card className="border-destructive bg-destructive/5">
              <CardContent className="py-3 flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                <span className="text-sm font-medium">{aeSummary.pending24h} AE(s) require 24-hour reporting.</span>
                <Button variant="destructive" size="sm" className="ml-auto" onClick={() => navigate('/admin/clinical-trials/adverse-events')}>
                  View AE Log
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* By Severity */}
            <Card>
              <CardHeader><CardTitle className="text-lg">AEs by Severity</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {Object.entries(aeSummary.bySeverity).length === 0 ? (
                  <p className="text-muted-foreground text-sm">No adverse events recorded</p>
                ) : (
                  Object.entries(aeSummary.bySeverity)
                    .sort(([, a], [, b]) => b - a)
                    .map(([sev, count]) => (
                      <div key={sev} className="flex items-center justify-between">
                        <span className={`text-sm capitalize px-2 py-0.5 rounded ${sevColor(sev)}`}>{sev.replace('_', ' ')}</span>
                        <span className="font-mono font-bold">{count}</span>
                      </div>
                    ))
                )}
              </CardContent>
            </Card>

            {/* By Causality */}
            <Card>
              <CardHeader><CardTitle className="text-lg">AEs by Causality</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {Object.entries(aeSummary.byCausality).length === 0 ? (
                  <p className="text-muted-foreground text-sm">No adverse events recorded</p>
                ) : (
                  Object.entries(aeSummary.byCausality)
                    .sort(([, a], [, b]) => b - a)
                    .map(([caus, count]) => (
                      <div key={caus} className="flex items-center justify-between">
                        <span className="text-sm capitalize">{caus}</span>
                        <span className="font-mono font-bold">{count}</span>
                      </div>
                    ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* AE Timeline */}
          {Object.keys(aeSummary.byMonth).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">AE Timeline (by month)</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-end gap-2 h-32">
                  {Object.entries(aeSummary.byMonth).sort().map(([month, count]) => {
                    const maxCount = Math.max(...Object.values(aeSummary.byMonth));
                    const heightPct = maxCount > 0 ? (count / maxCount) * 100 : 0;
                    return (
                      <div key={month} className="flex flex-col items-center flex-1 min-w-0">
                        <span className="text-xs font-mono mb-1">{count}</span>
                        <div className="w-full bg-scoring-poor/70 rounded-t" style={{ height: `${heightPct}%`, minHeight: 4 }} />
                        <span className="text-[10px] text-muted-foreground mt-1 truncate w-full text-center">{month}</span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent serious AEs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent Serious Adverse Events</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Causality</TableHead>
                    <TableHead>Onset</TableHead>
                    <TableHead>Outcome</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.filter((e: any) => e.is_serious).length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No serious AEs — good news!</TableCell></TableRow>
                  ) : events.filter((e: any) => e.is_serious).slice(0, 10).map((e: any) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono">{(e.clinical_trial_subjects as any)?.subject_code || '—'}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{e.event_description}</TableCell>
                      <TableCell><Badge variant="destructive">{e.severity?.replace('_', ' ')}</Badge></TableCell>
                      <TableCell className="capitalize">{e.causality}</TableCell>
                      <TableCell>{e.onset_date}</TableCell>
                      <TableCell className="capitalize">{e.outcome?.replace('_', ' ') || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
