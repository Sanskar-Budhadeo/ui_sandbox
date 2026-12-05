import { applyClinicStockAdjustment } from '@/lib/clinicStockAdjustment';
import { useState } from 'react';
import * as XLSX from 'xlsx';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Loader2, Download, Upload, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId: string | null;
}

interface ParsedRow {
  item_id: string;
  item_code: string;
  item_name: string;
  current_stock: number;
  new_stock: number;
  delta: number;
  reason?: string;
  notes?: string;
  error?: string;
}

export function BulkStockAdjustmentDialog({ open, onOpenChange, clinicId }: Props) {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string>('');

  const branchesQuery = useQuery({
    queryKey: ['clinic-branches', clinicId],
    enabled: !!clinicId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const itemsQuery = useQuery({
    queryKey: ['inventory-items-for-adjust', clinicId, branchId],
    enabled: !!clinicId && !!branchId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_code, item_name, unit_of_measure, current_stock')
        .eq('clinic_id', clinicId!)
        .eq('branch_id', branchId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const downloadTemplate = () => {
    if (!itemsQuery.data?.length) {
      toast.error('No items to export for selected branch');
      return;
    }
    const rows = itemsQuery.data.map((it) => ({
      item_id: it.id,
      item_code: it.item_code,
      item_name: it.item_name,
      unit: it.unit_of_measure,
      current_stock: Number(it.current_stock || 0),
      physical_count: '',
      reason: '',
      notes: '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 38 }, { wch: 14 }, { wch: 30 }, { wch: 8 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 24 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Adjustment');
    XLSX.writeFile(wb, `stock_adjustment_template_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: '' });

        const itemMap = new Map((itemsQuery.data || []).map((i) => [i.id, i]));
        const parsed: ParsedRow[] = rows.map((r) => {
          const itemId = String(r.item_id || '').trim();
          const item = itemMap.get(itemId);
          const physical = Number(r.physical_count);
          if (!item) return { item_id: itemId, item_code: r.item_code || '', item_name: r.item_name || '', current_stock: 0, new_stock: 0, delta: 0, error: 'Item not found' };
          if (r.physical_count === '' || isNaN(physical)) return { item_id: itemId, item_code: item.item_code, item_name: item.item_name, current_stock: Number(item.current_stock || 0), new_stock: 0, delta: 0, error: 'Skipped (no count)' };
          if (physical < 0) return { item_id: itemId, item_code: item.item_code, item_name: item.item_name, current_stock: Number(item.current_stock || 0), new_stock: physical, delta: 0, error: 'Negative count' };
          const cur = Number(item.current_stock || 0);
          return {
            item_id: itemId,
            item_code: item.item_code,
            item_name: item.item_name,
            current_stock: cur,
            new_stock: physical,
            delta: physical - cur,
            reason: r.reason ? String(r.reason) : undefined,
            notes: r.notes ? String(r.notes) : undefined,
          };
        });
        setParsedRows(parsed);
      } catch (e: any) {
        toast.error('Failed to parse file: ' + (e.message || e));
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const valid = parsedRows.filter((r) => !r.error && r.delta !== 0);
  const skipped = parsedRows.filter((r) => r.delta === 0 && !r.error);
  const errors = parsedRows.filter((r) => r.error);

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !branchId) throw new Error('Branch required');
      const { data: u } = await supabase.auth.getUser();
      const performed_by = u.user?.id;
      if (!performed_by) throw new Error('Not authenticated');

      const applied = await applyClinicStockAdjustment({ clinicId, branchId, fileName,
        rows: valid.map(r => ({ item_id: r.item_id, new_quantity: r.new_stock, expected_quantity: r.current_stock, notes: r.notes || r.reason || 'Bulk Excel adjustment' })),
      });
      const errorLog: any[] = [];
      return { applied, errors: errorLog };
    },
    onSuccess: ({ applied, errors }) => {
      toast.success(`Applied ${applied} adjustment(s)${errors.length ? `, ${errors.length} failed` : ''}`);
      qc.invalidateQueries({ queryKey: ['inventory-items'] });
      qc.invalidateQueries({ queryKey: ['stock-transactions'] });
      onOpenChange(false);
      setParsedRows([]);
      setFileName('');
    },
    onError: (e: any) => toast.error(e.message || 'Apply failed'),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" /> Bulk Stock Adjustment
          </DialogTitle>
          <DialogDescription>
            Download the template, fill the <strong>physical_count</strong> column, then upload to apply adjustments.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Branch *</Label>
              <Select value={branchId} onValueChange={(v) => { setBranchId(v); setParsedRows([]); }}>
                <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                <SelectContent>
                  {(branchesQuery.data || []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" disabled={!branchId || itemsQuery.isLoading} onClick={downloadTemplate} className="w-full gap-2">
                <Download className="h-4 w-4" /> Download template ({itemsQuery.data?.length || 0} items)
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Upload filled file</Label>
            <Input
              type="file"
              accept=".xlsx,.xls"
              disabled={!branchId}
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs">
                <Badge variant="default">{valid.length} to apply</Badge>
                <Badge variant="secondary">{skipped.length} no change</Badge>
                <Badge variant="destructive">{errors.length} errors</Badge>
              </div>
              <div className="max-h-64 overflow-y-auto rounded border">
                <table className="w-full text-xs">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="text-left p-2">Item</th>
                      <th className="p-2 text-right">Current</th>
                      <th className="p-2 text-right">New</th>
                      <th className="p-2 text-right">Delta</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.slice(0, 200).map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">
                          <div className="font-medium">{r.item_name}</div>
                          <div className="text-muted-foreground">{r.item_code}</div>
                        </td>
                        <td className="p-2 text-right">{r.current_stock}</td>
                        <td className="p-2 text-right">{r.error ? '—' : r.new_stock}</td>
                        <td className={`p-2 text-right font-medium ${r.delta > 0 ? 'text-scoring-excellent' : r.delta < 0 ? 'text-scoring-poor' : ''}`}>
                          {r.error ? '—' : (r.delta > 0 ? `+${r.delta}` : r.delta)}
                        </td>
                        <td className="p-2">
                          {r.error ? <Badge variant="destructive" className="text-[10px]">{r.error}</Badge> :
                            r.delta === 0 ? <Badge variant="secondary" className="text-[10px]">No change</Badge> :
                            <Badge variant="default" className="text-[10px]">Ready</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedRows.length > 200 && <div className="text-xs text-muted-foreground p-2">…{parsedRows.length - 200} more rows</div>}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={valid.length === 0 || applyMutation.isPending}
            onClick={() => applyMutation.mutate()}
            className="gap-2"
          >
            {applyMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Apply {valid.length} adjustment{valid.length === 1 ? '' : 's'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
