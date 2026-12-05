import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, BarChart3, CheckCircle2, XCircle, AlertCircle, TrendingUp } from 'lucide-react';
import { ExportDataButton } from '@/admin/components/ExportDataButton';

// ─── Cohen's Kappa ───
// For nominal data: κ = (po - pe) / (1 - pe)
// po = observed agreement, pe = expected agreement by chance
function computeKappa(cases: any[]): { kappa: number; po: number; pe: number; n: number } {
  const rated = cases.filter(c => c.ai_diagnosis && c.expert_diagnosis && c.concordance_result);
  const n = rated.length;
  if (n === 0) return { kappa: 0, po: 0, pe: 0, n: 0 };

  // Collect all unique labels
  const labels = new Set<string>();
  rated.forEach(c => {
    labels.add(normalise(c.ai_diagnosis));
    labels.add(normalise(c.expert_diagnosis));
  });
  const labelArr = Array.from(labels);
  const k = labelArr.length;
  if (k === 0) return { kappa: 0, po: 0, pe: 0, n };

  // Build confusion matrix
  const matrix: Record<string, Record<string, number>> = {};
  labelArr.forEach(a => { matrix[a] = {}; labelArr.forEach(b => { matrix[a][b] = 0; }); });
  rated.forEach(c => {
    const ai = normalise(c.ai_diagnosis);
    const ex = normalise(c.expert_diagnosis);
    if (matrix[ai]?.[ex] !== undefined) matrix[ai][ex]++;
  });

  // po: proportion of agreement
  let agree = 0;
  labelArr.forEach(l => { agree += matrix[l][l] || 0; });
  const po = agree / n;

  // pe: expected agreement by chance
  let pe = 0;
  labelArr.forEach(l => {
    const aiCount = labelArr.reduce((s, e) => s + (matrix[l]?.[e] || 0), 0);
    const exCount = labelArr.reduce((s, a) => s + (matrix[a]?.[l] || 0), 0);
    pe += (aiCount / n) * (exCount / n);
  });

  const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);
  return { kappa: Math.round(kappa * 1000) / 1000, po: Math.round(po * 1000) / 1000, pe: Math.round(pe * 1000) / 1000, n };
}

function normalise(s: string): string {
  return (s || '').toLowerCase().trim();
}

function kappaInterpretation(k: number): { label: string; color: string } {
  if (k >= 0.81) return { label: 'Almost Perfect', color: 'text-scoring-excellent' };
  if (k >= 0.61) return { label: 'Substantial', color: 'text-scoring-good' };
  if (k >= 0.41) return { label: 'Moderate', color: 'text-scoring-average' };
  if (k >= 0.21) return { label: 'Fair', color: 'text-scoring-poor' };
  return { label: 'Slight/Poor', color: 'text-scoring-critical' };
}

export default function ConcordanceDashboard() {
  const navigate = useNavigate();

  const { data: allCases = [], isLoading } = useQuery({
    queryKey: ['all-trial-cases'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_cases')
        .select('*, clinical_trial_subjects(subject_code, fitzpatrick_type, site_name)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const completedCases = allCases.filter((c: any) => c.ai_completed_at && c.expert_completed_at);

  // Overall kappa
  const overallKappa = useMemo(() => computeKappa(completedCases), [completedCases]);
  const kappaInterp = kappaInterpretation(overallKappa.kappa);

  // By analysis type
  const byType = useMemo(() => {
    const types = [...new Set(completedCases.map((c: any) => c.analysis_type))];
    return types.map(t => {
      const subset = completedCases.filter((c: any) => c.analysis_type === t);
      const k = computeKappa(subset);
      const agreements = subset.filter((c: any) => c.concordance_result === 'full_agreement').length;
      const partial = subset.filter((c: any) => c.concordance_result === 'partial_agreement').length;
      const disagreements = subset.filter((c: any) => c.concordance_result === 'disagreement').length;
      return { type: t, ...k, agreements, partial, disagreements, total: subset.length };
    });
  }, [completedCases]);

  // By Fitzpatrick type
  const byFitzpatrick = useMemo(() => {
    const types = [...new Set(completedCases.map((c: any) => (c.clinical_trial_subjects as any)?.fitzpatrick_type).filter(Boolean))];
    return types.sort().map(ft => {
      const subset = completedCases.filter((c: any) => (c.clinical_trial_subjects as any)?.fitzpatrick_type === ft);
      const k = computeKappa(subset);
      return { fitzpatrick: ft, ...k };
    });
  }, [completedCases]);

  // Summary stats
  const totalCases = allCases.length;
  const pendingAI = allCases.filter((c: any) => !c.ai_completed_at).length;
  const pendingExpert = allCases.filter((c: any) => c.ai_completed_at && !c.expert_completed_at).length;
  const needsAdj = allCases.filter((c: any) => c.status === 'both_complete' && !c.adjudicated_at).length;
  const locked = allCases.filter((c: any) => c.status === 'locked').length;

  const agreementPct = completedCases.length > 0
    ? Math.round((completedCases.filter((c: any) => c.concordance_result === 'full_agreement').length / completedCases.length) * 100)
    : 0;

  const exportColumns = [
    { key: 'case_number' as const, label: 'Case' },
    { key: 'analysis_type' as const, label: 'Type' },
    { key: 'ai_diagnosis' as const, label: 'AI Diagnosis' },
    { key: 'expert_diagnosis' as const, label: 'Expert Diagnosis' },
    { key: 'concordance_result' as const, label: 'Concordance' },
    { key: 'status' as const, label: 'Status' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/admin/clinical-trials/subjects')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold">Concordance Dashboard</h2>
          <p className="text-sm text-muted-foreground">AI vs. Expert agreement metrics with Cohen's Kappa</p>
        </div>
        <ExportDataButton data={completedCases} filename="concordance-data" columns={exportColumns} />
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{totalCases}</p><p className="text-xs text-muted-foreground">Total Cases</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{completedCases.length}</p><p className="text-xs text-muted-foreground">Both Assessed</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-scoring-average">{pendingAI}</p><p className="text-xs text-muted-foreground">Awaiting AI</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-scoring-average">{pendingExpert}</p><p className="text-xs text-muted-foreground">Awaiting Expert</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-scoring-poor">{needsAdj}</p><p className="text-xs text-muted-foreground">Needs Adjudication</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-scoring-excellent">{locked}</p><p className="text-xs text-muted-foreground">Locked</p></CardContent></Card>
      </div>

      {/* Cohen's Kappa Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5" />Cohen's Kappa (κ)</CardTitle>
            <CardDescription>Overall inter-rater reliability</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center">
              <p className={`text-5xl font-bold ${kappaInterp.color}`}>{overallKappa.n > 0 ? overallKappa.kappa.toFixed(3) : '—'}</p>
              <p className={`text-sm font-medium mt-1 ${kappaInterp.color}`}>{overallKappa.n > 0 ? kappaInterp.label : 'No data'}</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Observed Agreement (Pₒ)</span><span className="font-mono">{overallKappa.po.toFixed(3)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Expected Agreement (Pₑ)</span><span className="font-mono">{overallKappa.pe.toFixed(3)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Cases Rated</span><span className="font-mono">{overallKappa.n}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Agreement Rate</span><span className="font-mono">{agreementPct}%</span></div>
            </div>
            <div className="text-xs text-muted-foreground space-y-1 border-t pt-3">
              <p className="font-medium">Interpretation Scale:</p>
              <p><span className="text-scoring-excellent">≥0.81</span> Almost Perfect</p>
              <p><span className="text-scoring-good">0.61–0.80</span> Substantial</p>
              <p><span className="text-scoring-average">0.41–0.60</span> Moderate</p>
              <p><span className="text-scoring-poor">0.21–0.40</span> Fair</p>
              <p><span className="text-scoring-critical">≤0.20</span> Slight/Poor</p>
            </div>
          </CardContent>
        </Card>

        {/* By Analysis Type */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" />Concordance by Analysis Type</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-center">Cases</TableHead>
                  <TableHead className="text-center">κ</TableHead>
                  <TableHead className="text-center">Full Agree</TableHead>
                  <TableHead className="text-center">Partial</TableHead>
                  <TableHead className="text-center">Disagree</TableHead>
                  <TableHead className="text-center">Agreement %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byType.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">No completed cases yet</TableCell></TableRow>
                ) : byType.map(row => {
                  const agPct = row.total > 0 ? Math.round((row.agreements / row.total) * 100) : 0;
                  const ki = kappaInterpretation(row.kappa);
                  return (
                    <TableRow key={row.type}>
                      <TableCell className="capitalize font-medium">{row.type.replace(/_/g, ' ')}</TableCell>
                      <TableCell className="text-center">{row.total}</TableCell>
                      <TableCell className={`text-center font-mono font-medium ${ki.color}`}>{row.kappa.toFixed(3)}</TableCell>
                      <TableCell className="text-center"><Badge variant="default">{row.agreements}</Badge></TableCell>
                      <TableCell className="text-center"><Badge variant="secondary">{row.partial}</Badge></TableCell>
                      <TableCell className="text-center"><Badge variant="destructive">{row.disagreements}</Badge></TableCell>
                      <TableCell className="text-center font-mono">{agPct}%</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* By Fitzpatrick Type */}
      {byFitzpatrick.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Concordance by Fitzpatrick Skin Type</CardTitle>
            <CardDescription>Ensures AI performs equitably across skin tones — critical for regulatory approval</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fitzpatrick Type</TableHead>
                  <TableHead className="text-center">Cases</TableHead>
                  <TableHead className="text-center">Cohen's κ</TableHead>
                  <TableHead className="text-center">Observed Agreement</TableHead>
                  <TableHead className="text-center">Interpretation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byFitzpatrick.map(row => {
                  const ki = kappaInterpretation(row.kappa);
                  return (
                    <TableRow key={row.fitzpatrick}>
                      <TableCell className="font-medium">Type {row.fitzpatrick}</TableCell>
                      <TableCell className="text-center">{row.n}</TableCell>
                      <TableCell className={`text-center font-mono font-medium ${ki.color}`}>{row.kappa.toFixed(3)}</TableCell>
                      <TableCell className="text-center font-mono">{row.po.toFixed(3)}</TableCell>
                      <TableCell className={`text-center ${ki.color}`}>{ki.label}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent Case Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Case Comparisons</CardTitle>
          <CardDescription>Latest cases with both AI and expert assessments</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Case</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>AI Diagnosis</TableHead>
                <TableHead>Expert Diagnosis</TableHead>
                <TableHead>Result</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : completedCases.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No completed comparisons yet</TableCell></TableRow>
              ) : completedCases.slice(0, 20).map((c: any) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono">{(c.clinical_trial_subjects as any)?.subject_code || '—'}</TableCell>
                  <TableCell className="font-mono">{c.case_number}</TableCell>
                  <TableCell className="capitalize">{c.analysis_type?.replace(/_/g, ' ')}</TableCell>
                  <TableCell className="text-sm">{c.ai_diagnosis || '—'}</TableCell>
                  <TableCell className="text-sm">{c.expert_diagnosis || '—'}</TableCell>
                  <TableCell>
                    {c.concordance_result === 'full_agreement' && <Badge variant="default"><CheckCircle2 className="h-3 w-3 mr-1" />Agree</Badge>}
                    {c.concordance_result === 'partial_agreement' && <Badge variant="secondary"><AlertCircle className="h-3 w-3 mr-1" />Partial</Badge>}
                    {c.concordance_result === 'disagreement' && <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Disagree</Badge>}
                    {!c.concordance_result && '—'}
                  </TableCell>
                  <TableCell><Badge variant="outline">{c.status?.replace(/_/g, ' ')}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
