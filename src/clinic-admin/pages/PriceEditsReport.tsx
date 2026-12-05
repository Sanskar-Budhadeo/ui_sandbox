import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useEffect, useMemo, useState } from 'react';
import { format, startOfMonth } from 'date-fns';
import { Download, PencilLine } from 'lucide-react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface EditRow {
  id: string;
  edited_at: string;
  edited_by: string | null;
  edited_by_name: string | null;
  item_name: string | null;
  old_price: number | null;
  entered_price: number | null;
  new_base_price: number | null;
  price_entry_mode: string | null;
  reason: string | null;
  invoice_id: string;
  invoice?: { invoice_number: string | null; patient_name?: string | null } | null;
}

const inr = (n: number | null | undefined) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function PriceEditsReport() {
  const { clinic } = useClinic();
  const [rows, setRows] = useState<EditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd'),
  });

  useEffect(() => {
    if (!clinic?.id) return;
    (async () => {
      setLoading(true);
      const { data } = await fetchAllRows(supabase
        .from('invoice_item_price_edits')
        .select('*')
        .eq('clinic_id', clinic.id)
        .gte('edited_at', `${range.from}T00:00:00`)
        .lte('edited_at', `${range.to}T23:59:59`)
        .order('edited_at', { ascending: false })
        );
      const list = (data || []) as EditRow[];
      const ids = [...new Set(list.map(r => r.invoice_id))];
      if (ids.length) {
        const { data: invs } = await supabase
          .from('invoices')
          .select('id, invoice_number')
          .in('id', ids);
        const map = new Map((invs || []).map((i: any) => [i.id, i]));
        list.forEach(r => { r.invoice = map.get(r.invoice_id) as any; });
      }
      setRows(list);
      setLoading(false);
    })();
  }, [clinic?.id, range]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      [r.item_name, r.edited_by_name, r.invoice?.invoice_number, r.reason].some(v => (v || '').toLowerCase().includes(q)));
  }, [rows, search]);

  const stats = useMemo(() => {
    let up = 0, down = 0, net = 0;
    filtered.forEach(r => {
      const d = Number(r.new_base_price || 0) - Number(r.old_price || 0);
      net += d; if (d > 0) up++; else if (d < 0) down++;
    });
    return { count: filtered.length, up, down, net, staff: new Set(filtered.map(r => r.edited_by_name)).size };
  }, [filtered]);

  const exportCsv = () => {
    const head = ['Date', 'Invoice', 'Item', 'List price', 'Entered', 'GST', 'New base price', 'Change', 'Edited by', 'Staff ID', 'Reason'];
    const lines = filtered.map(r => [
      format(new Date(r.edited_at), 'dd-MM-yyyy HH:mm'), r.invoice?.invoice_number || '', r.item_name || '',
      r.old_price ?? '', r.entered_price ?? '', r.price_entry_mode === 'inclusive' ? 'Incl.' : 'Excl.',
      r.new_base_price ?? '', (Number(r.new_base_price || 0) - Number(r.old_price || 0)).toFixed(2),
      r.edited_by_name || '', r.edited_by || '', r.reason || '',
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `price-edits-${range.from}-to-${range.to}.csv`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base"><PencilLine className="h-4 w-4 text-primary" />Price Edits Report</CardTitle>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download className="h-4 w-4 mr-1" />Export</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><Label className="text-xs">From</Label><Input type="date" value={range.from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))} /></div>
            <div><Label className="text-xs">To</Label><Input type="date" value={range.to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))} /></div>
            <div><Label className="text-xs">Search</Label><Input placeholder="Item, staff, invoice, reason" value={search} onChange={e => setSearch(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              ['Edits', stats.count], ['Price raised', stats.up], ['Price reduced', stats.down],
              ['Net change', inr(stats.net)], ['Staff', stats.staff],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-xl border border-border p-3">
                <div className="text-xs text-muted-foreground">{l}</div>
                <div className="text-lg font-semibold">{v}</div>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Invoice</TableHead><TableHead>Item</TableHead>
                  <TableHead className="text-right">List price</TableHead><TableHead className="text-right">Entered</TableHead>
                  <TableHead className="text-right">Change</TableHead><TableHead>Edited by</TableHead><TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">Loading…</TableCell></TableRow>
                ) : !filtered.length ? (
                  <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No price edits in this period</TableCell></TableRow>
                ) : filtered.map(r => {
                  const d = Number(r.new_base_price || 0) - Number(r.old_price || 0);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs whitespace-nowrap">{format(new Date(r.edited_at), 'dd MMM yyyy, HH:mm')}</TableCell>
                      <TableCell className="text-xs">{r.invoice?.invoice_number || '—'}</TableCell>
                      <TableCell className="text-xs font-medium">{r.item_name || '—'}</TableCell>
                      <TableCell className="text-xs text-right">{inr(r.old_price)}</TableCell>
                      <TableCell className="text-xs text-right">
                        {inr(r.entered_price)}{' '}
                        <Badge variant="outline" className="text-[9px] px-1 py-0">{r.price_entry_mode === 'inclusive' ? 'Incl. GST' : 'Excl. GST'}</Badge>
                      </TableCell>
                      <TableCell className={`text-xs text-right font-medium ${d < 0 ? 'text-destructive' : 'text-scoring-excellent'}`}>{d > 0 ? '+' : ''}{inr(d)}</TableCell>
                      <TableCell className="text-xs">
                        <div>{r.edited_by_name || '—'}</div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate" title={r.reason || ''}>{r.reason || '—'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
