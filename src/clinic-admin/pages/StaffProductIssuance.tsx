import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, ArrowRightLeft, Search, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

export default function StaffProductIssuance() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const [items, setItems] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showDialog, setShowDialog] = useState(false);

  const [form, setForm] = useState({
    inventory_item_id: '',
    issued_by: '',
    issued_to: '',
    quantity: 0,
    unit: '',
    issued_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    notes: '',
  });

  useEffect(() => {
    if (clinic?.id) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinic?.id, selectedBranchId]);

  async function load() {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const [itemsRes, staffRes, issuesRes] = await Promise.all([
        supabase.from('inventory_items').select('id, item_name, unit_of_measure, item_category').eq('clinic_id', clinic.id).eq('is_active', true).order('item_name'),
        loadClinicDoctors(clinic.id).then(data => ({ data })),
        supabase.from('stock_issues' as any).select('*').eq('clinic_id', clinic.id).order('issued_at', { ascending: false }).limit(200),
      ]);
      setItems(itemsRes.data ?? []);
      setStaff(staffRes.data ?? []);
      setIssues(issuesRes.data ?? []);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }

  const staffMap = useMemo(() => {
    const m = new Map<string, string>();
    staff.forEach(s => m.set(s.user_id, s.full_name || 'Staff'));
    return m;
  }, [staff]);

  const itemMap = useMemo(() => {
    const m = new Map<string, any>();
    items.forEach(i => m.set(i.id, i));
    return m;
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return issues;
    return issues.filter(r => {
      const item = itemMap.get(r.inventory_item_id);
      return (
        item?.item_name?.toLowerCase().includes(q) ||
        staffMap.get(r.issued_by)?.toLowerCase().includes(q) ||
        staffMap.get(r.issued_to)?.toLowerCase().includes(q)
      );
    });
  }, [issues, search, itemMap, staffMap]);

  function onSelectItem(id: string) {
    const it = itemMap.get(id);
    setForm(f => ({ ...f, inventory_item_id: id, unit: it?.unit_of_measure || f.unit }));
  }

  async function handleSubmit() {
    if (!clinic?.id) return;
    if (!form.inventory_item_id || !form.issued_by || !form.issued_to || form.quantity <= 0) {
      toast.error('Fill all required fields');
      return;
    }
    if (form.issued_by === form.issued_to) {
      toast.error('Issued By and Issued To must differ');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from('stock_issues' as any).insert({
        clinic_id: clinic.id,
        branch_id: selectedBranchId || null,
        inventory_item_id: form.inventory_item_id,
        issued_by: form.issued_by,
        issued_to: form.issued_to,
        quantity: form.quantity,
        unit: form.unit || null,
        issued_at: new Date(form.issued_at).toISOString(),
        notes: form.notes || null,
      } as any);
      if (error) throw error;
      toast.success('Product issued');
      setShowDialog(false);
      setForm({
        inventory_item_id: '',
        issued_by: '',
        issued_to: '',
        quantity: 0,
        unit: '',
        issued_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        notes: '',
      });
      load();
    } catch (e: any) {
      toast.error(e.message || 'Failed to issue');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">
            <ArrowRightLeft className="h-6 w-6 text-primary" />
            Staff Product Issuance
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Record handovers of consumable products between staff members.
          </p>
        </div>
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Issue Product</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Issue Product</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Product *</Label>
                <Select value={form.inventory_item_id} onValueChange={onSelectItem}>
                  <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    {items.filter(i => i.item_category !== 'retail').map(i => (
                      <SelectItem key={i.id} value={i.id}>{i.item_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">Retail-only products cannot be issued.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Quantity *</Label>
                  <Input type="number" min={0} value={form.quantity} onChange={e => setForm({ ...form, quantity: parseFloat(e.target.value) || 0 })} />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} placeholder="ml, g, unit" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Issued By *</Label>
                  <Select value={form.issued_by} onValueChange={v => setForm({ ...form, issued_by: v })}>
                    <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                    <SelectContent>
                      {staff.map(s => <SelectItem key={s.user_id} value={s.user_id}>{staffMap.get(s.user_id)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Issued To *</Label>
                  <Select value={form.issued_to} onValueChange={v => setForm({ ...form, issued_to: v })}>
                    <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                    <SelectContent>
                      {staff.map(s => <SelectItem key={s.user_id} value={s.user_id}>{staffMap.get(s.user_id)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Date & Time</Label>
                <Input type="datetime-local" value={form.issued_at} onChange={e => setForm({ ...form, issued_at: e.target.value })} />
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
              <Button className="w-full" onClick={handleSubmit} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Issue
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Issue History</CardTitle>
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search product or staff…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin inline mr-2" />Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">No issues recorded yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Issued By</TableHead>
                  <TableHead>Issued To</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="text-sm">{format(new Date(r.issued_at), 'MMM d, yyyy HH:mm')}</TableCell>
                    <TableCell className="font-medium">{itemMap.get(r.inventory_item_id)?.item_name ?? '—'}</TableCell>
                    <TableCell><Badge variant="secondary">{r.quantity} {r.unit ?? ''}</Badge></TableCell>
                    <TableCell>{staffMap.get(r.issued_by) ?? '—'}</TableCell>
                    <TableCell>{staffMap.get(r.issued_to) ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.notes ?? ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
