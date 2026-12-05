import React from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KpiTile, inr } from './Kit360';
import { IndianRupee, Wallet, Users, Activity, Loader2 } from 'lucide-react';

const iso = (d: Date) => d.toLocaleDateString('en-CA');
const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const PRESETS = [
  { v: 'today', l: 'Today', f: () => [iso(new Date()), iso(new Date())] },
  { v: '7', l: 'Last 7 days', f: () => [ago(6), iso(new Date())] },
  { v: '30', l: 'Last 30 days', f: () => [ago(29), iso(new Date())] },
  { v: 'month', l: 'This month', f: () => { const d = new Date(); return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(d)]; } },
];
const ROLES = ['doctor', 'therapist', 'receptionist', 'counsellor', 'nurse', 'manager'];

export function TeamPerformance360({ clinicId, branchId }: { clinicId: string; branchId: string | null }) {
  const [from, setFrom] = React.useState(ago(29));
  const [to, setTo] = React.useState(iso(new Date()));
  const [role, setRole] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [q, setQ] = React.useState('');
  const [sort, setSort] = React.useState('business');
  const [size, setSize] = React.useState(25);
  const [page, setPage] = React.useState(0);
  React.useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => setPage(0), [from, to, role, q, sort, size, branchId]);

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['team-perf', clinicId, branchId, from, to, role, q, sort, size, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_clinic_team_performance', {
        p_clinic_id: clinicId, p_branch_id: branchId || null, p_from: from, p_to: to,
        p_role: role === 'all' ? null : role, p_search: q || null, p_sort: sort, p_limit: size, p_offset: page * size,
      });
      if (error) throw error;
      return data as any;
    },
  });
  const rows: any[] = data?.rows || [];
  const total = Number(data?.total) || 0;
  const t = data?.totals || {};
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile icon={IndianRupee} label="Business generated" value={inr(Number(t.business) || 0)} />
        <KpiTile icon={Wallet} label="Commission earned" value={inr(Number(t.commission) || 0)} />
        <KpiTile icon={Activity} label="Treatments performed" value={String(Number(t.treated) || 0)} />
        <KpiTile icon={Users} label="Patients handled" value={String(Number(t.patients) || 0)} />
      </div>
      <Card className="rounded-2xl border-border/60"><CardContent className="flex flex-wrap items-end gap-2 p-3">
        <Select onValueChange={(v) => { const [a, b] = PRESETS.find((p) => p.v === v)!.f(); setFrom(a); setTo(b); }}>
          <SelectTrigger className="h-10 w-36"><SelectValue placeholder="Quick range" /></SelectTrigger>
          <SelectContent>{PRESETS.map((p) => <SelectItem key={p.v} value={p.v}>{p.l}</SelectItem>)}</SelectContent>
        </Select>
        <Input type="date" aria-label="From" className="h-10 w-40" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <Input type="date" aria-label="To" className="h-10 w-40" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger className="h-10 w-36"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All roles</SelectItem>{ROLES.map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-10 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="business">Sort: Business</SelectItem><SelectItem value="commission">Sort: Commission</SelectItem>
            <SelectItem value="patients">Sort: Patients</SelectItem><SelectItem value="treated">Sort: Treated</SelectItem>
            <SelectItem value="completed">Sort: Completed</SelectItem>
          </SelectContent>
        </Select>
        <Input placeholder="Search team member…" className="h-10 min-w-48 flex-1" value={search} onChange={(e) => setSearch(e.target.value)} />
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </CardContent></Card>
      <Card className="rounded-2xl border-border/60"><CardContent className="overflow-x-auto p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Team member</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Patients</TableHead>
            <TableHead className="text-right">Consults</TableHead><TableHead className="text-right">Treated</TableHead>
            <TableHead className="text-right">Completed</TableHead><TableHead className="text-right">Items sold</TableHead>
            <TableHead className="text-right">Products sold</TableHead><TableHead className="text-right">Business</TableHead>
            <TableHead className="text-right">Commission</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={10} className="py-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>}
            {error && <TableRow><TableCell colSpan={10} className="py-8 text-center text-destructive">Couldn't load team performance. Try again.</TableCell></TableRow>}
            {!isLoading && !error && rows.length === 0 && <TableRow><TableCell colSpan={10} className="py-8 text-center text-muted-foreground">No team members match these filters</TableCell></TableRow>}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}{!r.active && <Badge variant="secondary" className="ml-2">Inactive</Badge>}</TableCell>
                <TableCell className="capitalize">{String(r.roles || '').replace(/_/g, ' ')}</TableCell>
                <TableCell className="text-right">{r.patients}</TableCell>
                <TableCell className="text-right">{r.consults}</TableCell>
                <TableCell className="text-right">{r.treated}</TableCell>
                <TableCell className="text-right">{r.completed}{r.booked ? <span className="text-muted-foreground"> / {r.booked}</span> : null}</TableCell>
                <TableCell className="text-right">{r.items_sold}</TableCell>
                <TableCell className="text-right">{inr(Number(r.products_sold) || 0)}</TableCell>
                <TableCell className="text-right font-semibold">{inr(Number(r.business) || 0)}</TableCell>
                <TableCell className="text-right text-primary">{inr(Number(r.commission) || 0)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent></Card>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{total} team members · page {page + 1} of {pages}</span>
        <div className="flex items-center gap-2">
          <Select value={String(size)} onValueChange={(v) => setSize(Number(v))}>
            <SelectTrigger className="h-9 w-24"><SelectValue /></SelectTrigger>
            <SelectContent>{[10, 25, 50].map((n) => <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
