import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { CheckCircle2, AlarmClock, Plus, ListChecks } from 'lucide-react';
import { format, isPast, isToday } from 'date-fns';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useAuth } from '@/contexts/AuthContext';
import { FollowUpCalendar } from '@/components/clinical/FollowUpCalendar';

type Filter = 'pending' | 'today' | 'overdue' | 'done' | 'all';

const FollowUpsManagement: React.FC = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [filter, setFilter] = useState<Filter>('pending');
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [completing, setCompleting] = useState<any | null>(null);
  const [outcome, setOutcome] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newRow, setNewRow] = useState({ patient_id: '', due_date: '', note: '', enquiry_id: '' });

  const { data: enquiries = [] } = useQuery({
    queryKey: ['open-enquiries-for-followup', clinicId],
    enabled: !!clinicId && addOpen,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('patient_enquiries')
        .select('id, full_name, phone, status, converted_patient_id')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['followups', clinicId, filter],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      let q = supabase
        .from('patient_followups')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('due_date', { ascending: true });

      if (filter === 'pending') q = q.eq('status', 'pending');
      if (filter === 'done') q = q.eq('status', 'done');
      if (filter === 'today') q = q.eq('status', 'pending').eq('due_date', format(new Date(), 'yyyy-MM-dd'));
      if (filter === 'overdue') q = q.eq('status', 'pending').lt('due_date', format(new Date(), 'yyyy-MM-dd'));

      const { data, error } = await q;
      if (error) throw error;

      const ids = Array.from(new Set((data || []).map((r: any) => r.patient_id)));
      if (ids.length === 0) return data || [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, phone')
        .in('id', ids);
      const map = new Map((profiles || []).map((p: any) => [p.id, p]));
      return (data || []).map((r: any) => ({ ...r, patient: map.get(r.patient_id) }));
    },
  });

  const completeMut = useMutation({
    mutationFn: async () => {
      if (!completing || !clinicId) throw new Error('Choose a follow-up');
      const { error } = await supabase
        .from('patient_followups')
        .update({
          status: 'done',
          outcome,
          completed_at: new Date().toISOString(),
          completed_by: user?.id || null,
        })
        .eq('clinic_id', clinicId)
        .eq('id', completing.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['followups'] });
      setCompleting(null); setOutcome('');
      toast.success('Marked as done');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const skipMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('patient_followups').update({ status: 'skipped', completed_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['followups'] }); toast.success('Skipped'); },
  });

  const addMut = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Clinic context missing');
      if (!newRow.patient_id || !newRow.due_date) throw new Error('Patient ID and due date required');
      const { error } = await (supabase.from('patient_followups') as any).insert({
        clinic_id: clinicId,
        patient_id: newRow.patient_id,
        due_date: newRow.due_date,
        note: newRow.note || null,
        source: newRow.enquiry_id ? 'enquiry' : 'manual',
        enquiry_id: newRow.enquiry_id || null,
        assigned_to: user?.id || null,
        created_by: user?.id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['followups'] });
      setAddOpen(false); setNewRow({ patient_id: '', due_date: '', note: '', enquiry_id: '' });
      toast.success('Follow-up added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <Tabs value={view} onValueChange={v => setView(v as 'calendar' | 'list')}>
        <TabsList><TabsTrigger value="calendar">Calendar</TabsTrigger><TabsTrigger value="list">List</TabsTrigger></TabsList>
      </Tabs>
      {view === 'calendar' && clinicId && <FollowUpCalendar clinicId={clinicId} />}
      {view === 'list' && <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <ListChecks className="h-5 w-5 text-primary" /> Patient Follow-ups
          </CardTitle>
          <Button size="sm" className="gap-1.5" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add Follow-up
          </Button>
        </CardHeader>
        <CardContent>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="today">Today</TabsTrigger>
              <TabsTrigger value="overdue">Overdue</TabsTrigger>
              <TabsTrigger value="done">Done</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="mt-4 space-y-2">
            {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!isLoading && rows.length === 0 && (
              <p className="text-sm text-muted-foreground p-4 text-center">No follow-ups.</p>
            )}
            {rows.map((r: any) => {
              const due = new Date(r.due_date);
              const overdue = r.status === 'pending' && isPast(due) && !isToday(due);
              return (
                <div key={r.id} className={`p-3 rounded-lg border ${overdue ? 'border-scoring-poor/40 bg-scoring-poor/5' : 'bg-card'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{r.patient?.full_name || 'Patient'}</span>
                        <Badge variant="outline" className="text-[10px] capitalize">{r.source}</Badge>
                        <Badge variant={r.status === 'done' ? 'default' : overdue ? 'destructive' : 'secondary'} className="text-[10px] capitalize gap-1">
                          {r.status === 'done' ? <CheckCircle2 className="h-3 w-3" /> : <AlarmClock className="h-3 w-3" />}
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Due {format(due, 'dd MMM yyyy')}
                        {r.patient?.phone && ` · ${r.patient.phone}`}
                      </p>
                      {r.note && <p className="text-xs mt-1.5">{r.note}</p>}
                      {r.outcome && <p className="text-xs mt-1.5 text-scoring-excellent">✓ {r.outcome}</p>}
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => { setCompleting(r); setOutcome(''); }}>Done</Button>
                        <Button size="sm" variant="ghost" onClick={() => skipMut.mutate(r.id)}>Skip</Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>}

      <Dialog open={!!completing} onOpenChange={(o) => !o && setCompleting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mark Follow-up Done</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Outcome / Notes</Label>
            <Textarea value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="What was the outcome?" rows={3} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCompleting(null)}>Cancel</Button>
            <Button onClick={() => completeMut.mutate()} disabled={completeMut.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Follow-up</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Link to Enquiry (optional)</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={newRow.enquiry_id}
                onChange={(e) => {
                  const enq = enquiries.find((x: any) => x.id === e.target.value);
                  setNewRow({
                    ...newRow,
                    enquiry_id: e.target.value,
                    patient_id: enq?.converted_patient_id || newRow.patient_id,
                  });
                }}
              >
                <option value="">— None —</option>
                {enquiries.map((e: any) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} {e.phone ? `· ${e.phone}` : ''} ({e.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Patient ID</Label>
              <Input value={newRow.patient_id} onChange={(e) => setNewRow({ ...newRow, patient_id: e.target.value })} placeholder="UUID — paste from patient profile URL" />
            </div>
            <div>
              <Label>Due Date</Label>
              <Input type="date" value={newRow.due_date} onChange={(e) => setNewRow({ ...newRow, due_date: e.target.value })} />
            </div>
            <div>
              <Label>Note</Label>
              <Textarea value={newRow.note} onChange={(e) => setNewRow({ ...newRow, note: e.target.value })} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={() => addMut.mutate()} disabled={addMut.isPending}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FollowUpsManagement;
