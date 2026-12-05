import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Download, Package, TrendingUp, DollarSign, Tag, ExternalLink, AlertTriangle } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type RawLine = {
  invoice_id: string;
  inventory_item_id: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax: number;
  lineTotal: number;
  paidShare: number;
  outstandingShare: number;
  inv: {
    invoice_number: string;
    invoice_date: string;
    patient_id: string | null;
    branch_id: string | null;
    created_by: string | null;
    status: string;
    payment_status: string | null;
    total_amount: number;
    paid_amount: number;
  };
};

type Row = {
  inventory_item_id: string;
  item_name: string;
  item_code: string | null;
  category: string | null;
  isLegacy: boolean;
  qty: number;
  gross: number;
  discount: number;
  tax: number;
  billed: number;
  collected: number;
  invoiceIds: Set<string>;
};

export default function ProductSalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState<Row[]>([]);
  const [rawLines, setRawLines] = useState<RawLine[]>([]);
  const [patientMap, setPatientMap] = useState<Record<string, string>>({});
  const [branchMap, setBranchMap] = useState<Record<string, string>>({});
  const [userMap, setUserMap] = useState<Record<string, string>>({});
  const [drillItem, setDrillItem] = useState<Row | null>(null);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let q = supabase
          .from('invoice_items')
          .select(`
            id, invoice_id, inventory_item_id, item_name, quantity, unit_price,
            discount_amount, tax_amount, total_amount,
            invoices!inner(
              clinic_id, branch_id, invoice_date, invoice_number, status, payment_status,
              total_amount, paid_amount, patient_id, created_by
            )
          `)
          .eq('invoices.clinic_id', clinicId)
          .not('inventory_item_id', 'is', null)
          .gte('invoices.invoice_date', dateFrom)
          .lte('invoices.invoice_date', dateTo)
          .neq('invoices.status', 'cancelled')
          ;
        if (selectedBranchId) q = q.eq('invoices.branch_id', selectedBranchId);

        const { data, error } = await fetchAllRows(q);
        if (error) throw error;

        const ids = [...new Set((data || []).map((d: any) => d.inventory_item_id).filter(Boolean))];
        const itemMap: Record<string, { name: string; code: string | null; category: string | null; isLegacy: boolean }> = {};
        if (ids.length > 0) {
          const { data: items } = await supabase
            .from('inventory_items')
            .select('id, item_name, item_code, sku, sub_category, item_category, product_category_id')
            .in('id', ids);

          const catIds = [...new Set((items || []).map((i: any) => i.product_category_id).filter(Boolean))];
          const catNameById: Record<string, string> = {};
          if (catIds.length > 0) {
            const { data: cats } = await supabase
              .from('product_categories')
              .select('id, name')
              .in('id', catIds);
            (cats || []).forEach((c: any) => { catNameById[c.id] = c.name; });
          }

          (items || []).forEach((i: any) => {
            const hierarchy = (i.product_category_id ? catNameById[i.product_category_id] : null) || i.sub_category;
            const legacy = i.item_category
              ? String(i.item_category).replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
              : null;
            itemMap[i.id] = {
              name: i.item_name,
              code: i.item_code || i.sku || null,
              category: hierarchy || legacy || null,
              isLegacy: !hierarchy && !!legacy,
            };
          });
        }

        // Build raw lines with paid-share + per-item aggregates
        const byItem: Record<string, Row> = {};
        const raws: RawLine[] = [];
        (data || []).forEach((line: any) => {
          const itemId = line.inventory_item_id as string;
          const inv = line.invoices || {};
          const lineTotal = Number(line.total_amount || 0);
          const invTotal = Number(inv.total_amount || 0);
          const invPaid = Number(inv.paid_amount || 0);
          const paidRatio = invTotal > 0 ? Math.min(1, invPaid / invTotal) : 0;
          const paidShare = Math.round(lineTotal * paidRatio * 100) / 100;
          const outstandingShare = Math.round((lineTotal - paidShare) * 100) / 100;

          const r = byItem[itemId] ||= {
            inventory_item_id: itemId,
            item_name: itemMap[itemId]?.name || line.item_name || 'Unknown',
            item_code: itemMap[itemId]?.code || null,
            category: itemMap[itemId]?.category || null,
            isLegacy: itemMap[itemId]?.isLegacy || false,
            qty: 0, gross: 0, discount: 0, tax: 0, billed: 0, collected: 0,
            invoiceIds: new Set<string>(),
          };
          const qty = Number(line.quantity || 0);
          const unit = Number(line.unit_price || 0);
          const disc = Number(line.discount_amount || 0);
          const tax = Number(line.tax_amount || 0);
          r.qty += qty;
          r.gross += qty * unit;
          r.discount += disc;
          r.tax += tax;
          r.billed += lineTotal;
          r.collected += paidShare;
          if (line.invoice_id) r.invoiceIds.add(line.invoice_id);

          raws.push({
            invoice_id: line.invoice_id,
            inventory_item_id: itemId,
            quantity: qty,
            unit_price: unit,
            discount: disc,
            tax,
            lineTotal,
            paidShare,
            outstandingShare,
            inv: {
              invoice_number: inv.invoice_number || '',
              invoice_date: inv.invoice_date || '',
              patient_id: inv.patient_id || null,
              branch_id: inv.branch_id || null,
              created_by: inv.created_by || null,
              status: inv.status || '',
              payment_status: inv.payment_status || null,
              total_amount: invTotal,
              paid_amount: invPaid,
            },
          });
        });

        const list = Object.values(byItem).sort((a, b) => b.billed - a.billed);

        // Resolve name lookups
        const patientIds = [...new Set(raws.map(r => r.inv.patient_id).filter(Boolean) as string[])];
        const branchIds = [...new Set(raws.map(r => r.inv.branch_id).filter(Boolean) as string[])];
        const userIds = [...new Set(raws.map(r => r.inv.created_by).filter(Boolean) as string[])];

        const [pRes, bRes, uRes] = await Promise.all([
          patientIds.length ? supabase.from('profiles').select('id, full_name').in('id', patientIds) : Promise.resolve({ data: [] as any[] }),
          branchIds.length ? supabase.from('clinic_branches').select('id, branch_name').in('id', branchIds) : Promise.resolve({ data: [] as any[] }),
          userIds.length ? supabase.from('profiles').select('id, full_name').in('id', userIds) : Promise.resolve({ data: [] as any[] }),
        ]);
        const pm: Record<string, string> = {};
        (pRes.data || []).forEach((p: any) => { pm[p.id] = p.full_name || ''; });
        const bm: Record<string, string> = {};
        (bRes.data || []).forEach((b: any) => { bm[b.id] = b.branch_name || ''; });
        const um: Record<string, string> = {};
        (uRes.data || []).forEach((u: any) => { um[u.id] = u.full_name || ''; });

        if (!cancelled) {
          setRows(list);
          setRawLines(raws);
          setPatientMap(pm);
          setBranchMap(bm);
          setUserMap(um);
        }
      } catch (e: any) {
        console.error(e);
        toast.error('Failed to load product sales');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const totals = useMemo(() => rows.reduce(
    (acc, r) => ({
      qty: acc.qty + r.qty,
      gross: acc.gross + r.gross,
      discount: acc.discount + r.discount,
      tax: acc.tax + r.tax,
      billed: acc.billed + r.billed,
      collected: acc.collected + r.collected,
    }),
    { qty: 0, gross: 0, discount: 0, tax: 0, billed: 0, collected: 0 },
  ), [rows]);

  const top5 = useMemo(() => rows.slice(0, 5), [rows]);
  const uncategorizedCount = useMemo(() => rows.filter(r => !r.category).length, [rows]);
  const legacyCount = useMemo(() => rows.filter(r => r.isLegacy).length, [rows]);

  const drillLines = useMemo(
    () => drillItem ? rawLines.filter(l => l.inventory_item_id === drillItem.inventory_item_id)
      .sort((a, b) => (b.inv.invoice_date || '').localeCompare(a.inv.invoice_date || '')) : [],
    [drillItem, rawLines]
  );

  const exportExcel = () => {
    const sheet = rows.map(r => ({
      Product: r.item_name,
      SKU: r.item_code || '',
      Category: r.category || '',
      'Qty Sold': r.qty,
      'Gross / MRP (₹)': r.gross.toFixed(2),
      'Discount (₹)': r.discount.toFixed(2),
      'Taxable Value (₹)': (r.billed - r.tax).toFixed(2),
      'Tax / GST (₹)': r.tax.toFixed(2),
      'Total Billed (₹)': r.billed.toFixed(2),
      'Actually Collected (₹)': r.collected.toFixed(2),
      'Outstanding (₹)': (r.billed - r.collected).toFixed(2),
      'Invoices': r.invoiceIds.size,
      'Avg Selling Price (incl. tax)': r.qty > 0 ? (r.billed / r.qty).toFixed(2) : '0.00',
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet), 'Product Sales');
    XLSX.writeFile(wb, `product-sales_${dateFrom}_${dateTo}.xlsx`);
  };

  const outstanding = totals.billed - totals.collected;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5" /> Product Sales Report</CardTitle>
            <Button size="sm" variant="outline" onClick={exportExcel} disabled={rows.length === 0}>
              <Download className="h-4 w-4 mr-1" /> Export Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 items-end flex-wrap mb-4">
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 w-40" />
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 w-40" />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-7 gap-3 mb-4">
            <Kpi icon={<Package className="h-4 w-4" />} label="Qty Sold" value={totals.qty.toLocaleString()} />
            <Kpi icon={<DollarSign className="h-4 w-4" />} label="Gross / MRP" value={`₹${totals.gross.toFixed(0)}`} />
            <Kpi icon={<Tag className="h-4 w-4 text-amber-600" />} label="Discount" value={`₹${totals.discount.toFixed(0)}`} accent="text-amber-600" />
            <Kpi icon={<DollarSign className="h-4 w-4" />} label="Tax / GST (reverse)" value={`₹${totals.tax.toFixed(0)}`} />
            <Kpi icon={<DollarSign className="h-4 w-4" />} label="Total Billed" value={`₹${totals.billed.toFixed(0)}`} />
            <Kpi icon={<TrendingUp className="h-4 w-4 text-green-600" />} label="Actually Collected" value={`₹${totals.collected.toFixed(0)}`} accent="text-green-600" />
            <Kpi icon={<AlertTriangle className="h-4 w-4 text-red-600" />} label="Outstanding" value={`₹${outstanding.toFixed(0)}`} accent={outstanding > 0.5 ? 'text-red-600' : ''} />
          </div>

          {uncategorizedCount > 0 && (
            <div className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {uncategorizedCount} product{uncategorizedCount > 1 ? 's' : ''} have no category set. Open Inventory to assign categories for better reporting.
            </div>
          )}
          {legacyCount > 0 && (
            <div className="mb-3 rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-xs text-blue-800">
              {legacyCount} product{legacyCount > 1 ? 's' : ''} are using the legacy category bucket. Assign a Product Category in Inventory for finer reporting.
            </div>
          )}

          {top5.length > 0 && (
            <div className="mb-4">
              <div className="text-xs font-medium text-muted-foreground mb-1">Top 5 Products</div>
              <div className="flex flex-wrap gap-2">
                {top5.map(r => (
                  <Badge key={r.inventory_item_id} variant="secondary" className="text-xs">
                    {r.item_name} · ₹{r.billed.toFixed(0)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Gross / MRP</TableHead>
                  <TableHead className="text-right">Discount</TableHead>
                  <TableHead className="text-right">Tax / GST</TableHead>
                  <TableHead className="text-right">Total Billed</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No product sales in this range.</TableCell></TableRow>
                ) : rows.map(r => {
                  const out = r.billed - r.collected;
                  return (
                    <TableRow
                      key={r.inventory_item_id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setDrillItem(r)}
                    >
                      <TableCell className="font-medium">
                        <Link
                          to={`/clinic-admin/inventory?id=${r.inventory_item_id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 hover:underline hover:text-primary"
                        >
                          {r.item_name}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </Link>
                        <div className="text-[11px] text-muted-foreground font-normal">
                          {r.item_code ? `SKU: ${r.item_code}` : 'No SKU'}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.category || <span className="italic text-amber-600">Uncategorized</span>}</TableCell>
                      <TableCell className="text-right">{r.qty}</TableCell>
                      <TableCell className="text-right">₹{r.gross.toFixed(2)}</TableCell>
                      <TableCell className="text-right text-amber-600">₹{r.discount.toFixed(2)}</TableCell>
                      <TableCell className="text-right">₹{r.tax.toFixed(2)}</TableCell>
                      <TableCell className="text-right font-semibold">₹{r.billed.toFixed(2)}</TableCell>
                      <TableCell className="text-right text-green-600 font-semibold">₹{r.collected.toFixed(2)}</TableCell>
                      <TableCell className={`text-right ${out > 0.5 ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>₹{out.toFixed(2)}</TableCell>
                      <TableCell className="text-right">{r.invoiceIds.size}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!drillItem} onOpenChange={(o) => !o && setDrillItem(null)}>
        <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {drillItem?.item_name} — Sales detail
              <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                {drillLines.length} line(s) · {dateFrom} → {dateTo}
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit ₹</TableHead>
                  <TableHead className="text-right">Disc</TableHead>
                  <TableHead className="text-right">GST</TableHead>
                  <TableHead className="text-right">Line Total</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sold By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drillLines.map((l, idx) => {
                  const status = l.inv.payment_status || l.inv.status;
                  const statusColor =
                    status === 'paid' ? 'bg-green-100 text-green-800' :
                    status === 'partially_paid' ? 'bg-amber-100 text-amber-800' :
                    status === 'unpaid' ? 'bg-red-100 text-red-800' : 'bg-muted text-muted-foreground';
                  return (
                    <TableRow key={`${l.invoice_id}-${idx}`}>
                      <TableCell>
                        <Link
                          to={`/clinic-admin/billing?invoice=${l.invoice_id}`}
                          className="text-primary hover:underline inline-flex items-center gap-1"
                        >
                          {l.inv.invoice_number}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">{l.inv.invoice_date}</TableCell>
                      <TableCell className="text-xs">{l.inv.patient_id ? (patientMap[l.inv.patient_id] || '—') : '—'}</TableCell>
                      <TableCell className="text-xs">{l.inv.branch_id ? (branchMap[l.inv.branch_id] || '—') : '—'}</TableCell>
                      <TableCell className="text-right">{l.quantity}</TableCell>
                      <TableCell className="text-right">₹{l.unit_price.toFixed(2)}</TableCell>
                      <TableCell className="text-right text-amber-600">₹{l.discount.toFixed(2)}</TableCell>
                      <TableCell className="text-right">₹{l.tax.toFixed(2)}</TableCell>
                      <TableCell className="text-right font-semibold">₹{l.lineTotal.toFixed(2)}</TableCell>
                      <TableCell className="text-right text-green-600">₹{l.paidShare.toFixed(2)}</TableCell>
                      <TableCell className={`text-right ${l.outstandingShare > 0.5 ? 'text-red-600' : 'text-muted-foreground'}`}>₹{l.outstandingShare.toFixed(2)}</TableCell>
                      <TableCell><Badge className={`text-[10px] ${statusColor}`} variant="outline">{status || '—'}</Badge></TableCell>
                      <TableCell className="text-xs">{l.inv.created_by ? (userMap[l.inv.created_by] || 'Staff member') : '—'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {drillItem && (
            <div className="text-xs text-muted-foreground flex justify-end gap-6 pt-2 border-t">
              <span>Qty: <strong>{drillItem.qty}</strong></span>
              <span>Billed: <strong>₹{drillItem.billed.toFixed(2)}</strong></span>
              <span className="text-green-600">Collected: <strong>₹{drillItem.collected.toFixed(2)}</strong></span>
              <span className={(drillItem.billed - drillItem.collected) > 0.5 ? 'text-red-600' : ''}>
                Outstanding: <strong>₹{(drillItem.billed - drillItem.collected).toFixed(2)}</strong>
              </span>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Kpi({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className={`text-lg font-semibold mt-1 ${accent || ''}`}>{value}</div>
    </div>
  );
}
