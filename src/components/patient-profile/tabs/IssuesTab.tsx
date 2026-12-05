import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }

const OPEN = ['open', 'in_progress', 'pending'];
const PRIORITY: Record<string, 'destructive' | 'default' | 'secondary'> = { urgent: 'destructive', high: 'destructive', medium: 'default', low: 'secondary' };

const IssuesTab: React.FC<Props> = ({ patientId }) => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', message: '', category: 'complaint', priority: 'medium' });
  const key = ['patient-issues-tab', patientId];

  const { data = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data } = await supabase
        .from('support_tickets')
        .select('id, reference_number, subject, message, category, priority, status, created_at, resolved_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      return data || [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!form.subject.trim()) throw new Error('Add a short title');
      const { error } = await supabase.from('support_tickets').insert({
        patient_id: patientId, clinic_id: clinicId || null, user_id: user?.id || null,
        subject: form.subject.trim(), message: form.message.trim() || form.subject.trim(),
        category: form.category, priority: form.priority, status: 'open', source: 'patient_hub',
      } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: key }); setOpen(false); setForm({ subject: '', message: '', category: 'complaint', priority: 'medium' }); toast.success('Issue logged'); },
    onError: (e: any) => toast.error(e.message),
  });

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('support_tickets').update({ status, resolved_at: status === 'resolved' ? new Date().toISOString() : null }).eq('id', id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: key });
  };

  const group = (t: any) => (OPEN.includes(t.status) ? 'open' : 'resolved');
  const ctl = useTabListControls<any>(data, { getSearchText: (t) => `${t.subject} ${t.message} ${t.reference_number || ''}`, getStatus: group, pageSize: 10 });
  const cnt = countBy<any>(data, group);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Issues ({data.length})</h3>
        <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Log Issue</Button>
      </div>

      {(cnt.open || 0) > 0 && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4" /> {cnt.open} open issue{cnt.open > 1 ? 's' : ''} for this patient
        </div>
      )}

      {!!data.length && <TabFilterBar search={ctl.search} onSearch={ctl.setSearch} placeholder="Search issues…" status={ctl.status} onStatus={ctl.setStatus} counts={cnt}
        statusOptions={[{ value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }]} />}

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : !ctl.paginatedData.length ? (
        <Card className="rounded-2xl"><CardContent className="p-8 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No issues logged for this patient.</p>
        </CardContent></Card>
      ) : ctl.paginatedData.map((t: any) => (
        <Card key={t.id} className="rounded-2xl">
          <CardContent className="p-4 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-sm font-medium">{t.subject}</span>
                <Badge variant={PRIORITY[t.priority] || 'secondary'} className="text-xs capitalize">{t.priority}</Badge>
                <Badge variant="outline" className="text-xs capitalize">{t.category?.replace(/_/g, ' ')}</Badge>
              </div>
              <p className="text-sm text-muted-foreground line-clamp-2">{t.message}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {t.reference_number ? `${t.reference_number} · ` : ''}{format(new Date(t.created_at), 'dd MMM yyyy')}
                {t.resolved_at ? ` · Resolved ${format(new Date(t.resolved_at), 'dd MMM yyyy')} (in ${Math.max(0, Math.round((new Date(t.resolved_at).getTime() - new Date(t.created_at).getTime()) / 86400000))} days)` : ` · Open for ${Math.max(0, Math.round((Date.now() - new Date(t.created_at).getTime()) / 86400000))} days`}
              </p>
            </div>
            {group(t) === 'open'
              ? <Button size="sm" variant="outline" onClick={() => setStatus(t.id, 'resolved')}>Mark resolved</Button>
              : <Button size="sm" variant="ghost" onClick={() => setStatus(t.id, 'open')}>Reopen</Button>}
          </CardContent>
        </Card>
      ))}
      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Issue</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
            <div><Label>Details</Label><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Type</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{['complaint', 'billing', 'treatment', 'appointment', 'other'].map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{['low', 'medium', 'high', 'urgent'].map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
                </Select></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => create.mutate()} disabled={create.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default IssuesTab;
