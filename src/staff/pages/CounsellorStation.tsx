import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  FileText, IndianRupee, MessageSquare, CalendarClock, Plus, CheckCircle2, Loader2,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { StaffTaskBoard } from '../components/StaffTaskBoard';
import { TodayPatientQueue } from '@/components/shared/TodayPatientQueue';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Counsellor Station — the staff-portal home for the counselling role.
 * Consultation queue, quotation pipeline, objection/observation notes and
 * scheduled follow-ups, all scoped to the counsellor's clinic and branch.
 */

const money = (n: number | null | undefined) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const OBSERVATION_TYPES = [
  { value: 'objection', label: 'Objection' },
  { value: 'interest', label: 'Interest' },
  { value: 'budget', label: 'Budget concern' },
  { value: 'follow_up', label: 'Follow-up note' },
  { value: 'other', label: 'Other' },
];

const quotationBadge = (status: string) => {
  const variant =
    status === 'converted' || status === 'accepted'
      ? 'default'
      : status === 'rejected' || status === 'expired'
        ? 'destructive'
        : 'secondary';
  return <Badge variant={variant as any}>{status}</Badge>;
};

export default function CounsellorStation() {
  const { staffProfile } = useStaffAuth();
  const clinicId = staffProfile?.clinic_id ?? null;
  const branchId = staffProfile?.branch_id ?? '';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [noteQuotation, setNoteQuotation] = useState<any>(null);
  const [noteType, setNoteType] = useState('objection');
  const [noteContent, setNoteContent] = useState('');
  const [noteFollowUp, setNoteFollowUp] = useState('');

  const { data: quotations = [], isLoading: loadingQuotations } = useQuery({
    queryKey: ['counsellor-quotations', clinicId, branchId],
    enabled: !!clinicId,
    queryFn: async () => {
      let query = (supabase as any)
        .from('patient_quotations')
        .select(`
          id, quotation_number, status, total_amount, valid_until, created_at, patient_id,
          patient:profiles!patient_quotations_patient_id_fkey(full_name, phone)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (branchId) query = query.eq('branch_id', branchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 60_000,
  });

  const { data: observations = [], isLoading: loadingObs } = useQuery({
    queryKey: ['counsellor-observations', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('counsellor_observations')
        .select('id, observation_type, content, follow_up_date, is_resolved, created_at, quotation_id')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: followUps = [], isLoading: loadingFollowUps } = useQuery({
    queryKey: ['counsellor-followups', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('follow_up_schedules')
        .select(`
          id, scheduled_date, follow_up_type, status, notes, patient_id,
          patient:profiles!follow_up_schedules_patient_id_fkey(full_name, phone)
        `)
        .eq('branch_id', branchId)
        .order('scheduled_date', { ascending: true })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return quotations;
    return quotations.filter(
      (row: any) =>
        row.quotation_number?.toLowerCase().includes(q) ||
        row.patient?.full_name?.toLowerCase().includes(q),
    );
  }, [quotations, search]);

  const pipelineValue = quotations
    .filter((q: any) => !['rejected', 'expired', 'converted'].includes(q.status))
    .reduce((s: number, q: any) => s + Number(q.total_amount || 0), 0);
  const convertedValue = quotations
    .filter((q: any) => q.status === 'converted')
    .reduce((s: number, q: any) => s + Number(q.total_amount || 0), 0);
  const openObjections = observations.filter((o: any) => !o.is_resolved).length;

  const openNoteDialog = (quotation: any) => {
    setNoteQuotation(quotation);
    setNoteType('objection');
    setNoteContent('');
    setNoteFollowUp('');
    setNoteOpen(true);
  };

  const saveNote = async () => {
    if (!clinicId || !noteContent.trim()) {
      toast.error('Write the note before saving');
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any).from('counsellor_observations').insert({
      clinic_id: clinicId,
      counsellor_id: staffProfile?.user_id ?? null,
      quotation_id: noteQuotation?.id ?? null,
      patient_id: noteQuotation?.patient_id ?? null,
      observation_type: noteType,
      content: noteContent.trim(),
      follow_up_date: noteFollowUp || null,
    });
    setSaving(false);
    if (error) {
      toast.error('Could not save the note', { description: error.message });
      return;
    }
    toast.success('Observation saved');
    setNoteOpen(false);
    queryClient.invalidateQueries({ queryKey: ['counsellor-observations', clinicId] });
  };

  const resolveObservation = async (id: string) => {
    const { error } = await (supabase as any)
      .from('counsellor_observations')
      .update({ is_resolved: true })
      .eq('id', id);
    if (error) {
      toast.error('Could not update the note', { description: error.message });
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['counsellor-observations', clinicId] });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Counsellor Station</h1>
        <p className="text-sm text-muted-foreground">
          Consultation queue, quotation pipeline, objections and follow-ups.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Open pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold flex items-center gap-1">
              <IndianRupee className="h-5 w-5" />
              {money(pipelineValue).replace('₹', '')}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Converted</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{money(convertedValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Open objections</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{openObjections}</p>
          </CardContent>
        </Card>
      </div>

      <StaffTaskBoard />

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Consultation queue</TabsTrigger>
          <TabsTrigger value="quotations">Quotations</TabsTrigger>
          <TabsTrigger value="notes">Objections & notes</TabsTrigger>
          <TabsTrigger value="follow-ups">Follow-ups</TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="mt-4">
          {branchId ? (
            <TodayPatientQueue branchId={branchId} staffRole="counsellor" />
          ) : (
            <p className="text-sm text-muted-foreground">No branch assigned to your profile yet.</p>
          )}
        </TabsContent>

        <TabsContent value="quotations" className="mt-4 space-y-3">
          <Input
            placeholder="Search by patient or quotation number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />
          <Card>
            <CardContent className="p-0">
              {loadingQuotations ? (
                <div className="p-4 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              ) : filtered.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground text-center">No quotations yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Quotation</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead>Valid until</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((row: any) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">
                          <span className="inline-flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            {row.quotation_number || '—'}
                          </span>
                        </TableCell>
                        <TableCell>{row.patient?.full_name || '—'}</TableCell>
                        <TableCell>{quotationBadge(row.status)}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(row.total_amount)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {row.valid_until ? format(new Date(row.valid_until), 'dd MMM yyyy') : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => openNoteDialog(row)}>
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            Note
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes" className="mt-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Objections & observations
              </CardTitle>
              <Button size="sm" onClick={() => openNoteDialog(null)}>
                <Plus className="h-4 w-4 mr-1" />
                New note
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingObs ? (
                <Skeleton className="h-4 w-1/2" />
              ) : observations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No notes recorded yet.</p>
              ) : (
                observations.map((o: any) => (
                  <div key={o.id} className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{o.observation_type}</Badge>
                        {o.is_resolved && (
                          <span className="text-xs text-emerald-600 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> resolved
                          </span>
                        )}
                      </div>
                      <p className="text-sm mt-1">{o.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(o.created_at), 'dd MMM yyyy')}
                        {o.follow_up_date ? ` · follow up ${format(new Date(o.follow_up_date), 'dd MMM')}` : ''}
                      </p>
                    </div>
                    {!o.is_resolved && (
                      <Button size="sm" variant="ghost" onClick={() => resolveObservation(o.id)}>
                        Resolve
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="follow-ups" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarClock className="h-4 w-4" />
                Scheduled follow-ups
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingFollowUps ? (
                <Skeleton className="h-4 w-1/2" />
              ) : followUps.length === 0 ? (
                <p className="text-sm text-muted-foreground">No follow-ups scheduled.</p>
              ) : (
                followUps.map((f: any) => (
                  <div key={f.id} className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{f.patient?.full_name || 'Patient'}</p>
                      <p className="text-xs text-muted-foreground">
                        {f.follow_up_type || 'follow-up'} ·{' '}
                        {f.scheduled_date ? format(new Date(f.scheduled_date), 'dd MMM yyyy') : '—'}
                      </p>
                      {f.notes && <p className="text-xs text-muted-foreground mt-1">{f.notes}</p>}
                    </div>
                    <Badge variant="outline">{f.status || 'pending'}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {noteQuotation ? `Note on ${noteQuotation.quotation_number || 'quotation'}` : 'New observation'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={noteType} onValueChange={setNoteType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OBSERVATION_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="What did the patient say?"
              />
            </div>
            <div className="space-y-2">
              <Label>Follow up on</Label>
              <Input type="date" value={noteFollowUp} onChange={(e) => setNoteFollowUp(e.target.value)} />
            </div>
            <Button onClick={saveNote} disabled={saving} className="w-full">
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Save observation
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
