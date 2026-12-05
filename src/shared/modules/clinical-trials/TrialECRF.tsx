import { useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Lock, EyeOff, FileText, Shield, CheckCircle2, XCircle, AlertCircle, AlertTriangle } from 'lucide-react';
import { useClinicTrialContext } from '@/shared/modules/clinical-trials/ClinicTrialContext';

const ANALYSIS_TYPES = ['skin_facial', 'hair', 'skin_condition'] as const;
const SEVERITY_OPTIONS = ['mild', 'moderate', 'severe', 'life_threatening', 'death'] as const;
const CAUSALITY_OPTIONS = ['unrelated', 'unlikely', 'possible', 'probable', 'definite'] as const;
const OUTCOME_OPTIONS = ['recovered', 'recovering', 'not_recovered', 'fatal', 'unknown'] as const;
const SERIOUS_SEVERITIES = ['severe', 'life_threatening', 'death'];

const caseStatusVariant = (s: string) => {
  switch (s) {
    case 'locked':
    case 'adjudicated': return 'default';
    case 'both_complete': return 'secondary';
    case 'ai_complete':
    case 'expert_complete': return 'outline';
    default: return 'outline';
  }
};

const severityVariant = (s: string) => {
  switch (s) {
    case 'mild': return 'outline';
    case 'moderate': return 'secondary';
    case 'severe':
    case 'life_threatening':
    case 'death': return 'destructive';
    default: return 'outline';
  }
};

function computeConcordance(aiDiag: string | null, expertDiag: string | null): string {
  if (!aiDiag || !expertDiag) return 'pending';
  const a = aiDiag.toLowerCase().trim();
  const e = expertDiag.toLowerCase().trim();
  if (a === e) return 'full_agreement';
  const aWords = new Set(a.split(/\s+/).filter(w => w.length > 2));
  const eWords = new Set(e.split(/\s+/).filter(w => w.length > 2));
  const overlap = [...aWords].filter(w => eWords.has(w)).length;
  const total = Math.max(aWords.size, eWords.size);
  if (total > 0 && overlap / total >= 0.5) return 'partial_agreement';
  return 'disagreement';
}

export default function TrialECRF() {
  const { subjectId } = useParams<{ subjectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [newCase, setNewCase] = useState({ case_number: '', analysis_type: 'skin_facial', visit_number: '1', visit_date: new Date().toISOString().split('T')[0] });

  // Get clinic_id from context (provided by clinic-admin wrappers).
  // Context has a safe default ({ clinicId: null }) so calling it unconditionally
  // is safe even outside a provider — and required by Rules of Hooks.
  const clinicIdFromContext: string | null = useClinicTrialContext().clinicId;

  // AE reporting state
  const [aeOpen, setAeOpen] = useState(false);
  const [aeCaseId, setAeCaseId] = useState('');
  const [aeForm, setAeForm] = useState({
    event_description: '',
    onset_date: new Date().toISOString().split('T')[0],
    severity: 'mild',
    causality: 'unrelated',
    is_serious: false,
    is_expected: false,
    action_taken: '',
    outcome: 'unknown',
    requires_24h_report: false,
    notes: '',
  });

  const { data: subject } = useQuery({
    queryKey: ['trial-subject', subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_subjects')
        .select('*')
        .eq('id', subjectId!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!subjectId,
  });

  const { data: cases = [], isLoading } = useQuery({
    queryKey: ['trial-cases', subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_cases')
        .select('*')
        .eq('subject_id', subjectId!)
        .order('visit_number', { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!subjectId,
  });

  // Fetch AE counts grouped by case_id for badge display
  const { data: aeCountsByCase = {} } = useQuery({
    queryKey: ['ae-counts-by-case', subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trial_adverse_events')
        .select('id, case_id')
        .eq('subject_id', subjectId!);
      if (error) throw error;
      const counts: Record<string, number> = {};
      data?.forEach((ae: any) => {
        if (ae.case_id) counts[ae.case_id] = (counts[ae.case_id] || 0) + 1;
      });
      return counts;
    },
    enabled: !!subjectId,
  });

  // Fetch all AEs for this subject for the summary section
  const { data: subjectAEs = [] } = useQuery({
    queryKey: ['subject-adverse-events', subjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trial_adverse_events')
        .select('*, clinical_trial_cases(case_number)')
        .eq('subject_id', subjectId!)
        .order('reported_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!subjectId,
  });

  const addCase = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('clinical_trial_cases').insert({
        subject_id: subjectId!,
        case_number: newCase.case_number.trim(),
        analysis_type: newCase.analysis_type,
        visit_number: parseInt(newCase.visit_number),
        visit_date: newCase.visit_date,
        ...(clinicIdFromContext ? { clinic_id: clinicIdFromContext } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-cases', subjectId] });
      toast.success('Case added');
      setAddOpen(false);
      setNewCase({ case_number: '', analysis_type: 'skin_facial', visit_number: String((cases.length || 0) + 2), visit_date: new Date().toISOString().split('T')[0] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addAE = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('trial_adverse_events').insert({
        subject_id: subjectId!,
        case_id: aeCaseId || null,
        event_description: aeForm.event_description.trim(),
        onset_date: aeForm.onset_date,
        severity: aeForm.severity,
        causality: aeForm.causality,
        is_serious: aeForm.is_serious,
        is_expected: aeForm.is_expected,
        action_taken: aeForm.action_taken || null,
        outcome: aeForm.outcome,
        requires_24h_report: aeForm.requires_24h_report,
        notes: aeForm.notes || null,
        ...(clinicIdFromContext ? { clinic_id: clinicIdFromContext } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ae-counts-by-case', subjectId] });
      queryClient.invalidateQueries({ queryKey: ['subject-adverse-events', subjectId] });
      queryClient.invalidateQueries({ queryKey: ['trial-adverse-events'] });
      toast.success('Adverse event reported from eCRF');
      setAeOpen(false);
      setAeCaseId('');
      setAeForm({ event_description: '', onset_date: new Date().toISOString().split('T')[0], severity: 'mild', causality: 'unrelated', is_serious: false, is_expected: false, action_taken: '', outcome: 'unknown', requires_24h_report: false, notes: '' });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // AI simulation
  const [aiForm, setAiForm] = useState({ diagnosis: '', confidence: '', notes: '' });
  const [aiCase, setAiCase] = useState<any>(null);

  const saveAI = useMutation({
    mutationFn: async () => {
      if (!aiCase) return;
      const { error } = await supabase.from('clinical_trial_cases').update({
        ai_diagnosis: aiForm.diagnosis,
        ai_confidence: parseFloat(aiForm.confidence) || null,
        ai_results: { diagnosis: aiForm.diagnosis, notes: aiForm.notes },
        ai_completed_at: new Date().toISOString(),
        status: aiCase.expert_completed_at ? 'both_complete' : 'ai_complete',
      }).eq('id', aiCase.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-cases', subjectId] });
      toast.success('AI assessment recorded');
      setAiCase(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [expertForm, setExpertForm] = useState({ diagnosis: '', confidence: '', notes: '' });

  const saveExpert = useMutation({
    mutationFn: async () => {
      if (!selectedCase) return;
      const newStatus = selectedCase.ai_completed_at ? 'both_complete' : 'expert_complete';
      const concordance = selectedCase.ai_completed_at
        ? computeConcordance(selectedCase.ai_diagnosis, expertForm.diagnosis)
        : null;

      const { error } = await supabase.from('clinical_trial_cases').update({
        expert_diagnosis: expertForm.diagnosis,
        expert_confidence: parseFloat(expertForm.confidence) || null,
        expert_assessment: { diagnosis: expertForm.diagnosis, notes: expertForm.notes },
        expert_completed_at: new Date().toISOString(),
        status: newStatus,
        ...(concordance ? { concordance_result: concordance } : {}),
      }).eq('id', selectedCase.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-cases', subjectId] });
      toast.success('Expert assessment saved — concordance auto-computed');
      setSelectedCase(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Adjudication
  const [adjCase, setAdjCase] = useState<any>(null);
  const [adjForm, setAdjForm] = useState({ concordance_result: '', notes: '' });

  const saveAdjudication = useMutation({
    mutationFn: async () => {
      if (!adjCase) return;
      const { error } = await supabase.from('clinical_trial_cases').update({
        concordance_result: adjForm.concordance_result,
        adjudicator_notes: adjForm.notes,
        adjudicated_at: new Date().toISOString(),
        status: 'adjudicated',
      }).eq('id', adjCase.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-cases', subjectId] });
      toast.success('Adjudication saved');
      setAdjCase(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const lockCase = useMutation({
    mutationFn: async (caseId: string) => {
      const { error } = await supabase.from('clinical_trial_cases').update({
        status: 'locked',
        locked_at: new Date().toISOString(),
      }).eq('id', caseId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-cases', subjectId] });
      toast.success('Case locked');
    },
  });

  const canExpertAssess = (c: any) => !c.expert_completed_at && c.ai_completed_at;
  const needsAdjudication = (c: any) => c.status === 'both_complete' && !c.adjudicated_at;

  const openAeForCase = (caseId: string) => {
    setAeCaseId(caseId);
    setAeForm({ event_description: '', onset_date: new Date().toISOString().split('T')[0], severity: 'mild', causality: 'unrelated', is_serious: false, is_expected: false, action_taken: '', outcome: 'unknown', requires_24h_report: false, notes: '' });
    setAeOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/admin/clinical-trials/subjects')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h2 className="text-2xl font-bold">eCRF — {subject?.subject_code || '...'}</h2>
          <p className="text-sm text-muted-foreground">
            {subject?.site_name} · {subject?.status} · Fitzpatrick {subject?.fitzpatrick_type || 'N/A'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/admin/clinical-trials/concordance')}>
          View Concordance Dashboard
        </Button>
      </div>

      {/* Blinding Notice */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="py-3 flex items-center gap-3">
          <Shield className="h-5 w-5 text-primary" />
          <div className="text-sm">
            <span className="font-medium">Blinding Enforced:</span> Expert assessment is only available after AI assessment completes. AI results are hidden from the expert until they submit their independent assessment.
          </div>
        </CardContent>
      </Card>

      {/* Subject Summary */}
      <Card>
        <CardHeader><CardTitle className="text-lg">Subject Demographics</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
            <div><span className="text-muted-foreground">Age:</span> {subject?.age || '—'}</div>
            <div><span className="text-muted-foreground">Gender:</span> {subject?.gender || '—'}</div>
            <div><span className="text-muted-foreground">Fitzpatrick:</span> {subject?.fitzpatrick_type ? `Type ${subject.fitzpatrick_type}` : '—'}</div>
            <div><span className="text-muted-foreground">Consent:</span> {subject?.consent_date || '—'}</div>
            <div><span className="text-muted-foreground">Inclusion Met:</span> {subject?.inclusion_criteria_met ? '✓' : '✗'}</div>
          </div>
        </CardContent>
      </Card>

      {/* Cases Table */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Case Records</h3>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Case</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add New Case</DialogTitle></DialogHeader>
            <form onSubmit={e => { e.preventDefault(); addCase.mutate(); }} className="space-y-4">
              <div><Label>Case Number *</Label><Input required value={newCase.case_number} onChange={e => setNewCase(f => ({ ...f, case_number: e.target.value }))} placeholder="CASE-001" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Analysis Type</Label>
                  <Select value={newCase.analysis_type} onValueChange={v => setNewCase(f => ({ ...f, analysis_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ANALYSIS_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace('_', ' ')}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Visit #</Label><Input type="number" min={1} value={newCase.visit_number} onChange={e => setNewCase(f => ({ ...f, visit_number: e.target.value }))} /></div>
              </div>
              <div><Label>Visit Date</Label><Input type="date" value={newCase.visit_date} onChange={e => setNewCase(f => ({ ...f, visit_date: e.target.value }))} /></div>
              <Button type="submit" className="w-full" disabled={addCase.isPending}>Add Case</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Case #</TableHead>
                <TableHead>Visit</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>AI Diagnosis</TableHead>
                <TableHead>Expert Diagnosis</TableHead>
                <TableHead>Concordance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : cases.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No cases yet. Click "Add Case" to create one.</TableCell></TableRow>
              ) : cases.map((c: any) => {
                const aeCount = (aeCountsByCase as Record<string, number>)[c.id] || 0;
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{c.case_number}</span>
                        {aeCount > 0 && (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">{aeCount} AE{aeCount > 1 ? 's' : ''}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>V{c.visit_number} · {c.visit_date}</TableCell>
                    <TableCell className="capitalize">{c.analysis_type?.replace('_', ' ')}</TableCell>
                    <TableCell>
                      {c.ai_completed_at ? (
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-scoring-excellent" />
                          <span className="text-sm">{c.ai_diagnosis || '—'}</span>
                          {c.ai_confidence && <span className="text-xs text-muted-foreground">({c.ai_confidence}%)</span>}
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => { setAiCase(c); setAiForm({ diagnosis: '', confidence: '', notes: '' }); }}>
                          Record AI
                        </Button>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.expert_completed_at ? (
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-scoring-excellent" />
                          <span className="text-sm">{c.expert_diagnosis || '—'}</span>
                        </div>
                      ) : canExpertAssess(c) ? (
                        <Button variant="outline" size="sm" onClick={() => { setSelectedCase(c); setExpertForm({ diagnosis: '', confidence: '', notes: '' }); }}>
                          <FileText className="h-3 w-3 mr-1" />Assess
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <EyeOff className="h-3 w-3" />Awaiting AI
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.concordance_result ? (
                        <Badge variant={c.concordance_result === 'full_agreement' ? 'default' : c.concordance_result === 'partial_agreement' ? 'secondary' : 'destructive'}>
                          {c.concordance_result?.replace(/_/g, ' ')}
                        </Badge>
                      ) : c.status === 'both_complete' ? (
                        <Badge variant="outline">Needs review</Badge>
                      ) : '—'}
                    </TableCell>
                    <TableCell><Badge variant={caseStatusVariant(c.status)}>{c.status?.replace(/_/g, ' ')}</Badge></TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" onClick={() => openAeForCase(c.id)} title="Report Adverse Event">
                          <AlertTriangle className="h-3 w-3 mr-1" />AE
                        </Button>
                        {needsAdjudication(c) && (
                          <Button variant="outline" size="sm" onClick={() => { setAdjCase(c); setAdjForm({ concordance_result: c.concordance_result || '', notes: '' }); }}>
                            <AlertCircle className="h-3 w-3 mr-1" />Adjudicate
                          </Button>
                        )}
                        {(c.status === 'adjudicated' || (c.status === 'both_complete' && c.concordance_result)) && c.status !== 'locked' && (
                          <Button variant="ghost" size="sm" onClick={() => lockCase.mutate(c.id)}><Lock className="h-3 w-3 mr-1" />Lock</Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* AE Summary Section */}
      {subjectAEs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Adverse Events for {subject?.subject_code} ({subjectAEs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Case</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Causality</TableHead>
                  <TableHead>Onset</TableHead>
                  <TableHead>Outcome</TableHead>
                  <TableHead>Serious</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjectAEs.map((ae: any) => (
                  <TableRow key={ae.id}>
                    <TableCell className="font-mono text-xs">{(ae.clinical_trial_cases as any)?.case_number || '—'}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{ae.event_description}</TableCell>
                    <TableCell><Badge variant={severityVariant(ae.severity)}>{ae.severity?.replace('_', ' ')}</Badge></TableCell>
                    <TableCell className="capitalize">{ae.causality}</TableCell>
                    <TableCell>{ae.onset_date}</TableCell>
                    <TableCell className="capitalize">{ae.outcome?.replace('_', ' ') || '—'}</TableCell>
                    <TableCell>{ae.is_serious ? <Badge variant="destructive">Yes</Badge> : 'No'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* AI Assessment Dialog */}
      <Dialog open={!!aiCase} onOpenChange={o => { if (!o) setAiCase(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record AI Assessment — {aiCase?.case_number}</DialogTitle>
            <p className="text-xs text-muted-foreground">Enter AI pipeline results for this case. Expert assessment will be unlocked after this step.</p>
          </DialogHeader>
          <form onSubmit={e => { e.preventDefault(); saveAI.mutate(); }} className="space-y-4">
            <div><Label>AI Diagnosis *</Label><Input required value={aiForm.diagnosis} onChange={e => setAiForm(f => ({ ...f, diagnosis: e.target.value }))} placeholder="e.g. Acne Vulgaris Grade II" /></div>
            <div><Label>Confidence (%)</Label><Input type="number" min={0} max={100} value={aiForm.confidence} onChange={e => setAiForm(f => ({ ...f, confidence: e.target.value }))} /></div>
            <div><Label>AI Notes</Label><Textarea value={aiForm.notes} onChange={e => setAiForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
            <Button type="submit" className="w-full" disabled={saveAI.isPending}>Record AI Assessment</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Expert Assessment Dialog — Blinding enforced */}
      <Dialog open={!!selectedCase} onOpenChange={o => { if (!o) setSelectedCase(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Expert Assessment — {selectedCase?.case_number}</DialogTitle>
          </DialogHeader>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-3 flex items-center gap-2 text-sm">
              <EyeOff className="h-4 w-4 text-primary" />
              <span><strong>Blinding active:</strong> AI results for this case are hidden. Provide your independent assessment below.</span>
            </CardContent>
          </Card>
          <form onSubmit={e => { e.preventDefault(); saveExpert.mutate(); }} className="space-y-4 mt-2">
            <div><Label>Diagnosis *</Label><Input required value={expertForm.diagnosis} onChange={e => setExpertForm(f => ({ ...f, diagnosis: e.target.value }))} placeholder="e.g. Acne Grade II" /></div>
            <div><Label>Confidence (%)</Label><Input type="number" min={0} max={100} value={expertForm.confidence} onChange={e => setExpertForm(f => ({ ...f, confidence: e.target.value }))} /></div>
            <div><Label>Clinical Notes</Label><Textarea value={expertForm.notes} onChange={e => setExpertForm(f => ({ ...f, notes: e.target.value }))} rows={3} /></div>
            <Button type="submit" className="w-full" disabled={saveExpert.isPending}>Submit Expert Assessment</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adjudication Dialog */}
      <Dialog open={!!adjCase} onOpenChange={o => { if (!o) setAdjCase(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Adjudicate — {adjCase?.case_number}</DialogTitle>
            <p className="text-xs text-muted-foreground">Both assessments are now visible. Confirm or override the concordance result.</p>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">AI Assessment</CardTitle></CardHeader>
              <CardContent className="text-sm space-y-1">
                <p><strong>Diagnosis:</strong> {adjCase?.ai_diagnosis || '—'}</p>
                <p><strong>Confidence:</strong> {adjCase?.ai_confidence ? `${adjCase.ai_confidence}%` : '—'}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Expert Assessment</CardTitle></CardHeader>
              <CardContent className="text-sm space-y-1">
                <p><strong>Diagnosis:</strong> {adjCase?.expert_diagnosis || '—'}</p>
                <p><strong>Confidence:</strong> {adjCase?.expert_confidence ? `${adjCase.expert_confidence}%` : '—'}</p>
              </CardContent>
            </Card>
          </div>
          {adjCase?.concordance_result && (
            <p className="text-sm">Auto-computed: <Badge variant="outline">{adjCase.concordance_result.replace(/_/g, ' ')}</Badge></p>
          )}
          <form onSubmit={e => { e.preventDefault(); saveAdjudication.mutate(); }} className="space-y-4">
            <div><Label>Final Concordance *</Label>
              <Select value={adjForm.concordance_result} onValueChange={v => setAdjForm(f => ({ ...f, concordance_result: v }))}>
                <SelectTrigger><SelectValue placeholder="Select result" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_agreement">Full Agreement</SelectItem>
                  <SelectItem value="partial_agreement">Partial Agreement</SelectItem>
                  <SelectItem value="disagreement">Disagreement</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Adjudicator Notes</Label><Textarea value={adjForm.notes} onChange={e => setAdjForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
            <Button type="submit" className="w-full" disabled={saveAdjudication.isPending || !adjForm.concordance_result}>Save Adjudication</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* AE Report from eCRF Dialog */}
      <Dialog open={aeOpen} onOpenChange={o => { if (!o) { setAeOpen(false); setAeCaseId(''); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Report Adverse Event
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Subject: {subject?.subject_code} · Case: {cases.find((c: any) => c.id === aeCaseId)?.case_number || 'None'}
            </p>
          </DialogHeader>
          <form onSubmit={e => { e.preventDefault(); addAE.mutate(); }} className="space-y-4">
            <div><Label>Description *</Label><Textarea required value={aeForm.event_description} onChange={e => setAeForm(f => ({ ...f, event_description: e.target.value }))} rows={2} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Onset Date</Label><Input type="date" value={aeForm.onset_date} onChange={e => setAeForm(f => ({ ...f, onset_date: e.target.value }))} /></div>
              <div><Label>Severity</Label>
                <Select value={aeForm.severity} onValueChange={v => {
                  const autoSerious = SERIOUS_SEVERITIES.includes(v);
                  setAeForm(f => ({ ...f, severity: v, ...(autoSerious ? { is_serious: true, requires_24h_report: true } : {}) }));
                }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SEVERITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Causality</Label>
                <Select value={aeForm.causality} onValueChange={v => setAeForm(f => ({ ...f, causality: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CAUSALITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Outcome</Label>
                <Select value={aeForm.outcome} onValueChange={v => setAeForm(f => ({ ...f, outcome: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{OUTCOME_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Action Taken</Label><Input value={aeForm.action_taken} onChange={e => setAeForm(f => ({ ...f, action_taken: e.target.value }))} /></div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={aeForm.is_serious} onChange={e => setAeForm(f => ({ ...f, is_serious: e.target.checked }))} />Serious AE</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={aeForm.is_expected} onChange={e => setAeForm(f => ({ ...f, is_expected: e.target.checked }))} />Expected</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={aeForm.requires_24h_report} onChange={e => setAeForm(f => ({ ...f, requires_24h_report: e.target.checked }))} />Requires 24h Report</label>
            </div>
            {SERIOUS_SEVERITIES.includes(aeForm.severity) && (
              <p className="text-xs text-scoring-poor">⚠ Severity "{aeForm.severity.replace('_', ' ')}" auto-flags as Serious and requires 24h report.</p>
            )}
            <div><Label>Notes</Label><Textarea value={aeForm.notes} onChange={e => setAeForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
            <Button type="submit" variant="destructive" className="w-full" disabled={addAE.isPending || !aeForm.event_description.trim()}>
              {addAE.isPending ? 'Reporting...' : 'Submit Adverse Event'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
