import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Eye, ChevronLeft, ChevronRight, Download, Loader2, Save, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MASTER_KINDS, MASTER_LABELS, validateMaster, importSelection, type MasterKind, type StandardMaster } from './model';
import { StandardMasterEditor } from './StandardMasterEditor';

export function StandardMastersLibrary({ clinicId, onImported }: { clinicId?: string; onImported?: () => void }) {
  const admin = !clinicId;
  const qc = useQueryClient();
  const [kind, setKind] = useState<MasterKind>('procedure');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [doctor, setDoctor] = useState('');
  const [editing, setEditing] = useState<StandardMaster | null>(null);
  const [preview, setPreview] = useState<StandardMaster | null>(null);
  const [busy, setBusy] = useState(false);
  const key = ['standard-clinic-masters', clinicId ?? 'admin'];
  useEffect(() => { setPage(1); }, [kind, search, status]);
  useEffect(() => { setSelected([]); setDoctor(''); }, [clinicId]);
  const catalog = useQuery({ queryKey: key, queryFn: async () => {
    let q = supabase.from('standard_clinic_masters').select('*').order('name').limit(1000);
    if (!admin) q = q.eq('is_published', true);
    const { data, error } = await q; if (error) throw error;
    return (data ?? []) as unknown as StandardMaster[];
  } });
  const { data: doctors = [] } = useQuery({ queryKey: ['standard-import-doctors', clinicId], enabled: !!clinicId, queryFn: async () => {
    if (!clinicId) return [];
    const { data, error } = await supabase.from('doctor_profiles').select('user_id, profiles!doctor_profiles_user_id_fkey(full_name)').eq('clinic_id', clinicId); if (error) throw error;
    return (data ?? []).map(d => ({ id: d.user_id, name: (d.profiles as unknown as { full_name: string } | null)?.full_name ?? 'Doctor' }));
  } });
  const rows = catalog.data ?? [];
  const procedures = rows.filter(r => r.kind === 'procedure');
  const filtered = rows.filter(r => r.kind === kind && `${r.name} ${r.category}`.toLowerCase().includes(search.toLowerCase()) && (status === 'all' || r.is_published === (status === 'published')));
  const visible = filtered.slice((page - 1) * 15, page * 15);
  const toggle = (id: string) => setSelected(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['standard-clinic-masters'] });
  const save = async () => {
    if (!editing) return;
    const problem = validateMaster(editing); if (problem) return toast.error(problem);
    setBusy(true);
    const payload = { name: editing.name.trim(), category: editing.category.trim(), kind: editing.kind, procedure_id: editing.procedure_id, content: editing.content as unknown as import('@/integrations/supabase/types').Json, is_published: editing.is_published };
    const result = editing.id ? await supabase.from('standard_clinic_masters').update(payload).eq('id', editing.id) : await supabase.from('standard_clinic_masters').insert(payload);
    setBusy(false); if (result.error) return toast.error(result.error.message);
    setEditing(null); refresh(); toast.success('Standard master saved');
  };
  const publish = async (ids: string[], value: boolean) => {
    setBusy(true); const { error } = await supabase.from('standard_clinic_masters').update({ is_published: value }).in('id', ids); setBusy(false);
    if (error) return toast.error(error.message); setSelected([]); refresh(); toast.success(value ? 'Selected masters published' : 'Selected masters returned to draft');
  };
  const load = async () => {
    if (!clinicId) return;
    const ids = importSelection(rows, selected);
    if (!ids.length) return;
    if (rows.some(r => ids.includes(r.id) && ['procedure', 'pre', 'post', 'consent', 'intake'].includes(r.kind)) && !doctor) return toast.error('Select the clinic doctor first');
    setBusy(true);
    const { data, error } = await supabase.rpc('seed_clinic_standard_masters', { p_clinic_id: clinicId, p_standard_ids: ids, p_doctor_id: doctor || undefined });
    setBusy(false); if (error) return toast.error(error.message);
    const result = data as { linked: number; skipped: number };
    toast.success(`${result.linked} masters linked; ${result.skipped} existing items preserved`); setSelected([]); onImported?.();
  };

  const seedTurnkeyStarterPack = async () => {
    if (!clinicId) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('provision_turnkey_clinic_starter_pack', {
      p_clinic_id: clinicId,
      p_doctor_id: doctor || undefined,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    const res = data as any;
    toast.success(`Turnkey setup complete! Created ${res.rooms_created ?? 0} rooms, ${res.items_created ?? 0} consumables, ${res.procedures_created ?? 0} procedures & mapped schedules.`);
    refresh();
    onImported?.();
  };
  return <div className="space-y-4 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-heading-lg">{admin ? 'Standard Clinic Masters' : 'Standard clinic library'}</h1>{admin && <Button onClick={() => setEditing({ id: '', kind, name: '', category: 'General', procedure_id: null, is_published: false, revision: 1, content: kind === 'procedure' ? { duration_minutes: 30 } : ['pre', 'post'].includes(kind) ? { offset_days: kind === 'pre' ? 1 : 0, message: '' } : {} })}><Plus className="h-4 w-4 mr-2" />Add master</Button>}</div>
    <div className="overflow-x-auto"><Tabs value={kind} onValueChange={v => setKind(v as MasterKind)}><TabsList className="w-max">{MASTER_KINDS.map(k => <TabsTrigger key={k} value={k}>{MASTER_LABELS[k]} <span className="ml-2 text-muted-foreground">{rows.filter(r => r.kind === k).length}</span></TabsTrigger>)}</TabsList></Tabs></div>
    <div className="flex flex-wrap gap-2"><Input aria-label="Search standard masters" className="sm:max-w-sm" placeholder="Search name or category" value={search} onChange={e => setSearch(e.target.value)} />{admin && <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-40" aria-label="Publication status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem></SelectContent></Select>}
    <Button variant="outline" onClick={() => setSelected(v => [...new Set([...v, ...filtered.map(r => r.id)])])}>Select filtered</Button><Button variant="ghost" onClick={() => setSelected([])}>Clear</Button></div>
    {catalog.isError ? <div role="alert" className="text-destructive">Could not load library. <Button variant="outline" onClick={() => catalog.refetch()}>Retry</Button></div> : catalog.isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <div className="overflow-x-auto border rounded-md"><Table><TableHeader><TableRow><TableHead className="w-12">Pick</TableHead><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Details</TableHead>{kind === 'procedure' && <TableHead>Pricing & SAC</TableHead>}{kind === 'procedure' && <TableHead>Default Room</TableHead>}{admin && <TableHead>Status</TableHead>}<TableHead>Actions</TableHead></TableRow></TableHeader><TableBody>{visible.map(r => <TableRow key={r.id}><TableCell><Checkbox aria-label={`Select ${r.name}`} checked={selected.includes(r.id)} onCheckedChange={() => toggle(r.id)} /></TableCell><TableCell className="min-w-48 font-medium">{r.name}</TableCell><TableCell>{r.category}</TableCell><TableCell className="min-w-48 max-w-xs"><div className="line-clamp-2 whitespace-pre-line">{['pre', 'post'].includes(r.kind) ? `${r.content.offset_days} days ${r.kind === 'pre' ? 'before' : 'after'} · ${r.content.message}` : r.kind === 'procedure' ? `${r.content.duration_minutes ?? 30} mins` : r.content.sections ? `${r.content.sections.length} sections` : r.content.instructions}</div></TableCell>{kind === 'procedure' && <TableCell className="whitespace-nowrap"><div className="font-semibold">{r.content.base_price ? `₹${r.content.base_price.toLocaleString()}` : '₹0'}</div><div className="text-[11px] text-muted-foreground">SAC: {r.content.hsn_sac_code || (r.category === 'Consultation' ? '999312' : '999722')} · {r.content.gst_percent ?? (r.category === 'Consultation' ? 0 : 18)}% GST</div></TableCell>}{kind === 'procedure' && <TableCell className="whitespace-nowrap"><Badge variant="outline" className="text-xs">{r.content.standard_room || (r.category === 'Consultation' ? 'Consultation Room 1 (OPD)' : 'Procedure Room 1 (Treatment)')}</Badge></TableCell>}{admin && <TableCell><Badge variant={r.is_published ? 'default' : 'outline'}>{r.is_published ? 'Published' : 'Draft'}</Badge><span className="block text-xs text-muted-foreground">Revision {r.revision}</span></TableCell>}<TableCell><div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Preview ${r.name}`} onClick={() => setPreview(r)}><Eye className="h-4 w-4" /></Button>{admin && <Button variant="ghost" size="icon" aria-label={`Edit ${r.name}`} onClick={() => setEditing(structuredClone(r))}><Edit className="h-4 w-4" /></Button>}</div></TableCell></TableRow>)}{!visible.length && <TableRow><TableCell colSpan={admin ? (kind === 'procedure' ? 8 : 6) : (kind === 'procedure' ? 7 : 5)} className="text-center py-8 text-muted-foreground">No {MASTER_LABELS[kind].toLowerCase()} available</TableCell></TableRow>}</TableBody></Table></div>}
    <div className="flex items-center justify-between gap-2"><span className="text-sm text-muted-foreground">{filtered.length} records · {selected.length} selected</span><div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button><span className="text-sm">{page} / {Math.max(1, Math.ceil(filtered.length / 15))}</span><Button variant="outline" size="icon" aria-label="Next page" disabled={page * 15 >= filtered.length} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button></div></div>
    {admin ? <div className="flex flex-wrap gap-2"><Button disabled={busy || !selected.length} onClick={() => publish(selected, true)}>Publish selected</Button><Button variant="outline" disabled={busy || !selected.length} onClick={() => publish(selected, false)}>Return selected to draft</Button></div> : <div className="space-y-4 border-t pt-4">
      {/* Turnkey Clinic Starter Pack 1-Click Card */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-semibold text-sm flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary fill-primary" />
            Turnkey Clinic Starter Pack (Instant Day-1 Setup)
          </div>
          <div className="text-xs text-muted-foreground leading-relaxed">
            Automatically creates 2 rooms (Consultation & Treatment), seeds 14 master inventory consumables, provisions 16 benchmark procedures with SAC & GST, maps room/consumable links, and sets 10 AM–7 PM business hours.
          </div>
        </div>
        <Button disabled={busy} onClick={seedTurnkeyStarterPack} className="shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground">
          {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Zap className="h-4 w-4 mr-2" />}
          Provision Turnkey Setup
        </Button>
      </div>

      <div className="space-y-3">
        <Label>Assign selected procedures to clinic doctor</Label>
        <Select value={doctor} onValueChange={setDoctor}><SelectTrigger aria-label="Clinic doctor"><SelectValue placeholder="Select clinic doctor" /></SelectTrigger><SelectContent>{doctors.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select>
        <div className="text-sm text-muted-foreground">Procedures and tests load inactive for pricing and review. Products require formulary approval. Existing clinic content is preserved.</div>
        <Button disabled={busy || !selected.length} onClick={load}>{busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}Load selected into clinic</Button>
      </div>
    </div>}
    <Dialog open={!!editing} onOpenChange={v => { if (!v && !busy) setEditing(null); }}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{editing?.id ? 'Edit' : 'Add'} {MASTER_LABELS[kind]}</DialogTitle><DialogDescription>Review clinical content before publication.</DialogDescription></DialogHeader>{editing && <><StandardMasterEditor row={editing} onChange={setEditing} procedures={procedures} /><div className="flex items-center gap-2"><Switch aria-label="Published" checked={editing.is_published} onCheckedChange={v => setEditing({ ...editing, is_published: v })} /><Label>Published</Label></div></>}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy} onClick={save}><Save className="h-4 w-4 mr-2" />Save master</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={v => { if (!v) setPreview(null); }}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{preview?.name}</DialogTitle></DialogHeader>{preview && <div className="space-y-4"><Badge variant="outline">{preview.category}</Badge>{preview.content.message && <div className="whitespace-pre-wrap leading-relaxed">{preview.content.message}</div>}{preview.content.sections?.map(s => <section key={s.id} className="space-y-2"><h3 className="font-semibold">{s.title}</h3>{s.content && <p className="whitespace-pre-wrap">{s.content}</p>}{s.fields?.map(f => <div key={f.id} className="border-b py-2">{f.label}{f.required ? ' *' : ''}{f.options?.length ? <div className="text-sm text-muted-foreground">{f.options.join(' · ')}</div> : null}</div>)}</section>)}{preview.content.description && <p>{preview.content.description}</p>}{preview.content.instructions && <p>{preview.content.instructions}</p>}</div>}</DialogContent></Dialog>
  </div>;
}
export function StandardMastersImportDialog({ open, onOpenChange, clinicId, onImported }: { open: boolean; onOpenChange: (v: boolean) => void; clinicId: string; onImported: () => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Load standard masters</DialogTitle><DialogDescription>Published Medikno templates</DialogDescription></DialogHeader>{open && <StandardMastersLibrary clinicId={clinicId} onImported={onImported} />}</DialogContent></Dialog>;
}
