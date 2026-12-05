import { useState, useEffect } from 'react';
import { useClinicTrialContext } from '@/shared/modules/clinical-trials/ClinicTrialContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, AlertTriangle, Search, Clock, Eye, CheckCircle2 } from 'lucide-react';
import { ExportDataButton } from '@/admin/components/ExportDataButton';

const SEVERITY_OPTIONS = ['mild', 'moderate', 'severe', 'life_threatening', 'death'] as const;
const CAUSALITY_OPTIONS = ['unrelated', 'unlikely', 'possible', 'probable', 'definite'] as const;
const OUTCOME_OPTIONS = ['recovered', 'recovering', 'not_recovered', 'fatal', 'unknown'] as const;

const SERIOUS_SEVERITIES = ['severe', 'life_threatening', 'death'];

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

export default function TrialAdverseEvents() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('all');
  const [detailEvent, setDetailEvent] = useState<any>(null);
  const queryClient = useQueryClient();

  // Get clinic_id from context (safe default: { clinicId: null } when no provider).
  const clinicIdFromContext: string | null = useClinicTrialContext().clinicId;

  const defaultForm = {
    subject_id: '',
    case_id: '',
    event_description: '',
    onset_date: new Date().toISOString().split('T')[0],
    resolution_date: '',
    severity: 'mild',
    causality: 'unrelated',
    is_serious: false,
    is_expected: false,
    action_taken: '',
    outcome: 'unknown',
    requires_24h_report: false,
    notes: '',
  };

  const [form, setForm] = useState(defaultForm);

  // Auto-flag serious events
  useEffect(() => {
    if (SERIOUS_SEVERITIES.includes(form.severity)) {
      setForm(f => ({ ...f, is_serious: true, requires_24h_report: true }));
    }
  }, [form.severity]);

  const { data: subjects = [] } = useQuery({
    queryKey: ['clinical-trial-subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clinical_trial_subjects').select('id, subject_code').order('subject_code');
      if (error) throw error;
      return data;
    },
  });

  const { data: casesForSubject = [] } = useQuery({
    queryKey: ['trial-cases-for-ae', form.subject_id],
    queryFn: async () => {
      if (!form.subject_id) return [];
      const { data, error } = await supabase.from('clinical_trial_cases').select('id, case_number').eq('subject_id', form.subject_id).order('case_number');
      if (error) throw error;
      return data;
    },
    enabled: !!form.subject_id,
  });

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['trial-adverse-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trial_adverse_events')
        .select('*, clinical_trial_subjects(subject_code), clinical_trial_cases(case_number)')
        .order('reported_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addEvent = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('trial_adverse_events').insert({
        subject_id: form.subject_id,
        case_id: form.case_id || null,
        event_description: form.event_description.trim(),
        onset_date: form.onset_date,
        resolution_date: form.resolution_date || null,
        severity: form.severity,
        causality: form.causality,
        is_serious: form.is_serious,
        is_expected: form.is_expected,
        action_taken: form.action_taken || null,
        outcome: form.outcome,
        requires_24h_report: form.requires_24h_report,
        notes: form.notes || null,
        ...(clinicIdFromContext ? { clinic_id: clinicIdFromContext } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-adverse-events'] });
      toast.success('Adverse event reported');
      setOpen(false);
      setForm(defaultForm);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const mark24hSubmitted = useMutation({
    mutationFn: async (eventId: string) => {
      const { error } = await supabase.from('trial_adverse_events').update({
        report_submitted_at: new Date().toISOString(),
      }).eq('id', eventId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-adverse-events'] });
      toast.success('24-hour report marked as submitted');
      if (detailEvent) {
        setDetailEvent((prev: any) => prev ? { ...prev, report_submitted_at: new Date().toISOString() } : null);
      }
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateEvent = useMutation({
    mutationFn: async (updates: { id: string; resolution_date?: string; outcome?: string; notes?: string }) => {
      const { id, ...rest } = updates;
      const payload: any = {};
      if (rest.resolution_date !== undefined) payload.resolution_date = rest.resolution_date || null;
      if (rest.outcome !== undefined) payload.outcome = rest.outcome;
      if (rest.notes !== undefined) payload.notes = rest.notes || null;
      const { error } = await supabase.from('trial_adverse_events').update(payload).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-adverse-events'] });
      toast.success('Event updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = events.filter((e: any) => {
    const matchSearch = !search || e.event_description?.toLowerCase().includes(search.toLowerCase()) || (e.clinical_trial_subjects as any)?.subject_code?.toLowerCase().includes(search.toLowerCase());
    const matchSev = filterSeverity === 'all' || e.severity === filterSeverity;
    return matchSearch && matchSev;
  });

  const seriousCount = events.filter((e: any) => e.is_serious).length;
  const pendingReport = events.filter((e: any) => e.requires_24h_report && !e.report_submitted_at).length;

  const exportColumns = [
    { key: 'event_description' as const, label: 'Description' },
    { key: 'severity' as const, label: 'Severity' },
    { key: 'causality' as const, label: 'Causality' },
    { key: 'onset_date' as const, label: 'Onset Date' },
    { key: 'resolution_date' as const, label: 'Resolution Date' },
    { key: 'outcome' as const, label: 'Outcome' },
    { key: 'is_serious' as const, label: 'Serious' },
  ];

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {pendingReport > 0 && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="py-3 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <span className="text-sm font-medium">{pendingReport} adverse event(s) require 24-hour reporting and have not been submitted.</span>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card><CardContent className="pt-4"><p className="text-2xl font-bold">{events.length}</p><p className="text-xs text-muted-foreground">Total AEs</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-2xl font-bold text-scoring-poor">{seriousCount}</p><p className="text-xs text-muted-foreground">Serious AEs</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-2xl font-bold text-scoring-average">{pendingReport}</p><p className="text-xs text-muted-foreground">Pending 24h Reports</p></CardContent></Card>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search events..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
          </div>
          <Select value={filterSeverity} onValueChange={setFilterSeverity}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              {SEVERITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <ExportDataButton data={filtered} filename="adverse-events" columns={exportColumns} />
          <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) setForm(defaultForm); }}>
            <DialogTrigger asChild><Button variant="destructive"><Plus className="h-4 w-4 mr-2" />Report AE</Button></DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Report Adverse Event</DialogTitle></DialogHeader>
              <form onSubmit={e => { e.preventDefault(); addEvent.mutate(); }} className="space-y-4">
                <div><Label>Subject *</Label>
                  <Select value={form.subject_id} onValueChange={v => setForm(f => ({ ...f, subject_id: v, case_id: '' }))}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>{subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.subject_code}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {form.subject_id && casesForSubject.length > 0 && (
                  <div><Label>Linked Case (optional)</Label>
                    <Select value={form.case_id} onValueChange={v => setForm(f => ({ ...f, case_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="No case linked" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
                        {casesForSubject.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.case_number}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div><Label>Description *</Label><Textarea required value={form.event_description} onChange={e => setForm(f => ({ ...f, event_description: e.target.value }))} rows={2} /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Onset Date</Label><Input type="date" value={form.onset_date} onChange={e => setForm(f => ({ ...f, onset_date: e.target.value }))} /></div>
                  <div><Label>Resolution Date</Label><Input type="date" value={form.resolution_date} onChange={e => setForm(f => ({ ...f, resolution_date: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Severity</Label>
                    <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{SEVERITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Causality</Label>
                    <Select value={form.causality} onValueChange={v => setForm(f => ({ ...f, causality: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CAUSALITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>Outcome</Label>
                  <Select value={form.outcome} onValueChange={v => setForm(f => ({ ...f, outcome: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{OUTCOME_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Action Taken</Label><Input value={form.action_taken} onChange={e => setForm(f => ({ ...f, action_taken: e.target.value }))} /></div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_serious} onChange={e => setForm(f => ({ ...f, is_serious: e.target.checked }))} />Serious AE</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_expected} onChange={e => setForm(f => ({ ...f, is_expected: e.target.checked }))} />Expected</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.requires_24h_report} onChange={e => setForm(f => ({ ...f, requires_24h_report: e.target.checked }))} />Requires 24h Report</label>
                </div>
                {SERIOUS_SEVERITIES.includes(form.severity) && (
                  <p className="text-xs text-scoring-poor">⚠ Severity "{form.severity.replace('_', ' ')}" auto-flags as Serious and requires 24h report.</p>
                )}
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
                <Button type="submit" variant="destructive" className="w-full" disabled={addEvent.isPending || !form.subject_id}>
                  {addEvent.isPending ? 'Reporting...' : 'Submit Adverse Event'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardHeader><CardTitle>Adverse Event Log ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Case</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Causality</TableHead>
                <TableHead>Onset</TableHead>
                <TableHead>Resolution</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Serious</TableHead>
                <TableHead>24h Report</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">No adverse events recorded</TableCell></TableRow>
              ) : filtered.map((e: any) => (
                <TableRow key={e.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setDetailEvent(e)}>
                  <TableCell className="font-mono">{(e.clinical_trial_subjects as any)?.subject_code || '—'}</TableCell>
                  <TableCell className="font-mono text-xs">{(e.clinical_trial_cases as any)?.case_number || '—'}</TableCell>
                  <TableCell className="max-w-[180px] truncate">{e.event_description}</TableCell>
                  <TableCell><Badge variant={severityVariant(e.severity)}>{e.severity?.replace('_', ' ')}</Badge></TableCell>
                  <TableCell className="capitalize">{e.causality}</TableCell>
                  <TableCell>{e.onset_date}</TableCell>
                  <TableCell>{e.resolution_date || '—'}</TableCell>
                  <TableCell className="capitalize">{e.outcome?.replace('_', ' ') || '—'}</TableCell>
                  <TableCell>{e.is_serious ? <Badge variant="destructive">Yes</Badge> : 'No'}</TableCell>
                  <TableCell>
                    {e.requires_24h_report ? (
                      e.report_submitted_at ? <Badge variant="outline">Submitted</Badge> : (
                        <Button variant="destructive" size="sm" onClick={(ev) => { ev.stopPropagation(); mark24hSubmitted.mutate(e.id); }}>
                          <Clock className="h-3 w-3 mr-1" />Submit
                        </Button>
                      )
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={(ev) => { ev.stopPropagation(); setDetailEvent(e); }}>
                      <Eye className="h-3 w-3" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detail / Edit Dialog */}
      <Dialog open={!!detailEvent} onOpenChange={o => { if (!o) setDetailEvent(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Adverse Event Detail</DialogTitle></DialogHeader>
          {detailEvent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Subject:</span> <span className="font-mono">{(detailEvent.clinical_trial_subjects as any)?.subject_code}</span></div>
                <div><span className="text-muted-foreground">Case:</span> <span className="font-mono">{(detailEvent.clinical_trial_cases as any)?.case_number || 'None'}</span></div>
                <div><span className="text-muted-foreground">Onset:</span> {detailEvent.onset_date}</div>
                <div><span className="text-muted-foreground">Reported:</span> {new Date(detailEvent.reported_at).toLocaleDateString()}</div>
                <div><span className="text-muted-foreground">Severity:</span> <Badge variant={severityVariant(detailEvent.severity)}>{detailEvent.severity?.replace('_', ' ')}</Badge></div>
                <div><span className="text-muted-foreground">Causality:</span> <span className="capitalize">{detailEvent.causality}</span></div>
                <div><span className="text-muted-foreground">Serious:</span> {detailEvent.is_serious ? 'Yes' : 'No'}</div>
                <div><span className="text-muted-foreground">Expected:</span> {detailEvent.is_expected ? 'Yes' : 'No'}</div>
              </div>
              <div className="text-sm"><span className="text-muted-foreground">Description:</span><p className="mt-1">{detailEvent.event_description}</p></div>
              {detailEvent.action_taken && <div className="text-sm"><span className="text-muted-foreground">Action Taken:</span> {detailEvent.action_taken}</div>}

              {/* 24h report status */}
              {detailEvent.requires_24h_report && (
                <div className="flex items-center gap-2">
                  {detailEvent.report_submitted_at ? (
                    <Badge variant="outline" className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />24h Report Submitted — {new Date(detailEvent.report_submitted_at).toLocaleString()}</Badge>
                  ) : (
                    <Button variant="destructive" size="sm" onClick={() => mark24hSubmitted.mutate(detailEvent.id)}>
                      <Clock className="h-3 w-3 mr-1" />Mark 24h Report Submitted
                    </Button>
                  )}
                </div>
              )}

              {/* Editable fields */}
              <div className="border-t pt-4 space-y-3">
                <p className="text-sm font-medium">Update Resolution</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Resolution Date</Label>
                    <Input type="date" defaultValue={detailEvent.resolution_date || ''} onBlur={e => {
                      if (e.target.value !== (detailEvent.resolution_date || '')) {
                        updateEvent.mutate({ id: detailEvent.id, resolution_date: e.target.value });
                        setDetailEvent((prev: any) => prev ? { ...prev, resolution_date: e.target.value } : null);
                      }
                    }} />
                  </div>
                  <div>
                    <Label className="text-xs">Outcome</Label>
                    <Select defaultValue={detailEvent.outcome || 'unknown'} onValueChange={v => {
                      updateEvent.mutate({ id: detailEvent.id, outcome: v });
                      setDetailEvent((prev: any) => prev ? { ...prev, outcome: v } : null);
                    }}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{OUTCOME_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Notes</Label>
                  <Textarea defaultValue={detailEvent.notes || ''} rows={2} onBlur={e => {
                    if (e.target.value !== (detailEvent.notes || '')) {
                      updateEvent.mutate({ id: detailEvent.id, notes: e.target.value });
                      setDetailEvent((prev: any) => prev ? { ...prev, notes: e.target.value } : null);
                    }
                  }} />
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
