import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, Save, Search, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';

interface Proc { id: string; procedure_name: string; procedure_category: string; base_price: number | null }

/** Per-branch consumables cost for each service; feeds the Branch P&L cost of goods. */
export default function BranchCostingPage() {
  const { clinic } = useClinic();
  const [branches, setBranches] = useState<{ id: string; branch_name: string }[]>([]);
  const [branchId, setBranchId] = useState('');
  const [procs, setProcs] = useState<Proc[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<Record<string, number>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!clinic?.id) return;
    (async () => {
      const [{ data: b }, { data: p }] = await Promise.all([
        supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinic.id).eq('is_active', true).order('branch_name'),
        supabase.from('clinic_procedures').select('id, procedure_name, procedure_category, base_price').eq('clinic_id', clinic.id).eq('is_active', true).order('procedure_name'),
      ]);
      setBranches(b || []);
      setProcs((p as Proc[]) || []);
      if (b?.length) setBranchId((cur) => cur || b[0].id);
      else setLoading(false);
    })();
  }, [clinic?.id]);

  useEffect(() => {
    if (!clinic?.id || !branchId) return;
    setLoading(true);
    (async () => {
      const [{ data: costs }, { data: overrides }] = await Promise.all([
        supabase.from('branch_procedure_costs' as any).select('procedure_id, consumables_cost').eq('branch_id', branchId) as any,
        supabase.from('branch_price_overrides').select('procedure_id, override_price').eq('branch_id', branchId).eq('is_active', true),
      ]);
      const s: Record<string, number> = {};
      (costs || []).forEach((c: any) => { s[c.procedure_id] = Number(c.consumables_cost || 0); });
      const pr: Record<string, number> = {};
      (overrides || []).forEach((o: any) => { pr[o.procedure_id] = Number(o.override_price || 0); });
      setSaved(s); setPrices(pr); setDrafts({}); setLoading(false);
    })();
  }, [clinic?.id, branchId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return procs.filter((p) => !q || p.procedure_name.toLowerCase().includes(q) || (p.procedure_category || '').toLowerCase().includes(q));
  }, [procs, search]);

  const dirtyIds = Object.keys(drafts).filter((id) => (Number(drafts[id]) || 0) !== (saved[id] ?? 0) || (drafts[id] !== '' && saved[id] === undefined));

  const saveAll = async () => {
    if (!clinic?.id || !branchId || dirtyIds.length === 0) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const toUpsert = dirtyIds.filter((id) => drafts[id] !== '').map((id) => ({
        clinic_id: clinic.id, branch_id: branchId, procedure_id: id,
        consumables_cost: Math.max(0, Number(drafts[id]) || 0), updated_by: user?.id ?? null,
      }));
      const toDelete = dirtyIds.filter((id) => drafts[id] === '' && saved[id] !== undefined);
      if (toUpsert.length) {
        const { error } = await (supabase.from('branch_procedure_costs' as any).upsert(toUpsert as any, { onConflict: 'branch_id,procedure_id' }) as any);
        if (error) throw error;
      }
      if (toDelete.length) {
        const { error } = await (supabase.from('branch_procedure_costs' as any).delete().eq('branch_id', branchId).in('procedure_id', toDelete) as any);
        if (error) throw error;
      }
      const next = { ...saved };
      toUpsert.forEach((r) => { next[r.procedure_id] = r.consumables_cost; });
      toDelete.forEach((id) => { delete next[id]; });
      setSaved(next); setDrafts({});
      toast.success(`Saved ${toUpsert.length + toDelete.length} cost(s)`);
    } catch (e: any) {
      toast.error(e.message || 'Could not save costs');
    } finally {
      setSaving(false);
    }
  };

  const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-heading-sm font-semibold text-foreground">Branch service costs</h1>
          <p className="text-body-sm text-muted-foreground">Enter what each service costs this branch in consumables per session. The Branch P&L report uses these to show real margins.</p>
        </div>
        <Button asChild variant="outline"><Link to="/clinic-admin/branch-pl"><BarChart3 className="h-4 w-4 mr-2" />Branch P&L</Link></Button>
      </div>

      <Card>
        <CardContent className="pt-4 flex flex-wrap items-end gap-4">
          <div className="w-64">
            <Label className="text-xs">Branch</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger className="h-10"><SelectValue placeholder="Choose branch" /></SelectTrigger>
              <SelectContent>{branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Label className="text-xs">Search services</Label>
            <Search className="absolute left-3 bottom-3 h-4 w-4 text-muted-foreground" />
            <Input className="h-10 pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or category" />
          </div>
          <Button onClick={saveAll} disabled={saving || dirtyIds.length === 0} className="h-10">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save {dirtyIds.length > 0 ? `(${dirtyIds.length})` : ''}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Services ({rows.length})</CardTitle></CardHeader>
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : branches.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">Add a branch first to enter branch costs.</CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead className="text-right">Patient price</TableHead>
                <TableHead className="text-right w-44">Consumables cost / session</TableHead>
                <TableHead className="text-right">Margin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => {
                const price = prices[p.id] ?? Number(p.base_price || 0);
                const draft = drafts[p.id];
                const value = draft !== undefined ? draft : saved[p.id] !== undefined ? String(saved[p.id]) : '';
                const cost = value === '' ? null : Number(value) || 0;
                const margin = cost !== null && price > 0 ? ((price - cost) / price) * 100 : null;
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{p.procedure_name}</div>
                      <div className="text-xs text-muted-foreground">{p.procedure_category}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      {money(price)}{prices[p.id] !== undefined && <Badge variant="secondary" className="ml-2 text-[10px]">Branch price</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Input type="number" min={0} step="0.01" inputMode="decimal" className="h-10 text-right"
                        placeholder="Not set" value={value}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))} />
                    </TableCell>
                    <TableCell className="text-right">
                      {margin === null ? <span className="text-muted-foreground">—</span> : (
                        <Badge variant={margin >= 40 ? 'default' : margin >= 0 ? 'secondary' : 'destructive'}>{margin.toFixed(0)}%</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
