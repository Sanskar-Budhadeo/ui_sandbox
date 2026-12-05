import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, FileText, ArrowRight, Loader2, GitCompare } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface RFQRow { id: string; rfq_number: string; rfq_date: string; status: string; quote_count: number }
interface RFQItem { id: string; inventory_item_id: string | null; item_description: string | null; quantity: number; unit: string | null }
interface Quotation {
  id: string;
  vendor_id: string;
  quotation_number: string | null;
  quotation_date: string | null;
  valid_until: string | null;
  grand_total: number | null;
  payment_terms: string | null;
  delivery_terms: string | null;
  status: string | null;
  is_selected: boolean | null;
  vendor_name?: string;
}
interface QItem { id: string; quotation_id: string; inventory_item_id: string | null; item_description: string | null; quantity: number; unit_price: number; discount_percent: number; tax_percent: number; total_amount: number }
interface InvItem { id: string; item_name: string }

export default function QuotationComparison() {
  const { clinicId } = useClinicAdminAuth();

  const [rfqs, setRfqs] = useState<RFQRow[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState<string | null>(null);
  const [rfqItems, setRfqItems] = useState<RFQItem[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [qItems, setQItems] = useState<QItem[]>([]);
  const [invItems, setInvItems] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [converting, setConverting] = useState<string | null>(null);

  // Load RFQs with quote counts
  useEffect(() => {
    if (!clinicId) return;
    (async () => {
      const { data: r } = await supabase
        .from('rfqs')
        .select('id, rfq_number, rfq_date, status')
        .eq('clinic_id', clinicId)
        .order('rfq_date', { ascending: false });
      const list = r || [];
      if (list.length === 0) { setRfqs([]); return; }
      const ids = list.map((x: any) => x.id);
      const { data: qs } = await supabase
        .from('vendor_quotations')
        .select('rfq_id')
        .in('rfq_id', ids);
      const counts: Record<string, number> = {};
      (qs || []).forEach((q: any) => { counts[q.rfq_id] = (counts[q.rfq_id] || 0) + 1; });
      setRfqs(list.map((x: any) => ({ ...x, quote_count: counts[x.id] || 0 })));
    })();
  }, [clinicId]);

  // Load detail for selected RFQ
  useEffect(() => {
    if (!selectedRfqId) { setRfqItems([]); setQuotations([]); setQItems([]); return; }
    setLoading(true);
    (async () => {
      const [{ data: items }, { data: quotes }] = await Promise.all([
        supabase.from('rfq_items').select('*').eq('rfq_id', selectedRfqId),
        supabase
          .from('vendor_quotations')
          .select('*, vendors(vendor_name)')
          .eq('rfq_id', selectedRfqId)
          .order('grand_total', { ascending: true }),
      ]);
      setRfqItems((items as any) || []);
      const quoteList: Quotation[] = ((quotes as any) || []).map((q: any) => ({
        ...q,
        vendor_name: q.vendors?.vendor_name || 'Vendor',
      }));
      setQuotations(quoteList);
      const qIds = quoteList.map((q) => q.id);
      if (qIds.length > 0) {
        const { data: qi } = await supabase
          .from('vendor_quotation_items')
          .select('*')
          .in('quotation_id', qIds);
        setQItems((qi as any) || []);
      } else {
        setQItems([]);
      }
      const invIds = Array.from(new Set([
        ...((items as any) || []).map((x: any) => x.inventory_item_id).filter(Boolean),
      ]));
      if (invIds.length > 0) {
        const { data: inv } = await supabase
          .from('inventory_items')
          .select('id, item_name')
          .in('id', invIds);
        const map: Record<string, string> = {};
        ((inv as any) || []).forEach((i: InvItem) => { map[i.id] = i.item_name; });
        setInvItems(map);
      }
      setLoading(false);
    })();
  }, [selectedRfqId]);

  // Build matrix: row per rfq_item, col per quotation
  const cellLookup = useMemo(() => {
    const m = new Map<string, QItem>();
    qItems.forEach((qi) => {
      // Key on quotation + inventory_item_id (or description)
      const k = `${qi.quotation_id}::${qi.inventory_item_id || qi.item_description || ''}`;
      m.set(k, qi);
    });
    return m;
  }, [qItems]);

  const cheapestPerRow = useMemo(() => {
    const out = new Map<string, string | null>(); // rfq_item.id -> winning quotation.id
    rfqItems.forEach((ri) => {
      let bestQ: string | null = null;
      let bestPrice = Infinity;
      quotations.forEach((q) => {
        const k = `${q.id}::${ri.inventory_item_id || ri.item_description || ''}`;
        const cell = cellLookup.get(k);
        if (cell && Number(cell.unit_price) > 0 && Number(cell.unit_price) < bestPrice) {
          bestPrice = Number(cell.unit_price);
          bestQ = q.id;
        }
      });
      out.set(ri.id, bestQ);
    });
    return out;
  }, [rfqItems, quotations, cellLookup]);

  const markWinner = async (quotationId: string) => {
    if (!selectedRfqId) return;
    const others = quotations.filter((q) => q.id !== quotationId).map((q) => q.id);
    await supabase.from('vendor_quotations').update({ is_selected: true, status: 'accepted' } as any).eq('id', quotationId);
    if (others.length) {
      await supabase.from('vendor_quotations').update({ is_selected: false, status: 'rejected' } as any).in('id', others);
    }
    toast.success('Winning quotation marked');
    setQuotations((prev) => prev.map((q) => ({
      ...q,
      is_selected: q.id === quotationId,
      status: q.id === quotationId ? 'accepted' : 'rejected',
    })));
  };

  const convertToPO = async (q: Quotation) => {
    if (!clinicId) return;
    setConverting(q.id);
    try {
      const lines = qItems.filter((x) => x.quotation_id === q.id);
      if (lines.length === 0) { toast.error('No items on quotation'); return; }
      const subtotal = lines.reduce((s, l) => s + Number(l.quantity) * Number(l.unit_price), 0);
      const taxAmount = lines.reduce((s, l) => s + (Number(l.quantity) * Number(l.unit_price) * Number(l.tax_percent || 0)) / 100, 0);
      const poNumber = `PO-${new Date().getFullYear().toString().slice(-2)}-${Math.floor(Math.random() * 100000).toString().padStart(5, '0')}`;
      const { data: po, error: poErr } = await supabase
        .from('purchase_orders')
        .insert({
          clinic_id: clinicId,
          vendor_id: q.vendor_id,
          po_number: poNumber,
          po_date: new Date().toISOString().split('T')[0],
          status: 'draft',
          subtotal,
          tax_amount: taxAmount,
          total_amount: subtotal + taxAmount,
          notes: `Auto-generated from quotation ${q.quotation_number || q.id}`,
        } as any)
        .select()
        .single();
      if (poErr) throw poErr;
      const itemPayloads = lines
        .filter((l) => l.inventory_item_id)
        .map((l) => ({
          purchase_order_id: po!.id,
          inventory_item_id: l.inventory_item_id,
          quantity_ordered: Number(l.quantity),
          unit_price: Number(l.unit_price),
          tax_percent: Number(l.tax_percent || 0),
          total_amount: Number(l.quantity) * Number(l.unit_price) * (1 + Number(l.tax_percent || 0) / 100),
        }));
      if (itemPayloads.length > 0) {
        const { error: itemsErr } = await supabase.from('purchase_order_items').insert(itemPayloads as any);
        if (itemsErr) throw itemsErr;
      }
      toast.success(`Draft PO ${poNumber} created`);
    } catch (e: any) {
      toast.error(e.message || 'Failed to create PO');
    } finally {
      setConverting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <GitCompare className="h-6 w-6 text-primary" />
        <div>
          <h1 className="sr-only">Vendor Quotation Comparison</h1>
          <p className="text-sm text-muted-foreground">Compare multi-vendor quotes side-by-side and convert the winner to a PO.</p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Label>Select RFQ</Label>
          <div className="flex-1 max-w-md">
            <Select value={selectedRfqId || ''} onValueChange={(v) => setSelectedRfqId(v)}>
              <SelectTrigger>
                <SelectValue placeholder="Pick an RFQ to compare quotes" />
              </SelectTrigger>
              <SelectContent>
                {rfqs.length === 0 && <div className="p-3 text-sm text-muted-foreground">No RFQs yet</div>}
                {rfqs.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.rfq_number} — {format(new Date(r.rfq_date), 'dd MMM yyyy')} • {r.quote_count} quote(s)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      {selectedRfqId && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {loading ? (
              <div className="p-12 flex items-center justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading quotations…
              </div>
            ) : quotations.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
                No quotations received against this RFQ yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[220px] sticky left-0 bg-background z-10">Item</TableHead>
                    <TableHead>Qty</TableHead>
                    {quotations.map((q) => (
                      <TableHead key={q.id} className="min-w-[180px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{q.vendor_name}</span>
                            {q.is_selected && <Badge className="bg-scoring-excellent text-white"><Trophy className="h-3 w-3 mr-1" />Winner</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {q.quotation_number || '—'} {q.valid_until && `• valid till ${format(new Date(q.valid_until), 'dd MMM')}`}
                          </div>
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rfqItems.map((ri) => {
                    const winnerQ = cheapestPerRow.get(ri.id);
                    return (
                      <TableRow key={ri.id}>
                        <TableCell className="sticky left-0 bg-background z-10 font-medium">
                          {(ri.inventory_item_id && invItems[ri.inventory_item_id]) || ri.item_description || '—'}
                        </TableCell>
                        <TableCell>{ri.quantity} {ri.unit || ''}</TableCell>
                        {quotations.map((q) => {
                          const k = `${q.id}::${ri.inventory_item_id || ri.item_description || ''}`;
                          const cell = cellLookup.get(k);
                          const isBest = winnerQ === q.id;
                          if (!cell) return <TableCell key={q.id} className="text-muted-foreground">—</TableCell>;
                          return (
                            <TableCell key={q.id} className={isBest ? 'bg-scoring-excellent/10 font-semibold' : ''}>
                              <div className="space-y-0.5">
                                <div>₹{Number(cell.unit_price).toFixed(2)} {isBest && <Badge variant="outline" className="ml-1 text-scoring-excellent border-scoring-excellent">Best</Badge>}</div>
                                <div className="text-xs text-muted-foreground">
                                  {cell.discount_percent ? `${cell.discount_percent}% disc • ` : ''}
                                  {cell.tax_percent ? `${cell.tax_percent}% tax` : 'No tax'}
                                </div>
                                <div className="text-xs">Line: ₹{Number(cell.total_amount || 0).toFixed(2)}</div>
                              </div>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                  <TableRow className="bg-muted/40 font-semibold">
                    <TableCell className="sticky left-0 bg-muted/40 z-10">Grand total</TableCell>
                    <TableCell />
                    {quotations.map((q) => (
                      <TableCell key={q.id}>₹{Number(q.grand_total || 0).toFixed(2)}</TableCell>
                    ))}
                  </TableRow>
                  <TableRow>
                    <TableCell className="sticky left-0 bg-background z-10 text-xs text-muted-foreground">Terms</TableCell>
                    <TableCell />
                    {quotations.map((q) => (
                      <TableCell key={q.id} className="text-xs text-muted-foreground">
                        {q.payment_terms && <div>Pay: {q.payment_terms}</div>}
                        {q.delivery_terms && <div>Deliver: {q.delivery_terms}</div>}
                      </TableCell>
                    ))}
                  </TableRow>
                  <TableRow>
                    <TableCell className="sticky left-0 bg-background z-10" />
                    <TableCell />
                    {quotations.map((q) => (
                      <TableCell key={q.id}>
                        <div className="flex flex-col gap-2">
                          <Button
                            size="sm"
                            variant={q.is_selected ? 'default' : 'outline'}
                            onClick={() => markWinner(q.id)}
                            disabled={q.is_selected || false}
                          >
                            <Trophy className="h-3 w-3 mr-1" />
                            {q.is_selected ? 'Winner' : 'Mark winner'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => convertToPO(q)}
                            disabled={converting === q.id}
                          >
                            {converting === q.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <ArrowRight className="h-3 w-3 mr-1" />}
                            Create PO
                          </Button>
                        </div>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Tiny Label fallback (avoid extra import)
function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-medium">{children}</span>;
}
