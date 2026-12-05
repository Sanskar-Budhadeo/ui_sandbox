import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  ShieldCheck, Loader2, Search, RefreshCw, LockOpen, Lock, Wallet, Receipt,
} from 'lucide-react';

interface AuditRow {
  id: string;
  event_type: string;
  amount: number | null;
  balance_after: number | null;
  reference_type: string | null;
  reference_id: string | null;
  actor_user_id: string | null;
  occurred_at: string;
  details: Record<string, unknown> | null;
}

const EVENT_LABELS: Record<string, string> = {
  register_opened: 'Register opened',
  register_closed: 'Register closed & reconciled',
  petty_cash_in: 'Petty cash in',
  petty_cash_out: 'Petty cash out',
  petty_cash_expense: 'Petty cash expense',
  invoice_settlement: 'Invoice settled',
  invoice_refund: 'Refund issued',
};

const eventIcon = (event: string) => {
  if (event === 'register_opened') return <LockOpen className="h-4 w-4 text-primary" />;
  if (event === 'register_closed') return <Lock className="h-4 w-4 text-scoring-average" />;
  if (event.startsWith('petty_cash')) return <Wallet className="h-4 w-4 text-category-cosmetic" />;
  return <Receipt className="h-4 w-4 text-scoring-excellent" />;
};

const FILTERS: { key: string; label: string; match: (e: string) => boolean }[] = [
  { key: 'all', label: 'Everything', match: () => true },
  { key: 'register', label: 'Open / close', match: (e) => e.startsWith('register_') },
  { key: 'petty', label: 'Petty cash', match: (e) => e.startsWith('petty_cash') },
  { key: 'invoice', label: 'Settlements', match: (e) => e.startsWith('invoice_') },
];

export const CashRegisterAudit: React.FC = () => {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [staffNames, setStaffNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('cash_register_audit_log')
        .select('id, event_type, amount, balance_after, reference_type, reference_id, actor_user_id, occurred_at, details')
        .order('occurred_at', { ascending: false })
        .limit(300);
      if (error) throw error;
      const list = (data || []) as unknown as AuditRow[];
      setRows(list);

      const ids = Array.from(new Set(list.map(r => r.actor_user_id).filter(Boolean))) as string[];
      if (ids.length) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', ids);
        const map: Record<string, string> = {};
        (profiles || []).forEach((p: any) => { map[p.id] = p.full_name || 'Staff member'; });
        setStaffNames(map);
      }
    } catch (error: any) {
      console.error('Error loading cash audit log', error);
      toast.error(error.message || 'Failed to load the cash register audit log');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const matcher = FILTERS.find(f => f.key === filter)?.match ?? (() => true);
    const q = search.trim().toLowerCase();
    return rows.filter(r => {
      if (!matcher(r.event_type)) return false;
      if (!q) return true;
      const blob = [
        EVENT_LABELS[r.event_type] || r.event_type,
        staffNames[r.actor_user_id || ''] || '',
        JSON.stringify(r.details || {}),
      ].join(' ').toLowerCase();
      return blob.includes(q);
    });
  }, [rows, filter, search, staffNames]);

  const describe = (row: AuditRow) => {
    const d = (row.details || {}) as any;
    if (row.event_type === 'register_opened') return `Opening float recorded for ${d.register_date || 'today'}`;
    if (row.event_type === 'register_closed') {
      const variance = Number(d.cash_variance ?? 0);
      return `Counted total against expected ${d.expected_closing_balance ?? '-'} · variance ${variance.toFixed(2)}`;
    }
    if (row.event_type.startsWith('petty_cash')) return `${d.category || 'Petty cash'} — ${d.description || 'No description'}`;
    if (row.event_type.startsWith('invoice_')) return `${d.invoice_number || 'Invoice'} · ${d.payment_method || 'payment'} · ${d.payment_number || ''}`;
    return '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="sr-only">Cash register audit log</h1>
          <p className="text-body-sm text-muted-foreground">
            Every register open and close, petty cash movement and invoice settlement, with the time and the staff member who did it.
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      <Card className="card-minimal">
        <CardHeader className="space-y-3">
          <CardTitle className="text-heading-sm">Activity</CardTitle>
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList>
              {FILTERS.map(f => (
                <TabsTrigger key={f.key} value={f.key}>{f.label}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by staff, invoice number or description"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading activity…
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-body-sm text-muted-foreground">
              Nothing recorded yet. Open a register, add a petty cash entry or take a payment and it will show up here.
            </p>
          ) : (
            <ScrollArea className="h-[540px] pr-2">
              <div className="space-y-2">
                {filtered.map(row => (
                  <div key={row.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                    <div className="p-2 bg-muted rounded-lg">{eventIcon(row.event_type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-body-sm font-medium">
                          {EVENT_LABELS[row.event_type] || row.event_type}
                        </span>
                        {row.amount != null && (
                          <Badge variant="secondary">₹{Number(row.amount).toFixed(2)}</Badge>
                        )}
                      </div>
                      <p className="text-body-xs text-muted-foreground truncate">{describe(row)}</p>
                      <p className="text-body-xs text-muted-foreground mt-1">
                        {format(new Date(row.occurred_at), 'dd MMM yyyy, hh:mm a')}
                        {' · '}
                        {staffNames[row.actor_user_id || ''] || 'Unknown staff'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CashRegisterAudit;
