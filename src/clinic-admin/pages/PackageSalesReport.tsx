import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExportButtons } from '@/components/common/ExportButtons';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { Package, ShoppingCart, TrendingUp, Users } from 'lucide-react';

const statusColors: Record<string, string> = {
  active: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
  completed: 'bg-primary/10 text-primary border-primary/30',
  expired: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
  cancelled: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30',
};

export default function PackageSalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [payView, setPayView] = useState<'all' | 'collected' | 'pending'>('all');

  const { data: sales = [], isLoading } = useQuery({
    queryKey: ['package-sales', clinicId, statusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let q = supabase
        .from('patient_packages')
        .select('*, invoices(invoice_number, payment_status, paid_amount, balance_amount, total_amount)')
        .eq('clinic_id', clinicId)
        .order('purchase_date', { ascending: false, nullsFirst: false });
      const { data: raw, error } = await q;
      if (error) throw error;

      const rows: any[] = raw || [];
      const ids = rows.map((r) => r.id);
      const pkgIds = Array.from(new Set(rows.map((r) => r.package_id).filter(Boolean)));
      const patIds = Array.from(new Set(rows.map((r) => r.patient_id).filter(Boolean)));
      const [{ data: pkgs }, { data: pats }, { data: usage }] = await Promise.all([
        pkgIds.length ? supabase.from('treatment_packages').select('id, package_name, selling_price, total_sessions').in('id', pkgIds) : Promise.resolve({ data: [] as any[] }),
        patIds.length ? supabase.from('profiles').select('id, full_name, phone').in('id', patIds) : Promise.resolve({ data: [] as any[] }),
        ids.length ? supabase.from('package_session_usage').select('patient_package_id, session_date, created_at, status').in('patient_package_id', ids) : Promise.resolve({ data: [] as any[] }),
      ]);
      const pkgMap = new Map((pkgs || []).map((p: any) => [p.id, p]));
      const patMap = new Map((pats || []).map((p: any) => [p.id, p]));
      const useMap = new Map<string, { count: number; last: string | null }>();
      (usage || []).forEach((u: any) => {
        if (u.status && ['cancelled', 'reversed'].includes(u.status)) return;
        const cur = useMap.get(u.patient_package_id) || { count: 0, last: null };
        const d = u.session_date || u.created_at;
        cur.count += 1;
        if (d && (!cur.last || d > cur.last)) cur.last = d;
        useMap.set(u.patient_package_id, cur);
      });
      const today = new Date().toISOString().slice(0, 10);
      let data = rows.map((r) => {
        const pkg: any = pkgMap.get(r.package_id);
        const total = r.total_sessions ?? pkg?.total_sessions ?? 0;
        const u = useMap.get(r.id);
        const used = Math.max(r.sessions_used ?? 0, u?.count ?? 0);
        const remaining = Math.max(total - used, 0);
        let status = r.status || 'active';
        if (status === 'active' && total > 0 && remaining === 0) status = 'completed';
        else if (status === 'active' && r.valid_until && r.valid_until.slice(0, 10) < today) status = 'expired';
        const inv: any = r.invoices;
        const price = Number(r.purchase_price ?? pkg?.selling_price ?? 0);
        const billed = inv ? Number(inv.total_amount || price) : price;
        const collected = inv ? Number(inv.paid_amount || 0) : price; // legacy sales without invoice link were paid at sale time
        const pending = Math.max(billed - collected, 0);
        const payment_state = billed <= 0 ? 'collected' : collected <= 0 ? 'pending' : pending > 0 ? 'partial' : 'collected';
        return { ...r, billed, collected, pending, payment_state, invoice_number: inv?.invoice_number || null, treatment_packages: pkg, profiles: patMap.get(r.patient_id), purchased_at: r.purchase_date || r.created_at,
          total_sessions: total, sessions_used: used, sessions_remaining: remaining, last_redeemed: u?.last || null, status };
      });
      if (statusFilter && statusFilter !== 'all') data = data.filter((r) => r.status === statusFilter);

      // Resolve "Sold By" via the patient's most recent package invoice for this clinic
      const patientIds = Array.from(new Set((data || []).map((r: any) => r.patient_id).filter(Boolean)));
      const sellerByPatient = new Map<string, string>();
      if (patientIds.length > 0) {
        const { data: invs } = await supabase
          .from('invoices')
          .select('patient_id, sold_by_user_id, created_at')
          .eq('clinic_id', clinicId)
          .in('patient_id', patientIds)
          .not('sold_by_user_id', 'is', null)
          .order('created_at', { ascending: false });
        (invs || []).forEach((i: any) => {
          if (!sellerByPatient.has(i.patient_id)) sellerByPatient.set(i.patient_id, i.sold_by_user_id);
        });
        // Fallback: the doctor/therapist recorded on the package itself
        (data || []).forEach((r: any) => {
          const own = r.sold_by || r.doctor_id || r.therapist_id;
          if (own) sellerByPatient.set(`pkg:${r.id}`, own);
        });
        const sellerIds = Array.from(new Set(sellerByPatient.values()));
        if (sellerIds.length > 0) {
          const { data: profs } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', sellerIds);
          const nameMap = new Map((profs || []).map((p: any) => [p.id, p.full_name || p.email?.split('@')[0] || '—']));
          return (data || []).map((r: any) => ({
            ...r,
            sold_by_name: nameMap.get(sellerByPatient.get(`pkg:${r.id}`) || '') || nameMap.get(sellerByPatient.get(r.patient_id) || '') || null,
          }));
        }
      }
      return data || [];
    },
    enabled: !!clinicId,
  });

  const filtered = sales.filter((s: any) => {
    if (payView === 'collected' && s.payment_state !== 'collected') return false;
    if (payView === 'pending' && s.payment_state === 'collected') return false;
    if (!search) return true;
    const name = (s.profiles as any)?.full_name || '';
    const pkg = (s.treatment_packages as any)?.package_name || '';
    return name.toLowerCase().includes(search.toLowerCase()) || pkg.toLowerCase().includes(search.toLowerCase());
  });

  const totalRevenue = filtered.reduce((sum: number, s: any) => sum + (s.purchase_price || (s.treatment_packages as any)?.selling_price || 0), 0);
  const totalCollected = sales.reduce((a: number, s: any) => a + (s.collected || 0), 0);
  const totalPending = sales.reduce((a: number, s: any) => a + (s.pending || 0), 0);
  const pendingCount = sales.filter((s: any) => s.payment_state !== 'collected').length;
  const collectedCount = sales.length - pendingCount;
  const payBadge: Record<string, string> = {
    collected: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
    partial: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
    pending: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30',
  };
  const payLabel: Record<string, string> = { collected: 'Collected', partial: 'Part paid', pending: 'Pending' };
  const activeCount = filtered.filter((s: any) => s.status === 'active').length;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <ExportButtons name="Package Sales" rows={() => filtered.map((s: any) => ({
          Date: s.purchase_date || s.created_at,
          Patient: (s.profiles as any)?.full_name || '',
          Package: (s.treatment_packages as any)?.package_name || '',
          Price: s.purchase_price || (s.treatment_packages as any)?.selling_price || 0,
          'Total sessions': s.total_sessions,
          'Sessions used': s.sessions_used,
          'Sessions remaining': s.sessions_remaining,
          'Last redeemed': s.last_redeemed,
          'Valid until': s.valid_until || 'Lifetime',
          Status: s.status,
          'Sold by': s.sold_by_name || '',
          Invoice: s.invoice_number || '',
          Billed: s.billed,
          Collected: s.collected,
          Pending: s.pending,
          'Payment status': payLabel[s.payment_state] || '',
        }))} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Sales</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold flex items-center gap-2"><ShoppingCart className="h-5 w-5 text-primary" />{filtered.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold flex items-center gap-2"><TrendingUp className="h-5 w-5 text-scoring-excellent" />₹{totalRevenue.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Active Packages</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold flex items-center gap-2"><Package className="h-5 w-5 text-primary" />{activeCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Unique Patients</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold flex items-center gap-2"><Users className="h-5 w-5 text-muted-foreground" />{new Set(filtered.map((s: any) => s.patient_id)).size}</div></CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {([
          ['all', 'All packages', `${sales.length} packages`, null],
          ['collected', 'Collected', `₹${totalCollected.toLocaleString('en-IN')}`, `${collectedCount} fully paid`],
          ['pending', 'Pending', `₹${totalPending.toLocaleString('en-IN')}`, `${pendingCount} with dues`],
        ] as const).map(([key, label, value, sub]) => (
          <button key={key} type="button" onClick={() => setPayView(key)}
            className={`text-left rounded-2xl border p-4 transition-colors ${payView === key ? 'border-primary bg-accent' : 'border-border bg-card hover:bg-muted/50'}`}>
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className={`text-xl font-bold ${key === 'pending' ? 'text-scoring-poor' : key === 'collected' ? 'text-scoring-excellent' : 'text-foreground'}`}>{value}</div>
            {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
          </button>
        ))}
      </div>

      <div className="flex gap-3 items-center">
        <Input placeholder="Search patient or package…" value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs" />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Package</TableHead>
                <TableHead>Sold By</TableHead>
                <TableHead>Purchased</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Collected</TableHead>
                <TableHead>Pending</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Sessions (used/total)</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Last redeemed</TableHead>
                <TableHead>Valid Until</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={13} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={13} className="text-center py-8 text-muted-foreground">No package sales found</TableCell></TableRow>
              ) : filtered.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{(s.profiles as any)?.full_name || '—'}</div>
                    <div className="text-xs text-muted-foreground">{(s.profiles as any)?.phone || ''}</div>
                  </TableCell>
                  <TableCell>{(s.treatment_packages as any)?.package_name || '—'}</TableCell>
                  <TableCell className="text-xs">{s.sold_by_name || '—'}</TableCell>
                  <TableCell>{s.purchased_at ? format(new Date(s.purchased_at), 'dd MMM yyyy') : '—'}</TableCell>
                  <TableCell>₹{(s.purchase_price || (s.treatment_packages as any)?.selling_price || 0).toLocaleString()}</TableCell>
                  <TableCell className="text-scoring-excellent">₹{Number(s.collected || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell className={s.pending > 0 ? 'text-scoring-poor font-medium' : 'text-muted-foreground'}>₹{Number(s.pending || 0).toLocaleString('en-IN')}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={payBadge[s.payment_state] || ''}>{payLabel[s.payment_state] || '—'}</Badge>
                    {s.invoice_number && <div className="text-[10px] text-muted-foreground mt-0.5">{s.invoice_number}</div>}
                  </TableCell>
                  <TableCell>{s.sessions_used ?? 0}/{s.total_sessions || '—'}</TableCell>
                  <TableCell>{s.sessions_remaining ?? '—'}</TableCell>
                  <TableCell>{s.last_redeemed ? format(new Date(s.last_redeemed), 'dd MMM yyyy') : '—'}</TableCell>
                  <TableCell>{s.valid_until ? format(new Date(s.valid_until), 'dd MMM yyyy') : '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColors[s.status] || ''}>
                      {s.status || 'unknown'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
