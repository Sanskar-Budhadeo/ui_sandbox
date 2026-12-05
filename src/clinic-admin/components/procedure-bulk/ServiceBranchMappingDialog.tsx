import { useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Upload, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { planServiceBranchMapping } from '@/lib/services/serviceBranchSheet';

async function loadData(clinicId: string) {
  const [pr, branches, mr] = await Promise.all([
    fetchAllRows(supabase.from('clinic_procedures').select('id, procedure_name, branch_availability_mode').eq('clinic_id', clinicId).order('procedure_name').order('id')),
    supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId).is('deleted_at', null).order('branch_name'),
    fetchAllRows((supabase as any).from('clinic_procedure_branches').select('procedure_id, branch_id').eq('clinic_id', clinicId).eq('is_active', true).order('id')),
  ]);
  if (pr.error || branches.error || mr.error) throw pr.error || branches.error || mr.error;
  return { procs: (pr.data || []) as any[], branches: branches.data || [], maps: (mr.data || []) as any[] };
}

export function ServiceBranchMappingDialog({ open, onClose, clinicId, onDone }: { open: boolean; onClose: () => void; clinicId: string; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ saved: number; errors: string[] } | null>(null);

  const download = async () => {
    setBusy(true);
    try {
      const { procs, branches, maps } = await loadData(clinicId);
      const bName = new Map(branches.map((b: any) => [b.id, b.branch_name]));
      const rows: any[] = [];
      for (const p of procs) {
        const mine = maps.filter((m: any) => m.procedure_id === p.id);
        if (p.branch_availability_mode !== 'selected_branches' || !mine.length) rows.push({ 'Service ID': p.id, 'Service Name': p.procedure_name, 'Branch ID': 'ALL', 'Branch Name': 'All branches' });
        else mine.forEach((m: any) => rows.push({ 'Service ID': p.id, 'Service Name': p.procedure_name, 'Branch ID': m.branch_id, 'Branch Name': bName.get(m.branch_id) || '' }));
      }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Service Branch Mapping');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(branches.map((b: any) => ({ 'Branch ID': b.id, 'Branch Name': b.branch_name }))), 'Branches');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
        { Instructions: 'One row per service + branch. Repeat the same Service ID on multiple rows to offer it at multiple branches.' },
        { Instructions: 'Branch ID = ALL (or blank) means the service is offered at every branch.' },
        { Instructions: 'Copy Branch IDs from the Branches sheet. Services not in the file are left unchanged.' },
      ]), 'Instructions');
      XLSX.writeFile(wb, 'service-branch-mapping.xlsx');
    } catch (e: any) { toast.error(e.message || 'Could not build template'); } finally { setBusy(false); }
  };

  const upload = async (file: File) => {
    setBusy(true); setResult(null);
    try {
      const wb = XLSX.read(await file.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const { procs, branches } = await loadData(clinicId);
      const { plans, errors } = planServiceBranchMapping(rows, new Set(procs.map((p: any) => p.id)), new Set(branches.map((b: any) => b.id)));
      let saved = 0;
      for (const p of plans) {
        try {
          const { error } = await supabase.from('clinic_procedures').update({ branch_availability_mode: p.mode } as any).eq('id', p.procedureId).eq('clinic_id', clinicId);
          if (error) throw error;
          const t = () => (supabase as any).from('clinic_procedure_branches');
          const { error: d } = await t().delete().eq('procedure_id', p.procedureId).eq('clinic_id', clinicId);
          if (d) throw d;
          if (p.branchIds.length) {
            const { error: i } = await t().insert(p.branchIds.map((b) => ({ clinic_id: clinicId, procedure_id: p.procedureId, branch_id: b })));
            if (i) throw i;
          }
          saved++;
        } catch (e: any) { errors.push(`Service ${p.procedureId}: ${e.message || 'save failed'}`); }
      }
      setResult({ saved, errors });
      if (saved) { toast.success(`${saved} service mapping(s) saved`); onDone?.(); }
      else toast.error('No mappings saved');
    } catch (e: any) { toast.error(e.message || 'Could not read file'); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Map services to branches</DialogTitle>
          <DialogDescription>Download the template (prefilled with current mappings), edit it, and upload it back.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Button variant="outline" onClick={download} disabled={busy}><Download className="h-4 w-4 mr-1" />Download template</Button>
          <Button asChild disabled={busy}>
            <label className="cursor-pointer">
              {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}Upload file
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
            </label>
          </Button>
        </div>
        {result && (
          <div className="text-sm space-y-1">
            <p>{result.saved} service(s) updated.</p>
            {result.errors.length > 0 && <div className="max-h-40 overflow-auto rounded-md bg-muted p-2 text-destructive">{result.errors.map((e, i) => <div key={i}>{e}</div>)}</div>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
