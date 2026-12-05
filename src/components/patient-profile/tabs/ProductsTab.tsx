import { useClinic } from '@/hooks/useClinic';
import React, { useMemo, useState } from 'react';
import { formatRoundedINR as inr } from '@/shared/lib/formatters';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, addDays, differenceInDays } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Package, Search, RotateCcw } from 'lucide-react';
import { TabPager } from '../components/TabListControls';
import EntityDetailSheet from '../EntityDetailSheet';

interface Props { patientId: string; appointmentId?: string | null; }

const REFILL_DAYS = 30;

const ProductsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const PAGE = 10;

  const { data, isLoading } = useQuery({
    queryKey: ['patient-products-tab', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('invoice_items')
        .select('id, item_name, quantity, unit_price, total_amount, created_at, invoice_id, invoices!inner(patient_id, clinic_id, invoice_number, invoice_date)')
        .eq('invoices.patient_id', patientId).eq('invoices.clinic_id', clinicId)
        .in('item_type', ['product', 'medicine', 'pharmacy', 'consumable', 'retail'])
        .order('created_at', { ascending: false });
      return data || [];
    },
  });

  const groups = useMemo(() => {
    const m = new Map<string, any>();
    for (const it of (data || []) as any[]) {
      const key = (it.item_name || 'Product').trim().toLowerCase();
      const d = it.invoices?.invoice_date || it.created_at;
      const g = m.get(key) || { name: it.item_name || 'Product', times: 0, qty: 0, spent: 0, last: d, lastItem: it, items: [] as any[] };
      g.times += 1; g.qty += Number(it.quantity || 0); g.spent += Number(it.total_amount || 0); g.items.push(it);
      if (new Date(d) > new Date(g.last)) { g.last = d; g.lastItem = it; }
      m.set(key, g);
    }
    return [...m.values()].sort((a, b) => +new Date(b.last) - +new Date(a.last));
  }, [data]);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading products...</div>;

  const filtered = groups.filter(g => g.name.toLowerCase().includes(q.trim().toLowerCase()));
  const spent = groups.reduce((s, g) => s + g.spent, 0);
  const dueSoon = groups.filter(g => differenceInDays(addDays(new Date(g.last), REFILL_DAYS), new Date()) <= 7).length;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Products ({groups.length})</h3>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-border bg-card p-3"><div className="text-xs text-muted-foreground">Products bought</div><div className="text-xl font-semibold text-foreground">{groups.length}</div></div>
        <div className="rounded-xl border border-border bg-card p-3"><div className="text-xs text-muted-foreground">Total spent</div><div className="text-xl font-semibold tabular-nums text-scoring-excellent">{inr(spent)}</div></div>
        <div className={`rounded-xl border p-3 ${dueSoon ? 'border-scoring-average/40 bg-scoring-average/10' : 'border-border bg-card'}`}><div className="text-xs text-muted-foreground">Repurchase due</div><div className={`text-xl font-semibold ${dueSoon ? 'text-scoring-average' : 'text-foreground'}`}>{dueSoon}</div></div>
      </div>

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="h-10 pl-9" placeholder="Search product" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.slice((page - 1) * PAGE, page * PAGE).map(g => {
          const next = addDays(new Date(g.last), REFILL_DAYS);
          const left = differenceInDays(next, new Date());
          return (
            <button key={g.name} onClick={() => setDetail(g.lastItem)} className="text-left rounded-2xl border border-border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center h-9 w-9 rounded-xl bg-accent text-accent-foreground shrink-0"><Package className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-foreground truncate">{g.name}</div>
                  <div className="text-xs text-muted-foreground">Bought {g.times}× · {g.qty} unit{g.qty === 1 ? '' : 's'} · {inr(g.spent)}</div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Last bought {format(new Date(g.last), 'dd MMM yyyy')}</span>
                {left <= 7
                  ? <Badge variant="outline" className="text-xs border-scoring-average/40 bg-scoring-average/10 text-scoring-average"><RotateCcw className="h-3 w-3 mr-1" />{left < 0 ? 'Repurchase overdue' : `Repurchase in ${left}d`}</Badge>
                  : <span className="text-muted-foreground">Next ~{format(next, 'dd MMM')}</span>}
              </div>
            </button>
          );
        })}
        {!filtered.length && <div className="md:col-span-2 text-center text-sm text-muted-foreground py-8 rounded-2xl border border-dashed border-border">No product purchases found</div>}
      </div>
      <TabPager currentPage={page} pageSize={PAGE} totalItems={filtered.length} onPageChange={setPage} />
      <p className="text-xs text-muted-foreground">Repurchase dates assume one product lasts about {REFILL_DAYS} days.</p>

      <EntityDetailSheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.item_name || 'Product'}
        subtitle={detail?.invoices?.invoice_number ? `Invoice ${detail.invoices.invoice_number}` : ''}
        entity={detail} type="product" hiddenKeys={['invoices']} />
    </div>
  );
};

export default ProductsTab;
