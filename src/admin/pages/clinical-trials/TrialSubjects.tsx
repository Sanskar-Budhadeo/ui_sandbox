import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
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
import { ExportDataButton } from '@/admin/components/ExportDataButton';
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

export default function TrialSubjects() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SubjectForm>(emptyForm);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ['clinical-trial-subjects'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_subjects')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addSubject = useMutation({
    mutationFn: async (f: SubjectForm) => {
      const { error } = await supabase.from('clinical_trial_subjects').insert({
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
      queryClient.invalidateQueries({ queryKey: ['clinical-trial-subjects'] });
      toast.success('Subject enrolled successfully');
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: any) => toast.error(e.message || 'Failed to enroll subject'),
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

  const exportColumns = [
    { key: 'subject_code' as const, label: 'Subject Code' },
    { key: 'site_name' as const, label: 'Site' },
    { key: 'status' as const, label: 'Status' },
    { key: 'enrollment_date' as const, label: 'Enrollment Date' },
    { key: 'consent_date' as const, label: 'Consent Date' },
    { key: 'age' as const, label: 'Age' },
    { key: 'gender' as const, label: 'Gender' },
    { key: 'fitzpatrick_type' as const, label: 'Fitzpatrick Type' },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4 flex items-center gap-3"><Users className="h-8 w-8 text-muted-foreground" /><div><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total Subjects</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><UserCheck className="h-8 w-8 text-scoring-excellent" /><div><p className="text-2xl font-bold">{stats.active}</p><p className="text-xs text-muted-foreground">Active</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><Clock className="h-8 w-8 text-scoring-average" /><div><p className="text-2xl font-bold">{stats.completed}</p><p className="text-xs text-muted-foreground">Completed</p></div></CardContent></Card>
        <Card><CardContent className="pt-4 flex items-center gap-3"><UserX className="h-8 w-8 text-scoring-poor" /><div><p className="text-2xl font-bold">{stats.withdrawn}</p><p className="text-xs text-muted-foreground">Withdrawn/Failed</p></div></CardContent></Card>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2 items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search subjects..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <ExportDataButton data={filtered} filename="trial-subjects" columns={exportColumns} />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Enroll Subject</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Enroll New Subject</DialogTitle></DialogHeader>
              <form onSubmit={e => { e.preventDefault(); addSubject.mutate(form); }} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Subject Code *</Label><Input required value={form.subject_code} onChange={e => setForm(f => ({ ...f, subject_code: e.target.value }))} placeholder="CT-001" /></div>
                  <div><Label>Site</Label><Input value={form.site_name} onChange={e => setForm(f => ({ ...f, site_name: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Status</Label>
                    <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Consent Date</Label><Input type="date" value={form.consent_date} onChange={e => setForm(f => ({ ...f, consent_date: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div><Label>Age</Label><Input type="number" min={0} max={120} value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} /></div>
                  <div><Label>Gender</Label>
                    <Select value={form.gender} onValueChange={v => setForm(f => ({ ...f, gender: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Fitzpatrick</Label>
                    <Select value={form.fitzpatrick_type} onValueChange={v => setForm(f => ({ ...f, fitzpatrick_type: v }))}>
                      <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
                      <SelectContent>{FITZPATRICK_TYPES.map(t => <SelectItem key={t} value={t}>Type {t}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.inclusion_criteria_met} onChange={e => setForm(f => ({ ...f, inclusion_criteria_met: e.target.checked }))} />
                    Inclusion criteria met
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.exclusion_criteria_met} onChange={e => setForm(f => ({ ...f, exclusion_criteria_met: e.target.checked }))} />
                    Exclusion criteria checked
                  </label>
                </div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></div>
                <Button type="submit" className="w-full" disabled={addSubject.isPending}>
                  {addSubject.isPending ? 'Enrolling...' : 'Enroll Subject'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardHeader><CardTitle>Enrolled Subjects ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject Code</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Age / Gender</TableHead>
                <TableHead>Fitzpatrick</TableHead>
                <TableHead>Consent Date</TableHead>
                <TableHead>Enrolled</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No subjects found</TableCell></TableRow>
              ) : filtered.map((s: any) => (
                <TableRow key={s.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/admin/clinical-trials/ecrf/${s.id}`)}>
                  <TableCell className="font-mono font-medium">{s.subject_code}</TableCell>
                  <TableCell>{s.site_name}</TableCell>
                  <TableCell><Badge variant={statusVariant(s.status)}>{s.status?.replace('_', ' ')}</Badge></TableCell>
                  <TableCell>{s.age ? `${s.age}y` : '—'} {s.gender ? `/ ${s.gender}` : ''}</TableCell>
                  <TableCell>{s.fitzpatrick_type ? `Type ${s.fitzpatrick_type}` : '—'}</TableCell>
                  <TableCell>{s.consent_date || '—'}</TableCell>
                  <TableCell>{new Date(s.enrollment_date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); navigate(`/admin/clinical-trials/ecrf/${s.id}`); }}>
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
