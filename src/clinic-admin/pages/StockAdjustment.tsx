import { applyClinicStockAdjustment } from '@/lib/clinicStockAdjustment';
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, Upload, ArrowLeft, Loader2, Search, ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';

type Item = {
  id: string;
  item_code: string;
  item_name: string;
  unit_of_measure: string | null;
  current_stock: number;
  product_category_id?: string | null;
};

type Draft = { newQty: number | ''; reason?: string; notes?: string };

const REASONS = [
  { v: 'physical_count', l: 'Physical count' },
  { v: 'damage', l: 'Damage' },
  { v: 'expiry', l: 'Expiry' },
  { v: 'theft', l: 'Theft / Loss' },
  { v: 'correction', l: 'Correction' },
  { v: 'other', l: 'Other' },
];

export default function StockAdjustment() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const qc = useQueryClient();
  const clinicId = clinic?.id || null;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [stage, setStage] = useState<'edit' | 'review'>('edit');
  const [importedFile, setImportedFile] = useState<string>('');

  const branchId = selectedBranchId;

  const itemsQuery = useQuery({
    queryKey: ['stock-adjust-items', clinicId, branchId],
    enabled: !!clinicId && !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_code, item_name, unit_of_measure, current_stock, product_category_id')
        .eq('clinic_id', clinicId!)
        .eq('branch_id', branchId!)
        .eq('is_active', true)
        .order('item_name');
      if (error) throw error;
      return (data || []) as Item[];
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ['adjust-categories', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_categories')
        .select('id, category_name')
        .order('category_name');
      if (error) return [];
      return data || [];
    },
  });

  const items = itemsQuery.data || [];

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return items.filter((i) => {
      if (categoryFilter !== 'all' && i.product_category_id !== categoryFilter) return false;
      if (!s) return true;
      return i.item_name.toLowerCase().includes(s) || (i.item_code || '').toLowerCase().includes(s);
    });
  }, [items, search, categoryFilter]);

  const changes = useMemo(() => {
    const out: { item: Item; newQty: number; delta: number; reason?: string; notes?: string }[] = [];
    for (const it of items) {
      const d = drafts[it.id];
      if (!d || d.newQty === '' || isNaN(Number(d.newQty))) continue;
      const newQty = Number(d.newQty);
      const cur = Number(it.current_stock || 0);
      const delta = newQty - cur;
      if (delta === 0) continue;
      out.push({ item: it, newQty, delta, reason: d.reason, notes: d.notes });
    }
    return out;
  }, [drafts, items]);

  const setDraft = (id: string, patch: Partial<Draft>) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || { newQty: '' }), ...patch } }));

  const exportXlsx = () => {
    if (!items.length) {
      toast.error('No items to export');
      return;
    }
    const rows = items.map((it) => ({
      item_id: it.id,
      item_code: it.item_code,
      item_name: it.item_name,
      unit: it.unit_of_measure || '',
      current_stock: Number(it.current_stock || 0),
      new_quantity: '',
      reason: '',
      notes: '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 38 }, { wch: 14 }, { wch: 30 }, { wch: 8 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 24 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Adjustment');
    XLSX.writeFile(wb, `stock_adjustment_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const importXlsx = (file: File) => {
    setImportedFile(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: '' });
        const itemIds = new Set(items.map((i) => i.id));
        const next: Record<string, Draft> = { ...drafts };
        let merged = 0;
        for (const r of rows) {
          const id = String(r.item_id || '').trim();
          if (!itemIds.has(id)) continue;
          const raw = r.new_quantity ?? r.physical_count;
          if (raw === '' || raw === null || raw === undefined) continue;
          const n = Number(raw);
          if (isNaN(n) || n < 0) continue;
          next[id] = {
            newQty: n,
            reason: r.reason ? String(r.reason) : undefined,
            notes: r.notes ? String(r.notes) : undefined,
          };
          merged++;
        }
        setDrafts(next);
        toast.success(`Imported ${merged} row(s). Review and click Proceed.`);
      } catch (e: any) {
        toast.error('Failed to parse file: ' + (e.message || e));
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !branchId) throw new Error('Branch required');
      const { data: u } = await supabase.auth.getUser();
      const performed_by = u.user?.id;
      if (!performed_by) throw new Error('Not authenticated');

      const applied = await applyClinicStockAdjustment({ clinicId, branchId, fileName: importedFile || 'inline_adjustment',
        rows: changes.map(c => ({ item_id: c.item.id, new_quantity: c.newQty, expected_quantity: Number(c.item.current_stock || 0), notes: c.notes || c.reason || 'Stock adjustment' })),
      });
      const errorLog: any[] = [];
      return { applied, errors: errorLog };
    },
    onSuccess: ({ applied, errors }) => {
      toast.success(`Successfully updated ${applied} product stock adjustment${applied === 1 ? '' : 's'}${errors.length ? `, ${errors.length} failed` : ''}`);
      qc.invalidateQueries({ queryKey: ['stock-adjust-items'] });
      qc.invalidateQueries({ queryKey: ['inventory-items'] });
      qc.invalidateQueries({ queryKey: ['stock-transactions'] });
      setDrafts({});
      setImportedFile('');
      setStage('edit');
    },
    onError: (e: any) => toast.error(e.message || 'Submit failed'),
  });

  if (!branchId) {
    return (
      <Card><CardContent className="py-12 text-center text-muted-foreground">
        Select a branch to adjust stock.
      </CardContent></Card>
    );
  }

  const posDelta = changes.reduce((s, c) => s + (c.delta > 0 ? c.delta : 0), 0);
  const negDelta = changes.reduce((s, c) => s + (c.delta < 0 ? c.delta : 0), 0);

  if (stage === 'review') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Review Stock Adjustments</h2>
            <p className="text-sm text-muted-foreground">Verify the changes below, then click Submit.</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="default">{changes.length} to apply</Badge>
            <Badge className="bg-scoring-excellent text-white">+{posDelta}</Badge>
            <Badge className="bg-scoring-poor text-white">{negDelta}</Badge>
          </div>
        </div>

        <Card><CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item Code</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead className="text-right">Current</TableHead>
                <TableHead className="text-right">New</TableHead>
                <TableHead className="text-right">Delta</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {changes.map((c) => (
                <TableRow key={c.item.id}>
                  <TableCell className="font-mono text-xs">{c.item.item_code}</TableCell>
                  <TableCell>{c.item.item_name}</TableCell>
                  <TableCell className="text-right">{Number(c.item.current_stock || 0)}</TableCell>
                  <TableCell className="text-right">{c.newQty}</TableCell>
                  <TableCell className={`text-right font-medium ${c.delta > 0 ? 'text-scoring-excellent' : 'text-scoring-poor'}`}>
                    {c.delta > 0 ? `+${c.delta}` : c.delta}
                  </TableCell>
                  <TableCell className="text-xs">{c.reason || '—'}</TableCell>
                  <TableCell className="text-xs">{c.notes || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setStage('edit')} disabled={submitMutation.isPending}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back
          </Button>
          <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending || !changes.length}>
            {submitMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ClipboardCheck className="h-4 w-4 mr-2" />}
            Submit
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <Label className="text-xs">Search</Label>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-2.5 text-muted-foreground" />
            <Input className="pl-8" placeholder="Item name or code" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="w-56 space-y-1.5">
          <Label className="text-xs">Category</Label>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {(categoriesQuery.data || []).map((c: any) => (
                <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" onClick={exportXlsx} className="gap-2">
          <Download className="h-4 w-4" /> Export Stock To Adjust
        </Button>
        <label>
          <input
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importXlsx(e.target.files[0])}
          />
          <Button variant="outline" asChild className="gap-2 cursor-pointer">
            <span><Upload className="h-4 w-4" /> Import Adjusted Stock</span>
          </Button>
        </label>
        <Button
          disabled={!changes.length}
          onClick={() => setStage('review')}
          className="gap-2"
        >
          Proceed ({changes.length})
        </Button>
      </div>

      {itemsQuery.isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <Card><CardContent className="p-0">
          <div className="max-h-[60vh] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead>Item Code</TableHead>
                  <TableHead>Item Name</TableHead>
                  <TableHead>UoM</TableHead>
                  <TableHead className="text-right">Current Stock</TableHead>
                  <TableHead className="w-32">New Quantity</TableHead>
                  <TableHead className="text-right">Delta</TableHead>
                  <TableHead className="w-40">Reason</TableHead>
                  <TableHead className="w-48">Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((it) => {
                  const d = drafts[it.id];
                  const cur = Number(it.current_stock || 0);
                  const newQ = d && d.newQty !== '' && !isNaN(Number(d.newQty)) ? Number(d.newQty) : null;
                  const delta = newQ === null ? null : newQ - cur;
                  return (
                    <TableRow key={it.id}>
                      <TableCell className="font-mono text-xs">{it.item_code}</TableCell>
                      <TableCell>{it.item_name}</TableCell>
                      <TableCell className="text-xs">{it.unit_of_measure || '—'}</TableCell>
                      <TableCell className="text-right">{cur}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={d?.newQty ?? ''}
                          onChange={(e) => setDraft(it.id, { newQty: e.target.value === '' ? '' : Number(e.target.value) })}
                          className="h-8"
                        />
                      </TableCell>
                      <TableCell className={`text-right font-medium ${delta === null || delta === 0 ? '' : delta > 0 ? 'text-scoring-excellent' : 'text-scoring-poor'}`}>
                        {delta === null ? '—' : delta > 0 ? `+${delta}` : delta}
                      </TableCell>
                      <TableCell>
                        <Select value={d?.reason || ''} onValueChange={(v) => setDraft(it.id, { reason: v })}>
                          <SelectTrigger className="h-8"><SelectValue placeholder="—" /></SelectTrigger>
                          <SelectContent>
                            {REASONS.map((r) => <SelectItem key={r.v} value={r.v}>{r.l}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={d?.notes || ''}
                          onChange={(e) => setDraft(it.id, { notes: e.target.value })}
                          className="h-8"
                          placeholder="Optional"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!filtered.length && (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-sm">No items match filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent></Card>
      )}
    </div>
  );
}
