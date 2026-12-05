import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { useClinicPatientIdRules, DEFAULT_RULE, previewPatientId } from '@/hooks/useClinicPatientIdRules';
import { compilePattern, classifyId, IdStatus } from '@/clinic-admin/lib/patientIdValidator';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Download, Upload, History, Save, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { updateClinicPatientCode } from '@/lib/patients/updateClinicPatientCode';
import { findIntegrityMatches } from '@/clinic-admin/lib/patientIntegrityMatches';
import { FamilyLinkDialog, FamilyLinkPatient } from '@/clinic-admin/components/FamilyLinkDialog';
import { TemporaryPatientIdReview } from '@/shared/components/patients/TemporaryPatientIdReview';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Row { id: string; patient_id: string; full_name: string | null; phone: string | null; code: string; created_at: string; birth_date?: string | null; age?: number | null; }
type Change = { row: Row; newId: string };
type BadRow = { sheetRow: number; name: string; phone: string; currentId: string; newId: string; uuid: string; reason: string };

const STATUS_STYLE: Record<IdStatus, string> = {
  valid: 'bg-accent text-accent-foreground',
  mismatch: 'bg-destructive/10 text-destructive',
  missing: 'bg-muted text-muted-foreground',
};

export default function PatientDataIntegrity() {
  const qc = useQueryClient();
  const { clinic, clinicRule, branches, saveRule } = useClinicPatientIdRules();
  const clinicId = clinic?.id;
  const pattern = clinicRule?.pattern || DEFAULT_RULE.pattern;
  const re = useMemo(() => compilePattern(pattern, {
    clinicCode: (clinic as any)?.clinic_code,
    branchCodes: branches.map((b: any) => b.branch_code).filter(Boolean),
  }), [pattern, clinic, branches]);

  const [filter, setFilter] = useState<'all' | IdStatus>('all');
  const [reviewTab, setReviewTab] = useState('all');
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<{ changes: Change[]; source: string } | null>(null);
  const [reason, setReason] = useState('');
  const [newPattern, setNewPattern] = useState('');
  const [preview, setPreview] = useState<{ changes: Change[]; errors: string[]; badRows: BadRow[] } | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyProgress, setBusyProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [familyGroup, setFamilyGroup] = useState<FamilyLinkPatient[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['patient-integrity', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { fetchClinicPatientRegistry } = await import('@/lib/patients/fetchClinicPatientRegistry');
      const all = await fetchClinicPatientRegistry(clinicId!);
      return all.map((r) => ({
        id: r.id, patient_id: r.patient_id, full_name: r.full_name, phone: r.phone, created_at: r.created_at,
        birth_date: r.birth_date ?? null, age: r.age ?? null,
        code: r.clinic_patient_id || r.patient_code || '',
      })) as Row[];
    },
  });

  // Fetch the clinic-level patient_code (the ID actually shown) for each relationship.
  const { data: codes = {} } = useQuery({
    queryKey: ['patient-integrity-codes', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return {};
      const map: Record<string, string> = {};
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('clinic_patient_relationships')
          .select('id, patient_code, clinic_patient_id').eq('clinic_id', clinicId).range(from, from + 999);
        if (error) throw error;
        (data || []).forEach((d: any) => { map[d.id] = d.clinic_patient_id || d.patient_code || ''; });
        if (!data || data.length < 1000) break;
      }
      return map;
    },
  });

  const all = useMemo(() => rows.map((r) => {
    const code = codes[r.id] ?? r.code ?? '';
    return { ...r, code, status: classifyId(code, re) };
  }), [rows, codes, re]);

  const matchGroups = useMemo(() => findIntegrityMatches(all), [all]);

  const counts = useMemo(() => ({
    total: all.length,
    valid: all.filter((r) => r.status === 'valid').length,
    mismatch: all.filter((r) => r.status === 'mismatch').length,
    missing: all.filter((r) => r.status === 'missing').length,
  }), [all]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((r) => (filter === 'all' || r.status === filter) &&
      (!q || [r.full_name, r.phone, r.code].some((v) => (v || '').toLowerCase().includes(q)))).slice(0, 300);
  }, [all, filter, search]);

  const { data: audit = [] } = useQuery({
    queryKey: ['patient-id-audit', clinicId],
    enabled: !!clinicId && auditOpen,
    queryFn: async () => {
      const { data } = await supabase.from('audit_logs').select('*').eq('clinic_id', clinicId!)
        .in('action_type', ['patient_id_updated', 'patient_id_bulk_remapped', 'patient_id_legacy_overridden', 'clinic_id_rule_updated'])
        .order('created_at', { ascending: false }).limit(200);
      const list = data || [];
      const ids = [...new Set(list.map((l: any) => l.user_id).filter(Boolean))];
      const { data: people } = ids.length ? await supabase.from('profiles').select('id, full_name').in('id', ids) : { data: [] };
      const names = Object.fromEntries((people || []).map((p: any) => [p.id, p.full_name]));
      return list.map((l: any) => ({ ...l, by: names[l.user_id] || 'Unknown' }));
    },
  });

  const duplicates = (changes: Change[]) => {
    const errs: string[] = [];
    const taken = new Map(all.map((r) => [r.code.trim().toLowerCase(), r.id]));
    const seen = new Set<string>();
    const changing = new Set(changes.map((o) => o.row.id));
    for (const c of changes) {
      const k = c.newId.trim().toLowerCase();
      if (seen.has(k)) errs.push(`"${c.newId}" appears more than once`);
      seen.add(k);
      const owner = taken.get(k);
      if (owner && owner !== c.row.id && !changing.has(owner)) errs.push(`"${c.newId}" is already used by another patient`);
    }
    return errs;
  };

  const commit = async (changes: Change[], source: string, legacyReason?: string) => {
    if (!clinicId) return;
    const errs = duplicates(changes);
    if (errs.length) { toast.error(errs[0]); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const batchId = crypto.randomUUID();
    let ok = 0;
    let done = 0;
    setBusyProgress({ done: 0, total: changes.length });
    for (const c of changes) {
      setBusyProgress({ done: done++, total: changes.length });
      const newId = c.newId.trim();
      try {
        await updateClinicPatientCode(clinicId, c.row.id, newId);
      } catch (error: any) {
        toast.error(`${c.row.full_name}: ${error.message}`);
        continue;
      }

      ok++;
      const st = classifyId(newId, re);
      await supabase.from('audit_logs').insert({
        clinic_id: clinicId, user_id: u.user?.id, entity_type: 'patient', entity_id: c.row.patient_id,
        action_type: source === 'excel_remap' ? 'patient_id_bulk_remapped' : st === 'valid' ? 'patient_id_updated' : 'patient_id_legacy_overridden',
        old_values: { patient_id: c.row.code || null },
        new_values: { patient_id: newId, format_status: st, reason: legacyReason || null },
        metadata: { source, batch_id: batchId, pattern },
        user_agent: navigator.userAgent,
      } as any);
    }
    setBusy(false);
    toast.success(`${ok} patient ID${ok === 1 ? '' : 's'} updated`);
    setEdits({}); setPending(null); setPreview(null); setReason('');

    // KAN-141: Immediate cache invalidation & optimistic update for search index and profile views
    qc.invalidateQueries({ queryKey: ['patients'] });
    qc.invalidateQueries({ queryKey: ['patient-integrity-codes', clinicId] });
    qc.invalidateQueries({ queryKey: ['patient-integrity', clinicId] });
    qc.invalidateQueries({ queryKey: ['patient-id-audit', clinicId] });
    qc.invalidateQueries({ predicate: query => /patient|registry/i.test(String(query.queryKey[0])) });
    for (const c of changes) {
      if (c.row.patient_id) {
        qc.invalidateQueries({ queryKey: ['patient-profile', c.row.patient_id] });
      }
    }
  };

  const trySave = (changes: Change[], source: string) => {
    const valid = changes.filter((c) => c.newId.trim());
    if (!valid.length) return;
    if (valid.some((c) => classifyId(c.newId, re) !== 'valid')) {
      setNewPattern(pattern); setPending({ changes: valid, source });
    } else commit(valid, source);
  };

  const updateFormat = async () => {
    if (!newPattern.trim() || !pending) return;
    const { data: u } = await supabase.auth.getUser();
    await saveRule.mutateAsync({ ...(clinicRule || DEFAULT_RULE), id: clinicRule?.id, branch_id: null, pattern: newPattern.trim() } as any);
    await supabase.from('audit_logs').insert({
      clinic_id: clinicId, user_id: u.user?.id, entity_type: 'clinic_patient_id_rule', entity_id: clinicRule?.id ?? null,
      action_type: 'clinic_id_rule_updated', old_values: { pattern }, new_values: { pattern: newPattern.trim() },
      metadata: { source: 'data_integrity_tab' },
    } as any);
    const p = pending; setPending(null);
    await commit(p.changes, p.source, 'Clinic format updated to match');
  };

  const download = () => {
    const data = all.map((r) => ({
      'System UUID': r.id, 'Patient Name': r.full_name || '', Phone: r.phone || '',
      'Current Patient ID': r.code, 'Format Status': r.status, 'New Patient ID': '',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 38 }, { wch: 28 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Patient IDs');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ['How to use'], ['Fill the "New Patient ID" column only. Leave blank to keep the current ID.'],
      ['Do not change the System UUID column.'], [`Clinic format: ${pattern}  e.g. ${previewPatientId({ ...DEFAULT_RULE, pattern }, {})}`],
    ]), 'Instructions');
    XLSX.writeFile(wb, `patient-id-integrity-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const upload = async (file: File) => {
    const wb = XLSX.read(await file.arrayBuffer());
    const sheet = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const byId = new Map(all.map((r) => [r.id, r]));
    const changes: Change[] = []; const errors: string[] = []; const badRows: BadRow[] = [];
    sheet.forEach((s, i) => {
      const newId = String(s['New Patient ID'] ?? '').trim();
      if (!newId) return;
      const uuid = String(s['System UUID'] ?? '').trim();
      // UUID first; if blank/edited, fall back to a unique Current Patient ID, then unique phone + exact name.
      let row = byId.get(uuid);
      if (!row) {
        const cur = String(s['Current Patient ID'] ?? '').trim();
        const byCode = cur ? all.filter((r) => r.code === cur) : [];
        if (byCode.length === 1) row = byCode[0];
      }
      if (!row) {
        const ph = String(s['Phone'] ?? '').replace(/\D/g, '').slice(-10);
        const nm = String(s['Patient Name'] ?? '').trim().toLowerCase();
        const hits = ph.length === 10 && nm ? all.filter((r) => String(r.phone || '').replace(/\D/g, '').slice(-10) === ph && (r.full_name || '').trim().toLowerCase() === nm) : [];
        if (hits.length === 1) row = hits[0];
      }
      if (!row) {
        errors.push(`Row ${i + 2}: patient not found in this clinic`);
        badRows.push({
          sheetRow: i + 2, name: String(s['Patient Name'] ?? ''), phone: String(s['Phone'] ?? ''),
          currentId: String(s['Current Patient ID'] ?? ''), newId, uuid,
          reason: 'No unique match by System UUID, Current Patient ID, or Phone + Name (patient removed, archived, or details edited)',
        });
        return;
      }
      if (newId !== row.code) changes.push({ row, newId });
    });
    setPreview({ changes, errors: [...errors, ...duplicates(changes)], badRows });
  };

  const downloadBadRows = () => {
    if (!preview?.badRows.length) return;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(preview.badRows.map((b) => ({
      'Sheet Row': b.sheetRow, 'Patient Name': b.name, Phone: b.phone, 'Current Patient ID': b.currentId,
      'New Patient ID': b.newId, 'System UUID': b.uuid, Problem: b.reason,
    }))), 'Not found');
    XLSX.writeFile(wb, `patient-id-not-found-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const rowEdits = Object.entries(edits).filter(([, v]) => v.trim())
    .map(([id, newId]) => ({ row: all.find((r) => r.id === id)!, newId })).filter((c) => c.row && c.newId !== c.row.code);

  return (
    <div className="space-y-4 p-1">
      <BulkProgressDialog open={busy} title="Applying patient ID changes…" progress={busyProgress.total ? (busyProgress.done / busyProgress.total) * 100 : undefined} label={busyProgress.total ? `${busyProgress.done} of ${busyProgress.total} patients updated` : undefined} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {([['Total', counts.total, 'all'], ['Matches format', counts.valid, 'valid'], ['Different format', counts.mismatch, 'mismatch'], ['No ID', counts.missing, 'missing']] as const).map(([l, n, f]) => (
          <Card key={l} className={`cursor-pointer ${filter === f ? 'ring-2 ring-primary' : ''}`} onClick={() => setFilter(f)}>
            <CardContent className="p-4"><div className="text-2xl font-semibold">{n}</div><div className="text-sm text-muted-foreground">{l}</div></CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="text-sm text-muted-foreground mr-auto">Clinic format: <code className="px-1.5 py-0.5 rounded bg-muted">{pattern}</code></div>
        <Input placeholder="Search name, phone or ID" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64 h-10" />
        <Button variant="outline" onClick={download}><Download className="h-4 w-4 mr-1" />Download sheet</Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 mr-1" />Upload sheet</Button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
        <Button variant="outline" onClick={() => setAuditOpen(true)}><History className="h-4 w-4 mr-1" />Change log</Button>
        <Button disabled={!rowEdits.length || busy} onClick={() => trySave(rowEdits, 'data_integrity_tab')}><Save className="h-4 w-4 mr-1" />Save {rowEdits.length || ''} change{rowEdits.length === 1 ? '' : 's'}</Button>
      </div>

      <Tabs value={reviewTab} onValueChange={setReviewTab}>
        <TabsList><TabsTrigger value="all">All patient IDs</TabsTrigger><TabsTrigger value="temporary">Auto-generated IDs</TabsTrigger></TabsList>
      </Tabs>
      {reviewTab === 'temporary' && clinicId && <TemporaryPatientIdReview clinicId={clinicId} />}
      {reviewTab === 'all' && <Card><CardContent className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left"><tr>
            <th className="p-3">Patient</th><th className="p-3">Phone</th><th className="p-3">Current ID</th><th className="p-3">Status</th><th className="p-3">New Patient ID</th>
          </tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Loading…</td></tr>}
            {shown.map((r) => {
              const v = edits[r.id] ?? '';
              const vs = v.trim() ? classifyId(v, re) : null;
              return (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3 font-medium">{r.full_name || '—'}</td>
                  <td className="p-3">{r.phone || '—'}</td>
                  <td className="p-3 font-mono">{r.code || '—'}</td>
                  <td className="p-3"><Badge className={STATUS_STYLE[r.status]} variant="secondary">{r.status === 'valid' ? 'Matches' : r.status === 'mismatch' ? 'Different format' : 'Missing'}</Badge></td>
                  <td className="p-3">
                    <Input value={v} placeholder="Type new ID" className={`h-9 w-48 font-mono ${vs === 'mismatch' ? 'border-destructive' : ''}`}
                      onChange={(e) => setEdits((s) => ({ ...s, [r.id]: e.target.value }))} />
                  </td>
                </tr>
              );
            })}
            {!isLoading && !shown.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No patients here</td></tr>}
          </tbody>
        </table>
        {all.length > 300 && <p className="p-3 text-xs text-muted-foreground">Showing first 300 — search to narrow, or use the sheet for bulk changes.</p>}
      </CardContent></Card>}

      <Card><CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <span className="font-medium mr-auto">Duplicates &amp; family review (same rules as Import)</span>
          <Badge variant="secondary">{matchGroups.filter((g) => g.kind === 'duplicate_person').length} same person</Badge>
          <Badge variant="secondary">{matchGroups.filter((g) => g.kind === 'family_review').length} shared phone / family</Badge>
          <Badge variant="secondary">{matchGroups.filter((g) => g.kind === 'duplicate_id').length} ID used twice</Badge>
        </div>
        <p className="text-xs text-muted-foreground">Same name + phone + date of birth (or age within 1 year) = same person. Same phone otherwise = family, link them from the patient profile. Nothing is merged automatically.</p>
        <div className="max-h-80 overflow-y-auto space-y-2">
          {matchGroups.slice(0, 200).map((g) => (
            <div key={g.kind + g.key} className="rounded-md border border-border p-2 text-sm">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-1">
                <span className="mr-auto">{g.kind === 'duplicate_person' ? 'Same person registered twice' : g.kind === 'family_review' ? 'Shared phone — family review' : 'Same patient ID on different patients'}</span>
                {g.kind !== 'duplicate_person' && (
                  <Button size="sm" variant="outline" className="h-7" onClick={() => setFamilyGroup(g.patients as any)}>Link as family</Button>
                )}
              </div>
              {g.patients.map((x) => (
                <div key={x.id} className="flex gap-3"><span className="font-medium">{x.full_name || '—'}</span><span>{x.phone || '—'}</span><span>{x.birth_date || (x.age != null ? `${x.age} yrs` : 'no DOB')}</span><span className="font-mono">{x.code || '—'}</span></div>
              ))}
            </div>
          ))}
          {!matchGroups.length && <p className="text-sm text-muted-foreground">No duplicates or shared phones found.</p>}
        </div>
      </CardContent></Card>


      {clinicId && (
        <FamilyLinkDialog clinicId={clinicId} patients={familyGroup || []} open={!!familyGroup}
          onOpenChange={(o) => !o && setFamilyGroup(null)}
          onDone={() => {
            qc.invalidateQueries({ queryKey: ['patient-integrity', clinicId] });
            qc.invalidateQueries({ queryKey: ['patient-integrity-codes', clinicId] });
            qc.invalidateQueries({ predicate: (q) => /patient|family|registry/i.test(String(q.queryKey[0])) });
          }} />
      )}

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" />Format is different</DialogTitle>
            <DialogDescription>
              {pending?.changes.filter((c) => classifyId(c.newId, re) !== 'valid').length} ID(s) do not match your clinic format <code>{pattern}</code>
              {' '}(e.g. {pending?.changes.find((c) => classifyId(c.newId, re) !== 'valid')?.newId}). You can keep them as legacy IDs or change the clinic format.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">Reason (optional, saved in change log)</label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Old hospital MRN" />
          </div>
          <div className="space-y-2 border-t border-border pt-3">
            <label className="text-sm font-medium">Or change the clinic format</label>
            <Input value={newPattern} onChange={(e) => setNewPattern(e.target.value)} className="font-mono" />
            <p className="text-xs text-muted-foreground">Next new patient: {previewPatientId({ ...DEFAULT_RULE, pattern: newPattern }, { clinicCode: (clinic as any)?.clinic_code })}
              {' · '}{pending?.changes.filter((c) => classifyId(c.newId, compilePattern(newPattern)) === 'valid').length}/{pending?.changes.length} entered IDs would match</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={busy || newPattern.trim() === pattern} onClick={updateFormat}>Update clinic format & save</Button>
            <Button disabled={busy} onClick={() => pending && commit(pending.changes, pending.source, reason || 'Legacy ID kept')}>Keep as legacy ID & save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Review uploaded changes</DialogTitle>
            <DialogDescription>{preview?.changes.length} patient ID(s) will change.</DialogDescription></DialogHeader>
          {!!preview?.badRows.length && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-destructive">{preview.badRows.length} row(s) not found in this clinic</span>
                <Button size="sm" variant="outline" className="h-8" onClick={downloadBadRows}>Download list</Button>
              </div>
              <div className="max-h-48 overflow-auto text-xs">
                <table className="w-full">
                  <thead className="text-muted-foreground"><tr><th className="text-left p-1">Row</th><th className="text-left p-1">Name</th><th className="text-left p-1">Phone</th><th className="text-left p-1">Current ID</th><th className="text-left p-1">New ID</th><th className="text-left p-1">Problem</th></tr></thead>
                  <tbody>{preview.badRows.map((b) => (
                    <tr key={b.sheetRow} className="border-t border-border"><td className="p-1">{b.sheetRow}</td><td className="p-1 font-medium">{b.name || '—'}</td><td className="p-1">{b.phone || '—'}</td><td className="p-1 font-mono">{b.currentId || '—'}</td><td className="p-1 font-mono">{b.newId}</td><td className="p-1 text-muted-foreground">{b.reason}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
          {preview?.errors.some((e) => !e.includes('not found in this clinic')) && <div className="rounded-md bg-destructive/10 text-destructive text-sm p-3 space-y-1">{preview.errors.filter((e) => !e.includes('not found in this clinic')).slice(0, 20).map((e) => <div key={e}>{e}</div>)}</div>}
          <div className="max-h-80 overflow-y-auto text-sm">
            {preview?.changes.map((c) => (
              <div key={c.row.id} className="flex justify-between border-b border-border py-1.5">
                <span>{c.row.full_name}</span>
                <span className="font-mono">{c.row.code || '—'} → {c.newId} {classifyId(c.newId, re) !== 'valid' && <Badge variant="secondary" className={STATUS_STYLE.mismatch}>legacy</Badge>}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>Cancel</Button>
            <Button disabled={busy || !preview?.changes.length || preview.errors.some((e) => !e.includes('not found in this clinic'))}
              onClick={() => preview && trySave(preview.changes, 'excel_remap')}>Apply changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={auditOpen} onOpenChange={setAuditOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader><SheetTitle>Patient ID change log</SheetTitle></SheetHeader>
          <div className="mt-4 space-y-3">
            {!audit.length && <p className="text-sm text-muted-foreground">No changes yet.</p>}
            {audit.map((a: any) => (
              <div key={a.id} className="rounded-md border border-border p-3 text-sm">
                <div className="flex justify-between"><span className="font-medium">{a.by}</span><span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span></div>
                <div className="font-mono mt-1">{a.old_values?.patient_id ?? a.old_values?.pattern ?? '—'} → {a.new_values?.patient_id ?? a.new_values?.pattern}</div>
                <div className="text-xs text-muted-foreground mt-1">{a.action_type.replace(/_/g, ' ')}{a.new_values?.reason ? ` · ${a.new_values.reason}` : ''}{a.metadata?.source ? ` · ${a.metadata.source.replace(/_/g, ' ')}` : ''}</div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
