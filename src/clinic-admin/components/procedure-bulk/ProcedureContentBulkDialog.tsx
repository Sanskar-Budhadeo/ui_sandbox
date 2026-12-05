import { useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Download, Upload, Sparkles, Loader2, Wand2 } from 'lucide-react';
import { ALL_KINDS, buildTemplate, parseSheet, type ContentKind, type Existing, type ParsedRow, type SheetProcedure } from './procedureContentSheet';

type Formatted = { intake?: any[]; consent?: any[]; pre?: any[]; post?: any[]; errors: string[] };
const LABEL: Record<ContentKind, string> = { intake: 'Intake form', consent: 'Consent form', pre: 'Pre-care', post: 'Post-care' };

async function loadProcedures(clinicId: string): Promise<SheetProcedure[]> {
  const { data, error } = await supabase.from('clinic_procedures').select('id, procedure_name, procedure_category')
    .eq('clinic_id', clinicId).order('procedure_category').order('procedure_name');
  if (error) throw error;
  return data || [];
}

async function loadExisting(clinicId: string) {
  const ex: Existing = {};
  const rawIntake: Record<string, any[]> = {};
  const put = (id: string | null, k: ContentKind, v: string) => { if (!id || !v) return; ex[id] = ex[id] || {}; ex[id][k] = ex[id][k] ? `${ex[id][k]}\n\n${v}` : v; };
  const [c, f, m] = await Promise.all([
    supabase.from('consent_templates').select('procedure_id, template_content').eq('clinic_id', clinicId).eq('is_active', true).not('procedure_id', 'is', null),
    supabase.from('intake_form_templates').select('procedure_id, sections').eq('clinic_id', clinicId).eq('is_active', true).not('procedure_id', 'is', null),
    supabase.from('procedure_care_messages').select('procedure_id, phase, offset_days, message, sort_order').eq('clinic_id', clinicId).eq('is_active', true).order('offset_days').order('sort_order'),
  ]);
  (c.data || []).forEach((r: any) => put(r.procedure_id, 'consent', (r.template_content?.sections || []).map((s: any) => `${s.title}\n${s.content}`).join('\n\n')));
  (f.data || []).forEach((r: any) => {
    rawIntake[r.procedure_id] = Array.isArray(r.sections) ? r.sections : [];
    put(r.procedure_id, 'intake', (r.sections || []).flatMap((s: any) => {
      if (s.is_declaration) return [`Declaration: ${s.declaration_text || s.title || ''}`];
      return (s.fields || []).map((x: any) => x.label + (x.options?.length ? ` (${x.options.join('/')})` : ''));
    }).join('\n'));
  });
  (m.data || []).forEach((r: any) => {
    put(r.procedure_id, r.phase, r.message);
    const e = ex[r.procedure_id]; const key = r.phase === 'pre' ? 'preDays' : 'postDays';
    e[key] = [...new Set([...(e[key] || []), r.offset_days])];
  });
  return { ex, rawIntake };
}

/** Merges new/updated intake questions into existing template sections without duplicates or repetition. */
export function mergeIntakeSections(existingSections: any[], newSections: any[]): any[] {
  if (!existingSections || !existingSections.length) return newSections || [];
  if (!newSections || !newSections.length) return existingSections || [];

  const merged = JSON.parse(JSON.stringify(existingSections));

  for (const nSec of newSections) {
    if (nSec.is_declaration || nSec.declaration_text || /declaration/i.test(nSec.title)) {
      const declIdx = merged.findIndex((s: any) => s.is_declaration || !!s.declaration_text || /declaration/i.test(s.title));
      if (declIdx >= 0) {
        merged[declIdx] = { ...merged[declIdx], ...nSec, is_declaration: true };
      } else {
        merged.push({ ...nSec, is_declaration: true });
      }
      continue;
    }

    const existingSec = merged.find((s: any) =>
      s.title?.trim().toLowerCase() === nSec.title?.trim().toLowerCase()
    );

    if (existingSec) {
      existingSec.fields = existingSec.fields || [];
      for (const nField of (nSec.fields || [])) {
        const normLabel = nField.label?.trim().toLowerCase();
        const existingFieldIdx = existingSec.fields.findIndex((f: any) =>
          f.label?.trim().toLowerCase() === normLabel
        );
        if (existingFieldIdx >= 0) {
          // Update question in place without repeating
          existingSec.fields[existingFieldIdx] = {
            ...existingSec.fields[existingFieldIdx],
            ...nField,
            id: existingSec.fields[existingFieldIdx].id,
          };
        } else {
          // Append new question
          existingSec.fields.push(nField);
        }
      }
      if (nSec.show_when) existingSec.show_when = nSec.show_when;
    } else {
      merged.push(nSec);
    }
  }

  return merged;
}

export const dayLabel = (kind: 'pre' | 'post', d: number) =>
  kind === 'pre' ? (d === 0 ? 'Same day, before visit' : `${d} day${d > 1 ? 's' : ''} before`) : (d === 0 ? 'Same day, after completion' : `Day ${d} after`);

function Preview({ kind, data, onChange }: { kind: ContentKind; data: any[]; onChange?: (d: any[]) => void }) {
  const set = (i: number, patch: any) => onChange?.(data.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  if (kind === 'pre' || kind === 'post') return (
    <div className="space-y-2">{[...data].map((s, i) => ({ s, i })).sort((a, b) => kind === 'pre' ? b.s.offset_days - a.s.offset_days : a.s.offset_days - b.s.offset_days).map(({ s, i }) => (
      <div key={i} className="rounded-lg bg-accent p-2 text-sm space-y-1">
        <div className="flex items-center gap-2">
          <Input type="number" min={0} max={365} className="h-7 w-16" value={s.offset_days} disabled={!onChange}
            onChange={e => set(i, { offset_days: Math.max(0, Math.min(365, Math.abs(parseInt(e.target.value || '0', 10)))) })} />
          <span className="text-xs text-muted-foreground">{dayLabel(kind, s.offset_days)}</span>
          {onChange && data.length > 1 && <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={() => onChange(data.filter((_, j) => j !== i))}>Remove</Button>}
        </div>
        {onChange ? <Textarea rows={4} value={s.message} onChange={e => set(i, { message: e.target.value })} /> : <div className="whitespace-pre-wrap">{s.message}</div>}
      </div>))}</div>);
  if (kind === 'consent') return (
    <div className="space-y-2 text-sm">{data.map((s, i) => (
      <div key={i}><div className="font-semibold">{s.title}{s.requiresAcknowledgment && ' ☐'}</div>
        {onChange ? <Textarea rows={3} value={s.content} onChange={e => set(i, { content: e.target.value })} /> : <div className="whitespace-pre-wrap text-muted-foreground">{s.content}</div>}</div>))}</div>);
  return (
    <div className="space-y-2 text-sm">{data.map((s, i) => (
      <div key={i}><div className="font-semibold">{s.title}</div>
        <ul className="list-disc pl-5">{(s.fields || []).map((f: any, j: number) => (
          <li key={j}>{f.label}{f.required && ' *'} <span className="text-muted-foreground">({f.type}{f.options?.length ? `: ${f.options.join(' / ')}` : ''})</span></li>))}</ul></div>))}</div>);
}

/** Validates AI output shape so only well-formed content reaches the save step. */
function clean(kind: ContentKind, d: any): any[] | null {
  if (kind === 'pre' || kind === 'post') {
    const s = (d?.steps || []).filter((x: any) => Number.isFinite(Number(x?.offset_days)) && typeof x?.message === 'string' && x.message.trim())
      .map((x: any) => ({ offset_days: Math.max(0, Math.min(365, Math.abs(Math.round(Number(x.offset_days))))), message: x.message.trim() }));
    return s.length ? s : null;
  }
  const secs = (d?.sections || []).filter((x: any) => x && typeof x.title === 'string');
  if (kind === 'consent') {
    const s = secs.filter((x: any) => typeof x.content === 'string' && x.content.trim())
      .map((x: any, i: number) => ({ id: x.id || `c${i + 1}`, title: x.title, content: x.content, requiresAcknowledgment: !!x.requiresAcknowledgment }));
    return s.length ? s : null;
  }
  const s = secs.map((x: any, i: number) => {
    if (x.is_declaration || /declaration/i.test(x.title)) {
      return {
        id: x.id || `s_decl_${i + 1}`,
        title: x.title || 'Patient Declaration',
        is_declaration: true,
        declaration_text: x.declaration_text || x.content || x.title,
        signature_required: x.signature_required !== false,
        fields: [],
      };
    }
    return {
      id: x.id || `s${i + 1}`,
      title: x.title,
      fields: (x.fields || []).filter((f: any) => typeof f?.label === 'string' && f.label.trim()).map((f: any, j: number) => ({
        id: f.id || `f${i + 1}_${j + 1}`,
        label: f.label,
        type: ['text', 'textarea', 'radio', 'checkbox', 'number', 'select', 'scale'].includes(f.type) ? f.type : 'text',
        required: !!f.required,
        ...(Array.isArray(f.options) && f.options.length ? { options: f.options.map(String) } : {}),
        ...(f.followup_if ? { followup_if: f.followup_if } : {}),
        ...(f.show_when ? { show_when: f.show_when } : {}),
      })),
    };
  }).filter((x: any) => x.is_declaration || x.fields?.length);
  return s.length ? s : null;
}

export function ProcedureContentBulkDialog({ open, onClose, clinicId, kinds = ALL_KINDS, title = 'Bulk forms & care messages' }: { open: boolean; onClose: () => void; clinicId: string | null; kinds?: ContentKind[]; title?: string }) {
  const KINDS = kinds;
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fmt, setFmt] = useState<Record<string, Formatted>>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState(0);
  const [edit, setEdit] = useState<{ pid: string; kind: ContentKind; text: string } | null>(null);
  const [rawIntakeMap, setRawIntakeMap] = useState<Record<string, any[]>>({});

  const [genMode, setGenMode] = useState(false);
  const [instructions, setInstructions] = useState('');
  const reset = () => { setRows([]); setFmt({}); setPicked(new Set()); setProgress(0); };

  const download = async () => {
    if (!clinicId) return;
    setBusy('download');
    try {
      const [procs, { ex, rawIntake }] = await Promise.all([loadProcedures(clinicId), loadExisting(clinicId)]);
      setRawIntakeMap(rawIntake);
      XLSX.writeFile(buildTemplate(procs, ex, KINDS), `procedure-${KINDS.join('-')}.xlsx`);
    } catch (e: any) { toast({ title: 'Download failed', description: e.message, variant: 'destructive' }); }
    setBusy(null);
  };

  const formatItems = async (items: { key: string; kind: ContentKind; procedure: string; text: string; days?: number[]; category?: string }[], onDone: (n: number) => void, mode: 'format' | 'generate' = 'format') => {
    const res: Record<string, { ok: boolean; data?: any; error?: string }> = {};
    for (let i = 0; i < items.length; i += 8) {
      const batch = items.slice(i, i + 8);
      const { data, error } = await supabase.functions.invoke('format-procedure-content', { body: { clinic_id: clinicId, items: batch, mode, ...(mode === 'generate' && instructions.trim() ? { instructions: instructions.trim() } : {}) } });
      if (error || !data?.results) batch.forEach(b => { res[b.key] = { ok: false, error: error?.message || 'Formatting failed' }; });
      else data.results.forEach((r: any) => { res[r.key] = r; });
      onDone(Math.min(items.length, i + 8));
    }
    return res;
  };

  const upload = async (file: File) => {
    if (!clinicId) return;
    reset(); setBusy('format'); setGenMode(false);
    try {
      const [existingRes, wb] = await Promise.all([
        loadExisting(clinicId),
        file.arrayBuffer().then(buf => XLSX.read(buf)),
      ]);
      setRawIntakeMap(existingRes.rawIntake);

      const matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      const parsed = parseSheet(matrix, await loadProcedures(clinicId), KINDS);
      setRows(parsed);
      const items = parsed.filter(r => !r.issue && r.procedure_id).flatMap(r =>
        KINDS.filter(k => r.texts[k]).map(k => ({ key: `${r.procedure_id}|${k}`, kind: k, procedure: r.name, text: r.texts[k]!.slice(0, 12000), ...(k === 'pre' || k === 'post' ? { days: r.days[k] } : {}) })));
      const res = await formatItems(items, n => setProgress(Math.round((n / Math.max(1, items.length)) * 100)));
      const out: Record<string, Formatted> = {};
      items.forEach(it => {
        const [pid, kind] = it.key.split('|') as [string, ContentKind];
        out[pid] = out[pid] || { errors: [] };
        const c = res[it.key]?.ok ? clean(kind, res[it.key].data) : null;
        if (c) out[pid][kind] = c; else out[pid].errors.push(`${LABEL[kind]}: ${res[it.key]?.error || 'could not format'}`);
      });
      setFmt(out);
      setPicked(new Set(Object.entries(out).filter(([, f]) => KINDS.some(k => f[k])).map(([p]) => p)));
    } catch (e: any) { toast({ title: 'Could not read file', description: e.message, variant: 'destructive' }); }
    setBusy(null);
  };

  /** Writes every missing intake/consent/care item with AI in one go, for review before saving. */
  const generateMissing = async () => {
    if (!clinicId) return;
    reset(); setBusy('format'); setGenMode(true);
    try {
      const [procs, { ex, rawIntake }] = await Promise.all([loadProcedures(clinicId), loadExisting(clinicId)]);
      setRawIntakeMap(rawIntake);
      const missing = procs.map((p, i) => ({ p, i, kinds: KINDS.filter(k => !ex[p.id]?.[k]) })).filter(x => x.kinds.length);
      if (!missing.length) { toast({ title: 'Nothing missing', description: 'Every procedure already has this content.' }); setBusy(null); return; }
      setRows(missing.map(({ p, i, kinds }) => ({ rowNo: i + 2, procedure_id: p.id, name: p.procedure_name, texts: Object.fromEntries(kinds.map(k => [k, ''])), days: { pre: [], post: [] } })));
      const items = missing.flatMap(({ p, kinds }) => kinds.map(k => ({ key: `${p.id}|${k}`, kind: k, procedure: p.procedure_name, category: p.procedure_category || undefined, text: '' })));
      const res = await formatItems(items, n => setProgress(Math.round((n / items.length) * 100)), 'generate');
      collect(items, res);
    } catch (e: any) { toast({ title: 'Generation failed', description: e.message, variant: 'destructive' }); }
    setBusy(null);
  };

  const collect = (items: { key: string }[], res: Record<string, { ok: boolean; data?: any; error?: string }>) => {
    const out: Record<string, Formatted> = {};
    items.forEach(it => {
      const [pid, kind] = it.key.split('|') as [string, ContentKind];
      out[pid] = out[pid] || { errors: [] };
      const c = res[it.key]?.ok ? clean(kind, res[it.key].data) : null;
      if (c) out[pid][kind] = c; else out[pid].errors.push(`${LABEL[kind]}: ${res[it.key]?.error || 'could not create'}`);
    });
    setFmt(out);
    setPicked(new Set(Object.entries(out).filter(([, f]) => KINDS.some(k => f[k])).map(([p]) => p)));
  };

  const reformat = async () => {
    if (!edit) return;
    const row = rows.find(r => r.procedure_id === edit.pid);
    setBusy('reformat');
    const res = await formatItems([{ key: 'x', kind: edit.kind, procedure: row?.name || '', text: edit.text, ...(!genMode && row && (edit.kind === 'pre' || edit.kind === 'post') ? { days: row.days[edit.kind] } : {}) }], () => {}, genMode ? 'generate' : 'format');
    const c = res.x?.ok ? clean(edit.kind, res.x.data) : null;
    if (c) {
      setFmt(f => ({ ...f, [edit.pid]: { ...(f[edit.pid] || { errors: [] }), [edit.kind]: c, errors: (f[edit.pid]?.errors || []).filter(e => !e.startsWith(LABEL[edit.kind])) } }));
      setRows(rs => rs.map(r => r.procedure_id === edit.pid ? { ...r, texts: { ...r.texts, [edit.kind]: edit.text } } : r));
      setEdit(null);
    } else toast({ title: 'Could not format', description: res.x?.error, variant: 'destructive' });
    setBusy(null);
  };

  const save = async () => {
    if (!clinicId) return;
    const payload = [...picked].map(pid => {
      const f = fmt[pid];
      const entry: Record<string, any> = { procedure_id: pid };
      KINDS.forEach(k => {
        if (!f?.[k]) return;
        if (k === 'intake') {
          const existing = rawIntakeMap[pid];
          entry.intake = existing?.length ? mergeIntakeSections(existing, f.intake) : f.intake;
        } else {
          entry[k] = f[k];
        }
      });
      return entry;
    });
    setBusy('save');
    const { data, error } = await supabase.rpc('bulk_save_procedure_content' as any, { p_clinic_id: clinicId, p_rows: payload });
    setBusy(null);
    if (error) { toast({ title: 'Save failed', description: error.message, variant: 'destructive' }); return; }
    const d = data as any;
    toast({ title: 'Saved', description: `${d?.saved ?? 0} procedures updated${d?.skipped ? `, ${d.skipped} skipped` : ''}.` });
    reset(); onClose();
  };

  const issues = rows.filter(r => r.issue);
  return (
    <Dialog open={open} onOpenChange={o => { if (!o && !busy) { reset(); onClose(); } }}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Download your procedures, fill {KINDS.map(k => LABEL[k].toLowerCase()).join(', ')}, upload, review the formatted preview, then save.{(KINDS.includes('pre') || KINDS.includes('post')) && ' Blank days: pre-care 1 day before, post-care same day after completion.'}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={download} disabled={!!busy}>{busy === 'download' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}1. Download template</Button>
          <Button asChild variant="outline" disabled={!!busy}>
            <label className="cursor-pointer"><Upload className="h-4 w-4 mr-1" />2. Upload filled file
              <input type="file" accept=".xlsx,.xls" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} /></label>
          </Button>
          <Button variant="secondary" onClick={generateMissing} disabled={!!busy}><Wand2 className="h-4 w-4 mr-1" />Generate all missing with AI</Button>
          <Button onClick={save} disabled={!!busy || !picked.size}>{busy === 'save' && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}3. Save {picked.size || ''} procedures</Button>
        </div>
        <Textarea rows={2} placeholder="Optional instructions for AI generation, e.g. 'Mention sunscreen SPF 50, avoid gym for 48 hours, clinic helpline 98xxxxxx'" value={instructions} onChange={e => setInstructions(e.target.value)} disabled={!!busy} />
        {busy === 'format' && <div className="space-y-1"><div className="flex items-center gap-2 text-sm"><Sparkles className="h-4 w-4 text-primary" />{genMode ? 'Writing missing content with AI…' : 'Formatting with AI…'}</div><Progress value={progress} /></div>}
        {issues.length > 0 && (
          <div className="rounded-md border border-border p-2 text-sm">
            <div className="font-medium mb-1">{issues.length} row(s) skipped</div>
            {issues.slice(0, 20).map(r => <div key={r.rowNo} className="text-muted-foreground">Row {r.rowNo} – {r.name || '(no name)'}: {r.issue}</div>)}
          </div>)}
        {Object.entries(fmt).map(([pid, f]) => {
          const row = rows.find(r => r.procedure_id === pid);
          return (
            <div key={pid} className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox checked={picked.has(pid)} disabled={!KINDS.some(k => f[k])}
                  onCheckedChange={c => setPicked(s => { const n = new Set(s); c ? n.add(pid) : n.delete(pid); return n; })} />
                <span className="font-semibold">{row?.name}</span>
                {f.errors.map(e => <Badge key={e} variant="destructive">{e}</Badge>)}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {KINDS.filter(k => row?.texts[k] !== undefined).map(k => (
                  <div key={k} className="rounded-lg bg-muted p-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium">{LABEL[k]}</span>
                      <Button size="sm" variant="ghost" onClick={() => setEdit({ pid, kind: k, text: row!.texts[k] || '' })}>{genMode ? 'Add notes & rewrite' : 'Edit & re-format'}</Button>
                    </div>
                    {edit?.pid === pid && edit.kind === k ? (
                      <div className="space-y-2">
                        <Textarea rows={6} value={edit.text} onChange={e => setEdit({ ...edit, text: e.target.value })} />
                        <div className="flex gap-2"><Button size="sm" onClick={reformat} disabled={busy === 'reformat'}>{busy === 'reformat' && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Format</Button><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button></div>
                      </div>
                    ) : f[k] ? <Preview kind={k} data={f[k]!} onChange={d => setFmt(x => ({ ...x, [pid]: { ...x[pid], [k]: d } }))} /> : <div className="text-sm text-muted-foreground">Not formatted – this part will not be saved.</div>}
                  </div>))}
              </div>
            </div>);
        })}
      </DialogContent>
    </Dialog>
  );
}
