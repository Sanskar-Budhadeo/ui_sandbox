import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Ticket, TrendingUp, Wallet, AlarmClock, Send } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';

type StatusFilter = 'all' | 'active' | 'consumed' | 'expired' | 'cancelled';

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const statusVariant = (s: string) => {
  switch (s) {
    case 'active': return 'default';
    case 'consumed': return 'secondary';
    case 'expired': return 'destructive';
    case 'cancelled': return 'outline';
    default: return 'outline';
  }
};

const VoucherAnalytics: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sending, setSending] = useState(false);

  const sendExpiryReminders = async () => {
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-voucher-expiry-reminders', {
        body: { days_ahead: 30 },
      });
      if (error) throw error;
      const sent = (data?.results || []).filter((r: any) => r.sent).length;
      toast.success(`Reminders processed: ${data?.checked || 0} vouchers, ${sent} sent`);
    } catch (e: any) {
      toast.error(e.message || 'Failed to send reminders');
    } finally {
      setSending(false);
    }
  };

  const { data: vouchers = [], isLoading } = useQuery({
    queryKey: ['voucher-analytics', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('vouchers')
        .select('id, code, amount, redeemed_amount, balance_amount, status, valid_to, valid_from, patient_id, source_package_id, created_at, notes, patients:patient_id(first_name,last_name)')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data || [];
    },
  });

  const stats = useMemo(() => {
    const issued = vouchers.reduce((s, v: any) => s + Number(v.amount || 0), 0);
    const redeemed = vouchers.reduce((s, v: any) => s + Number(v.redeemed_amount || 0), 0);
    const outstanding = vouchers
      .filter((v: any) => v.status === 'active')
      .reduce((s, v: any) => s + Number(v.balance_amount || 0), 0);
    const expiringSoon = vouchers.filter((v: any) => {
      if (v.status !== 'active' || !v.valid_to) return false;
      const days = differenceInDays(new Date(v.valid_to), new Date());
      return days >= 0 && days <= 30;
    }).length;
    const utilisation = issued > 0 ? Math.round((redeemed / issued) * 100) : 0;
    return { issued, redeemed, outstanding, expiringSoon, utilisation, count: vouchers.length };
  }, [vouchers]);

  const filtered = useMemo(() => {
    return vouchers.filter((v: any) => {
      if (filter !== 'all' && v.status !== filter) return false;
      if (search) {
        const q = search.toLowerCase();
        const name = `${v.patients?.first_name || ''} ${v.patients?.last_name || ''}`.toLowerCase();
        if (!v.code?.toLowerCase().includes(q) && !name.includes(q)) return false;
      }
      return true;
    });
  }, [vouchers, filter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="sr-only">Voucher Analytics</h1>
          <p className="text-muted-foreground">Issuance, redemption, and outstanding liability across vouchers.</p>
        </div>
        <Button onClick={sendExpiryReminders} disabled={sending} variant="outline">
          <Send className="h-4 w-4 mr-2" />
          {sending ? 'Sending…' : 'Send Expiry Reminders (≤30d)'}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Issued</CardTitle>
            <Ticket className="h-4 w-4 text-category-cosmetic" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inr(stats.issued)}</div>
            <p className="text-xs text-muted-foreground">{stats.count} vouchers total</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Redeemed</CardTitle>
            <TrendingUp className="h-4 w-4 text-scoring-excellent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inr(stats.redeemed)}</div>
            <p className="text-xs text-muted-foreground">{stats.utilisation}% utilisation</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Outstanding Liability</CardTitle>
            <Wallet className="h-4 w-4 text-scoring-average" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inr(stats.outstanding)}</div>
            <p className="text-xs text-muted-foreground">Active voucher balance</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Expiring &le; 30d</CardTitle>
            <AlarmClock className="h-4 w-4 text-scoring-poor" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.expiringSoon}</div>
            <p className="text-xs text-muted-foreground">Active vouchers expiring soon</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Vouchers</CardTitle>
          </div>
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <Input
              placeholder="Search code or patient…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="md:w-64"
            />
            <Tabs value={filter} onValueChange={(v) => setFilter(v as StatusFilter)}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="consumed">Consumed</TabsTrigger>
                <TabsTrigger value="expired">Expired</TabsTrigger>
                <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-10 text-center text-muted-foreground">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">No vouchers match the filters.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead className="text-right">Issued</TableHead>
                  <TableHead className="text-right">Redeemed</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Valid To</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((v: any) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-mono text-xs">{v.code}</TableCell>
                    <TableCell>
                      {v.patients ? `${v.patients.first_name || ''} ${v.patients.last_name || ''}`.trim() : '—'}
                    </TableCell>
                    <TableCell className="text-right">{inr(Number(v.amount))}</TableCell>
                    <TableCell className="text-right">{inr(Number(v.redeemed_amount || 0))}</TableCell>
                    <TableCell className="text-right font-medium">{inr(Number(v.balance_amount || 0))}</TableCell>
                    <TableCell>{v.valid_to ? format(new Date(v.valid_to), 'dd MMM yyyy') : '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {v.source_package_id ? 'Package' : v.code?.startsWith('RFND-') ? 'Refund' : 'Manual'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(v.status) as any}>{v.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VoucherAnalytics;
