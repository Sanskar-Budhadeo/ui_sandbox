import { ProcedureContentBulkDialog } from '@/clinic-admin/components/procedure-bulk/ProcedureContentBulkDialog';
import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { FileSignature, Plus, Search, Eye, Trash2, Loader2, ShieldCheck, Link2 } from 'lucide-react';

/**
 * Clinic-level consent template library.
 *
 * Until now consent templates could only be created from inside a single
 * procedure. This screen is the clinic-wide manager: see every template, link
 * or unlink it from a procedure, edit the body, toggle it live, retire it.
 */

type SignatureRequirements = {
  patient?: boolean;
  doctor?: boolean;
  witness?: boolean;
};

interface TemplateRow {
  id: string;
  template_name: string;
  template_description: string | null;
  template_content: any;
  procedure_id: string | null;
  requires_witness: boolean | null;
  signature_requirements: any;
  is_active: boolean | null;
  version: number | null;
  updated_at: string;
}

const UNLINKED = '__none__';

/** Templates are stored as `{ sections: [{ title, content }] }` — flatten for editing. */
const contentToText = (tc: any): string => {
  const sections = tc?.sections;
  if (Array.isArray(sections)) {
    return sections
      .map((s: any) => `## ${s.title || ''}\n${s.content || ''}`)
      .join('\n\n')
      .trim();
  }
  if (typeof tc === 'string') return tc;
  return tc?.body || '';
};

const textToContent = (text: string) => {
  const blocks = text.split(/\n(?=##\s)/g).map((b) => b.trim()).filter(Boolean);
  const sections = blocks.map((block) => {
    const [first, ...rest] = block.split('\n');
    const isHeading = first.startsWith('##');
    return {
      title: isHeading ? first.replace(/^##\s*/, '').trim() : 'Consent',
      content: (isHeading ? rest.join('\n') : block).trim(),
    };
  });
  return { sections: sections.length ? sections : [{ title: 'Consent', content: text.trim() }] };
};

const sigLabel = (sig: SignatureRequirements, requiresWitness: boolean | null) => {
  const parts: string[] = [];
  if (sig?.patient !== false) parts.push('Patient');
  if (sig?.doctor) parts.push('Doctor');
  if (sig?.witness || requiresWitness) parts.push('Witness');
  return parts.join(' + ') || 'None';
};

export default function ConsentTemplateLibrary() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [bulkOpen, setBulkOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<'active' | 'inactive' | 'all'>('active');
  const [editing, setEditing] = useState<TemplateRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<TemplateRow | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('');
  const [procedureId, setProcedureId] = useState<string>(UNLINKED);
  const [sigPatient, setSigPatient] = useState(true);
  const [sigDoctor, setSigDoctor] = useState(false);
  const [sigWitness, setSigWitness] = useState(false);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['clinic-consent-template-library', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('consent_templates')
        .select('id, template_name, template_description, template_content, procedure_id, requires_witness, signature_requirements, is_active, version, updated_at')
        .eq('clinic_id', clinicId!)
        .order('template_name');
      if (error) throw error;
      return (data || []) as TemplateRow[];
    },
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['clinic-procedures-for-consent', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return (data || []) as { id: string; procedure_name: string }[];
    },
  });

  const procedureName = (id: string | null) =>
    procedures.find((p) => p.id === id)?.procedure_name || null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (statusTab === 'active' && t.is_active === false) return false;
      if (statusTab === 'inactive' && t.is_active !== false) return false;
      if (!q) return true;
      return (
        t.template_name.toLowerCase().includes(q) ||
        (t.template_description || '').toLowerCase().includes(q) ||
        (procedureName(t.procedure_id) || '').toLowerCase().includes(q)
      );
    });
  }, [templates, search, statusTab, procedures]);

  const { paginatedData, currentPage, pageSize, totalItems, setCurrentPage, setPageSize } = useTablePagination(filtered, 10);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setBody('## Procedure\nDescribe the procedure in plain language.\n\n## Risks\nList the material risks.\n\n## Consent\nI confirm that I understand and consent to the above.');
    setProcedureId(UNLINKED);
    setSigPatient(true);
    setSigDoctor(false);
    setSigWitness(false);
    setCreating(true);
  };

  const openEdit = (t: TemplateRow) => {
    const sig = (t.signature_requirements || {}) as SignatureRequirements;
    setEditing(t);
    setName(t.template_name);
    setDescription(t.template_description || '');
    setBody(contentToText(t.template_content));
    setProcedureId(t.procedure_id || UNLINKED);
    setSigPatient(sig.patient !== false);
    setSigDoctor(!!sig.doctor);
    setSigWitness(!!sig.witness || !!t.requires_witness);
    setCreating(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic in context');
      const payload = {
        clinic_id: clinicId,
        template_name: name.trim(),
        template_description: description.trim() || null,
        template_content: textToContent(body),
        procedure_id: procedureId === UNLINKED ? null : procedureId,
        requires_witness: sigWitness,
        signature_requirements: { patient: sigPatient, doctor: sigDoctor, witness: sigWitness },
        is_active: editing ? editing.is_active ?? true : true,
      };
      if (editing) {
        const { error } = await supabase
          .from('consent_templates')
          .update({ ...payload, version: (editing.version || 1) + 1 })
          .eq('id', editing.id).eq('clinic_id', clinicId).select('id').single();
        if (error) throw error;
      } else {
        const { error } = await supabase.from('consent_templates').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast({ title: editing ? 'Template updated' : 'Template created' });
      queryClient.invalidateQueries({ queryKey: ['clinic-consent-template-library'] });
      setCreating(false);
      setEditing(null);
    },
    onError: (e: any) => toast({ title: 'Could not save', description: e.message, variant: 'destructive' }),
  });

  const toggleMutation = useMutation({
    mutationFn: async (t: TemplateRow) => {
      if (!clinicId) throw new Error("Select a clinic");
      const { error } = await supabase
        .from('consent_templates')
        .update({ is_active: !(t.is_active ?? true) })
        .eq('id', t.id).eq('clinic_id', clinicId).select('id').single();
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clinic-consent-template-library'] }),
    onError: (e: any) => toast({ title: 'Could not update', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string): Promise<'deleted' | 'archived'> => {
      if (!clinicId) throw new Error('Select a clinic');
      // KAN-65: Always perform soft deletion so existing signed patient consents
      // referencing template_id via foreign key are never violated.
      const { data, error } = await supabase
        .from('consent_templates')
        .update({ is_active: false })
        .eq('id', id).eq('clinic_id', clinicId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("You don't have permission to remove this form. Ask the clinic owner.");
      }
      return 'archived';
    },
    onSuccess: (result, id) => {
      queryClient.setQueryData(['clinic-consent-template-library', clinicId], (old: any) =>
        result === 'archived'
          ? (old || []).map((t: any) => (t.id === id ? { ...t, is_active: false } : t))
          : (old || []).filter((t: any) => t.id !== id));
      toast(result === 'archived'
        ? { title: 'Template archived', description: 'Patients have already signed this form, so it was moved to Inactive instead of deleted.' }
        : { title: 'Template deleted' });
      queryClient.invalidateQueries({ queryKey: ['clinic-consent-template-library'] });
      // KAN-65: drop the form from every other consent list too.
      queryClient.invalidateQueries({ predicate: (q) => /consent/i.test(String(q.queryKey?.[0] ?? '')) });
    },
    onError: (e: any) => toast({ title: 'Could not delete', description: e.message, variant: 'destructive' }),
  });

  const activeCount = templates.filter((t) => t.is_active !== false).length;
  const linkedCount = templates.filter((t) => !!t.procedure_id).length;

  return (
    <div className="space-y-4">
      <ProcedureContentBulkDialog open={bulkOpen} onClose={() => setBulkOpen(false)} clinicId={clinicId ?? null} kinds={['consent']} title="Bulk consent forms" />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="min-w-0">
          <h1 className="sr-only">
            <FileSignature className="h-6 w-6 text-primary" /> Consent Templates
          </h1>
          <p className="text-xs text-stone-600">
            One library for every consent form in the clinic — link them to procedures so they auto-generate at booking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="border-stone-200 bg-white" onClick={() => setBulkOpen(true)}>Bulk upload consent forms (Excel)</Button>
          <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1.5" /> New template
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardContent className="p-4">
            <p className="text-xs text-stone-600 uppercase tracking-wide">Templates</p>
            <p className="text-2xl font-semibold text-slate-900 mt-0.5">{templates.length}</p>
          </CardContent>
        </Card>
        <Card className="border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardContent className="p-4">
            <p className="text-xs text-stone-600 uppercase tracking-wide">Live</p>
            <p className="text-2xl font-semibold text-emerald-700 mt-0.5">{activeCount}</p>
          </CardContent>
        </Card>
        <Card className="border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardContent className="p-4">
            <p className="text-xs text-stone-600 uppercase tracking-wide">Linked to a procedure</p>
            <p className="text-2xl font-semibold text-slate-900 mt-0.5">{linkedCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Library</CardTitle>
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as typeof statusTab)}>
              <TabsList>
                <TabsTrigger value="active">Live</TabsTrigger>
                <TabsTrigger value="inactive">Retired</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                placeholder="Search templates or procedures"
                className="h-10 pl-8 w-64"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading templates…
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              No consent templates yet. Create one to start capturing signatures digitally.
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Template</TableHead>
                    <TableHead>Procedure</TableHead>
                    <TableHead>Signatures</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Live</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedData.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <button className="text-left" onClick={() => openEdit(t)}>
                          <p className="font-medium">{t.template_name}</p>
                          {t.template_description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">{t.template_description}</p>
                          )}
                        </button>
                      </TableCell>
                      <TableCell>
                        {t.procedure_id ? (
                          <Badge variant="outline" className="gap-1">
                            <Link2 className="h-3 w-3" /> {procedureName(t.procedure_id) || 'Linked'}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Unlinked</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                          {sigLabel((t.signature_requirements || {}) as SignatureRequirements, t.requires_witness)}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">v{t.version || 1}</TableCell>
                      <TableCell>
                        <Switch
                          checked={t.is_active !== false}
                          onCheckedChange={() => toggleMutation.mutate(t)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setPreview(t)} title="Preview">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Delete"
                            onClick={() => {
                              if (confirm(`Delete "${t.template_name}"? Signed consents already captured are not affected.`)) {
                                deleteMutation.mutate(t.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / edit */}
      <Dialog open={creating} onOpenChange={(o) => { if (!o) { setCreating(false); setEditing(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit consent template' : 'New consent template'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Template name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Laser Hair Reduction Consent" className="h-10" />
            </div>
            <div className="space-y-2">
              <Label>Short description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Where and when this form is used" className="h-10" />
            </div>
            <div className="space-y-2">
              <Label>Linked procedure</Label>
              <Select value={procedureId} onValueChange={setProcedureId}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Not linked" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNLINKED}>Not linked (general consent)</SelectItem>
                  {procedures.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Consent body</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={12}
                className="font-mono text-sm"
                placeholder="Use ## Heading lines to split the form into sections"
              />
              <p className="text-xs text-muted-foreground">Lines starting with ## become section headings on the signed form.</p>
            </div>
            <div className="space-y-2">
              <Label>Signatures required</Label>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={sigPatient} onCheckedChange={(v) => setSigPatient(!!v)} /> Patient
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={sigDoctor} onCheckedChange={(v) => setSigDoctor(!!v)} /> Doctor
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={sigWitness} onCheckedChange={(v) => setSigWitness(!!v)} /> Witness
                </label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!name.trim() || !body.trim() || saveMutation.isPending}
            >
              {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing ? 'Save changes' : 'Create template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{preview?.template_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {(preview?.template_content?.sections || []).map((s: any, i: number) => (
              <div key={i}>
                <h3 className="font-semibold text-sm">{s.title}</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{s.content}</p>
              </div>
            ))}
            {!preview?.template_content?.sections && (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{contentToText(preview?.template_content)}</p>
            )}
            <div className="border-t border-border pt-3 text-xs text-muted-foreground">
              Signatures: {sigLabel((preview?.signature_requirements || {}) as SignatureRequirements, preview?.requires_witness ?? null)}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
