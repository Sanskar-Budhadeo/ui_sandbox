import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Plus, Users, UserCheck, UserX, Clock, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const STATUS_OPTIONS = ['screening', 'enrolled', 'active', 'completed', 'withdrawn', 'screen_failed'] as const;
const FITZPATRICK_TYPES = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;

const statusVariant = (s: string) => {
  switch (s) {
    case 'active': return 'default';
    case 'enrolled': return 'secondary';
    case 'completed': return 'outline';
    case 'withdrawn':
    case 'screen_failed': return 'destructive';
    default: return 'outline';
  }
};

interface SubjectForm {
  subject_code: string;
  site_name: string;
  status: string;
  consent_date: string;
  consent_version: string;
  age: string;
  gender: string;
  fitzpatrick_type: string;
  inclusion_criteria_met: boolean;
  exclusion_criteria_met: boolean;
  notes: string;
}

const emptyForm: SubjectForm = {
  subject_code: '',
  site_name: 'Primary Site',
  status: 'screening',
  consent_date: '',
  consent_version: 'v1.0',
  age: '',
  gender: '',
  fitzpatrick_type: '',
  inclusion_criteria_met: false,
  exclusion_criteria_met: false,
  notes: '',
};

export default function ClinicTrialSubjects() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SubjectForm>(emptyForm);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ['clinic-trial-subjects', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinical_trial_subjects')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const addSubject = useMutation({
    mutationFn: async (f: SubjectForm) => {
      if (!clinicId) throw new Error('No clinic');
      const { error } = await supabase.from('clinical_trial_subjects').insert({
        clinic_id: clinicId,
        subject_code: f.subject_code.trim(),
        site_name: f.site_name,
        status: f.status,
        consent_date: f.consent_date || null,
        consent_version: f.consent_version || null,
        age: f.age ? parseInt(f.age) : null,
        gender: f.gender || null,
        fitzpatrick_type: f.fitzpatrick_type || null,
        inclusion_criteria_met: f.inclusion_criteria_met,
        exclusion_criteria_met: f.exclusion_criteria_met,
        notes: f.notes || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-trial-subjects'] });
      toast.success('Subject enrolled');
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = subjects.filter((s: any) => {
    const matchSearch = !search || s.subject_code?.toLowerCase().includes(search.toLowerCase()) || s.site_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || s.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const stats = {
    total: subjects.length,
    active: subjects.filter((s: any) => s.status === 'active').length,
    completed: subjects.filter((s: any) => s.status === 'completed').length,
    withdrawn: subjects.filter((s: any) => ['withdrawn', 'screen_failed'].includes(s.status)).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Trial Subjects</h1>
          <p className="text-muted-foreground">Manage enrolled subjects for your clinic's trials</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Enroll Subject</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Enroll New Subject</DialogTitle></DialogHeader>
            <div className="grid gap-3 max-h-[60vh] overflow-y-auto">
              <div><Label>Subject Code *</Label><Input value={form.subject_code} onChange={e => setForm(p => ({ ...p, subject_code: e.target.value }))} placeholder="e.g. MK-001" /></div>
              <div><Label>Site Name</Label><Input value={form.site_name} onChange={e => setForm(p => ({ ...p, site_name: e.target.value }))} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Age</Label><Input type="number" value={form.age} onChange={e => setForm(p => ({ ...p, age: e.target.value }))} /></div>
                <div><Label>Gender</Label>
                  <Select value={form.gender} onValueChange={v => setForm(p => ({ ...p, gender: v }))}><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger><SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select>
                </div>
              </div>
              <div><Label>Fitzpatrick Type</Label>
                <Select value={form.fitzpatrick_type} onValueChange={v => setForm(p => ({ ...p, fitzpatrick_type: v }))}><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{FITZPATRICK_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select>
              </div>
              <div><Label>Consent Date</Label><Input type="date" value={form.consent_date} onChange={e => setForm(p => ({ ...p, consent_date: e.target.value }))} /></div>
              <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>
              <Button onClick={() => addSubject.mutate(form)} disabled={!form.subject_code.trim() || addSubject.isPending}>
                {addSubject.isPending ? 'Enrolling...' : 'Enroll Subject'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4 text-center"><Users className="h-4 w-4 mx-auto mb-1" /><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><UserCheck className="h-4 w-4 mx-auto mb-1 text-scoring-excellent" /><p className="text-2xl font-bold">{stats.active}</p><p className="text-xs text-muted-foreground">Active</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><Clock className="h-4 w-4 mx-auto mb-1" /><p className="text-2xl font-bold">{stats.completed}</p><p className="text-xs text-muted-foreground">Completed</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><UserX className="h-4 w-4 mx-auto mb-1 text-destructive" /><p className="text-2xl font-bold">{stats.withdrawn}</p><p className="text-xs text-muted-foreground">Withdrawn</p></CardContent></Card>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search subjects..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Age/Gender</TableHead>
                <TableHead>Fitzpatrick</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No subjects</TableCell></TableRow>
              ) : filtered.map((s: any) => (
                <TableRow key={s.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/clinic-admin/clinical-trials/ecrf/${s.id}`)}>
                  <TableCell className="font-mono font-medium">{s.subject_code}</TableCell>
                  <TableCell>{s.site_name}</TableCell>
                  <TableCell><Badge variant={statusVariant(s.status)}>{s.status}</Badge></TableCell>
                  <TableCell>{s.age || '—'} / {s.gender || '—'}</TableCell>
                  <TableCell>{s.fitzpatrick_type || '—'}</TableCell>
                  <TableCell>{new Date(s.enrollment_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); navigate(`/clinic-admin/clinical-trials/ecrf/${s.id}`); }}>
                      Open eCRF
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
