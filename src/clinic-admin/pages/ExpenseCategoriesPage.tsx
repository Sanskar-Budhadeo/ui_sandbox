/**
 * Expense Heads master — Settings → Masters.
 *
 * The 24 standard heads are seeded and protected in the database: they cannot be
 * renamed or deleted, only switched off. Custom heads can be added, renamed,
 * switched off or removed by a clinic / accounts admin.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Plus, Pencil, Trash2, Loader2, Lock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';
import { toast } from 'sonner';
import { useExpenseHeads, ExpenseHead } from '@/hooks/useExpenseHeads';

/** Turn database guard errors into plain language. */
const friendlyError = (message?: string) => {
  const raw = message || '';
  if (/standard/i.test(raw) && /(rename|delete|modif)/i.test(raw)) {
    return 'Standard expense heads cannot be renamed or deleted — switch them off instead.';
  }
  if (/duplicate|unique/i.test(raw)) return 'An expense head with this name already exists.';
  return raw || 'Something went wrong. Please try again.';
};

export default function ExpenseCategoriesPage() {
  const { clinic, isClinicAdmin, isClinicOwner } = useClinic();
  const { staffProfile } = useStaffAuth();
  const qc = useQueryClient();
  const { heads, isLoading } = useExpenseHeads({ includeInactive: true });
  const [editing, setEditing] = useState<ExpenseHead | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Restrict custom category operations to Clinic Admin, Clinic Owner, or Accounts
  const isAccounts = staffProfile?.clinic_id === clinic?.id && staffProfile?.staff_role === 'accountant';
  const canManageCustom = isClinicAdmin || isClinicOwner || isAccounts;

  const invalidate = () => qc.invalidateQueries({ queryKey: ['expense-heads'] });

  const openNew = () => { 
    if (!canManageCustom) {
      toast.error('Only Clinic Administrators and Accounts staff can add custom expense heads.');
      return;
    }
    setEditing(null); setName(''); setCode(''); setOpen(true); 
  };

  const openEdit = (h: ExpenseHead) => {
    if (!canManageCustom) {
      toast.error('Only Clinic Administrators and Accounts staff can edit custom expense heads.');
      return;
    }
    setEditing(h); setName(h.category_name); setCode(h.category_code || ''); setOpen(true);
  };

  const save = async () => {
    if (!canManageCustom) {
      toast.error('Permission denied: Only Clinic Administrators and Accounts can manage custom heads.');
      return;
    }
    if (!name.trim()) { toast.error('Name is required'); return; }
    setSubmitting(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from('expense_categories')
          .update({ category_name: name.trim(), category_code: code.trim() || null })
          .eq('id', editing.id);
        if (error) throw error;
        toast.success('Expense head updated');
      } else {
        const { error } = await supabase
          .from('expense_categories')
          .insert({
            category_name: name.trim(),
            category_code: code.trim() || null,
            clinic_id: clinic?.id,
            is_active: true,
            is_standard: false,
          });
        if (error) throw error;
        toast.success('Expense head added');
      }
      setOpen(false);
      invalidate();
    } catch (err: any) {
      toast.error(friendlyError(err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (h: ExpenseHead, active: boolean) => {
    if (!canManageCustom) {
      toast.error('Only Clinic Administrators and Accounts can change expense heads.');
      return;
    }
    setBusyId(h.id);
    const { error } = await supabase
      .from('expense_categories')
      .update({ is_active: active })
      .eq('id', h.id);
    setBusyId(null);
    if (error) { toast.error(friendlyError(error.message)); return; }
    toast.success(active ? `${h.category_name} is available again` : `${h.category_name} switched off`);
    invalidate();
  };

  const remove = async (h: ExpenseHead) => {
    if (!canManageCustom) {
      toast.error('Permission denied: Only Clinic Administrators and Accounts can delete custom heads.');
      return;
    }
    if (h.is_standard) {
      toast.error('Standard heads cannot be deleted — switch them off instead.');
      return;
    }
    if (!confirm(`Delete expense head "${h.category_name}"?`)) return;
    const { error } = await supabase.from('expense_categories').delete().eq('id', h.id);
    if (error) { toast.error(friendlyError(error.message)); return; }
    toast.success('Expense head deleted');
    invalidate();
  };

  const activeCount = heads.filter((h) => h.is_active).length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Expense Heads</CardTitle>
            <p className="text-body-sm text-muted-foreground mt-1">
              {activeCount} of {heads.length} heads available on the expense entry screens.
              Staff can only pick from this list.
            </p>
          </div>
          {canManageCustom ? (
            <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Add Head</Button>
          ) : (
            <Badge variant="outline" className="text-xs text-muted-foreground">Admin / Accounts Only</Badge>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="w-32">Available</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {heads.map((h) => (
                  <TableRow key={h.id} className={h.is_active ? '' : 'opacity-60'}>
                    <TableCell className="font-medium">{h.category_name}</TableCell>
                    <TableCell className="text-muted-foreground">{h.category_code || '—'}</TableCell>
                    <TableCell>
                      {h.is_standard ? (
                        <Badge variant="secondary" className="gap-1">
                          <Lock className="h-3 w-3" /> Standard
                        </Badge>
                      ) : (
                        <Badge variant="outline">Custom</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={h.is_active}
                          disabled={busyId === h.id || !canManageCustom}
                          onCheckedChange={(v) => toggleActive(h, v)}
                          aria-label={`Toggle ${h.category_name}`}
                        />
                        <span className="text-body-xs text-muted-foreground">
                          {h.is_active ? 'On' : 'Off'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={h.is_standard || !canManageCustom}
                        title={h.is_standard ? 'Standard heads cannot be renamed' : !canManageCustom ? 'Admin / Accounts only' : 'Rename'}
                        onClick={() => openEdit(h)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={h.is_standard || !canManageCustom}
                        title={h.is_standard ? 'Standard heads cannot be deleted' : !canManageCustom ? 'Admin / Accounts only' : 'Delete'}
                        onClick={() => remove(h)}
                      >
                        <Trash2 className={`h-4 w-4 ${h.is_standard || !canManageCustom ? '' : 'text-destructive'}`} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {heads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      No expense heads yet
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Rename Expense Head' : 'New Expense Head'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Generator Diesel" />
            </div>
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Optional short code, e.g. GEN" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              {editing ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
