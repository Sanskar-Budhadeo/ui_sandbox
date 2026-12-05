import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Plus, Pencil, Trash2, TicketPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { VoucherTemplateFormDialog, VoucherTemplate } from '@/clinic-admin/components/vouchers/VoucherTemplateFormDialog';

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

const ManageVouchers: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherTemplate | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['voucher-templates', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('voucher_templates' as any)
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as VoucherTemplate[];
    },
  });

  const { data: memberships = [] } = useQuery({
    queryKey: ['membership-programs-lite', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('membership_programs').select('id,name').eq('clinic_id', clinicId!);
      return data || [];
    },
  });

  const { data: packages = [] } = useQuery({
    queryKey: ['treatment-packages-lite', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('treatment_packages').select('id,name').eq('clinic_id', clinicId!);
      return data || [];
    },
  });

  const linkLabel = (t?: string | null, id?: string | null) => {
    if (!t || !id) return '—';
    const src: any[] = t === 'membership' ? (memberships as any[]) : (packages as any[]);
    return src.find(x => x.id === id)?.name || t;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r => r.name?.toLowerCase().includes(q) || r.template_type?.toLowerCase().includes(q));
  }, [rows, search]);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('voucher_templates' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Deleted');
      qc.invalidateQueries({ queryKey: ['voucher-templates', clinicId] });
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(e.message || 'Delete failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="sr-only"><TicketPlus className="h-6 w-6" /> Manage Vouchers</h1>
          <p className="text-muted-foreground">Create and manage Voucher & Prepaid templates that can be sold to patients.</p>
        </div>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Add Voucher / Prepaid
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Templates</CardTitle>
          <Input
            placeholder="Search by name or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-10 text-center text-muted-foreground">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">No templates yet. Click "Add Voucher / Prepaid" to create one.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Actual</TableHead>
                  <TableHead className="text-right">Offer</TableHead>
                  <TableHead className="text-right">Duration</TableHead>
                  <TableHead>Linked</TableHead>
                  <TableHead>Tax</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Badge variant={r.template_type === 'prepaid' ? 'default' : 'secondary'} className="capitalize">
                        {r.template_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right">{inr(Number(r.actual_price))}</TableCell>
                    <TableCell className="text-right">{inr(Number(r.offer_price))}</TableCell>
                    <TableCell className="text-right">{r.duration_days} days</TableCell>
                    <TableCell>{linkLabel(r.link_type, r.link_id)}</TableCell>
                    <TableCell>
                      {r.tax_enabled ? (
                        <span className="text-xs">
                          {r.tax_phase === 'on_sell' ? `On Sell (${r.tax_mode})` : 'On Redeem'}
                          {r.tax_type ? ` · ${r.tax_type}` : ''}
                        </span>
                      ) : <span className="text-muted-foreground text-xs">None</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.is_active ? 'default' : 'outline'}>
                        {r.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(r); setFormOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setDeleteId(r.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <VoucherTemplateFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        clinicId={clinicId!}
        initial={editing}
        memberships={memberships as any}
        packages={packages as any}
        onSaved={() => qc.invalidateQueries({ queryKey: ['voucher-templates', clinicId] })}
      />

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete template?</AlertDialogTitle>
            <AlertDialogDescription>
              This won't affect any vouchers already sold to customers. Their benefits remain intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMutation.mutate(deleteId)}>
              Yes, delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ManageVouchers;
