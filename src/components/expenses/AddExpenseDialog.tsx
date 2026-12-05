/**
 * AddExpenseDialog — reusable quick-add expense dialog.
 * Used from header quick-add and ExpenseManagement.
 */
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { useExpenseHeads } from '@/hooks/useExpenseHeads';
import { requiresExpenseDescription } from '@/lib/expenses/standardExpenseHeads';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';


interface AddExpenseDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  branchId?: string | null;
  onCreated?: () => void;
  /** Render as a right-side Sheet instead of a centered Dialog. */
  variant?: 'dialog' | 'sheet';
}

export const AddExpenseDialog: React.FC<AddExpenseDialogProps> = ({
  open, onOpenChange, branchId, onCreated, variant = 'dialog',
}) => {
  const isSheet = variant === 'sheet';
  const Root: any = isSheet ? Sheet : Dialog;
  const Content: any = isSheet ? SheetContent : DialogContent;
  const Header: any = isSheet ? SheetHeader : DialogHeader;
  const Title: any = isSheet ? SheetTitle : DialogTitle;
  const { user } = useAuth();
  const { clinic } = useClinic();
  const permissions = useClinicActionPermissions(clinic?.id);
  const { heads: categories } = useExpenseHeads();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category_id: '',
    amount: 0,
    expense_date: format(new Date(), 'yyyy-MM-dd'),
    payment_method: 'cash',
    account: 'cash',
    given_to: '',
    description: '',
    receipt_number: '',
  });

  const reset = () => setForm({
    category_id: '', amount: 0,
    expense_date: format(new Date(), 'yyyy-MM-dd'),
    payment_method: 'cash', account: 'cash',
    given_to: '', description: '', receipt_number: '',
  });

  const selectedCategory = categories.find((c) => c.id === form.category_id);
  const requiresDescription = requiresExpenseDescription(selectedCategory?.category_name);


  const handleSave = async () => {
    if (!permissions.canRecordExpense) { toast.error('You do not have permission to record expenses'); return; }
    if (!clinic?.id || !form.category_id || form.amount <= 0) {
      toast.error('Expense head and amount are required');
      return;
    }
    if (!form.given_to.trim()) {
      toast.error('Given To (vendor / staff name) is required');
      return;
    }
    if (!form.receipt_number.trim()) {
      toast.error('Reference / Receipt number is required');
      return;
    }
    if (!form.description.trim()) {
      toast.error('Description is required');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('expenses').insert({
      clinic_id: clinic.id,
      branch_id: branchId || null,
      category_id: form.category_id,
      amount: form.amount,
      expense_date: form.expense_date,
      payment_method: form.payment_method,
      account: form.account,
      given_to: form.given_to || null,
      description: form.description || null,
      payment_reference: form.receipt_number || null,
      status: 'paid',
      created_by: user?.id,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Expense recorded');
    reset();
    onOpenChange(false);
    onCreated?.();
  };

  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <Content
        {...(isSheet ? { side: 'right' as const } : {})}
        className={isSheet ? 'w-full sm:max-w-lg p-6 overflow-y-auto' : 'max-w-lg'}
      >
        <Header>
          <Title>Add Expense</Title>
        </Header>

        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label>Expense Head *</Label>
            <Select
              value={form.category_id}
              onValueChange={(v) => setForm({ ...form, category_id: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select expense head" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-body-xs text-muted-foreground">
              Expense heads are standardised. Only a clinic admin can add or deactivate them.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                value={form.amount || ''}
                onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={form.expense_date}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Account</Label>
              <Select value={form.account} onValueChange={(v) => setForm({ ...form, account: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank">Bank</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Given To (Vendor / Staff Name) *</Label>
            <Input
              value={form.given_to}
              onChange={(e) => setForm({ ...form, given_to: e.target.value })}
              placeholder="Vendor / Staff name"
            />
          </div>

          <div className="space-y-2">
            <Label>Reference / Receipt # *</Label>
            <Input
              value={form.receipt_number}
              onChange={(e) => setForm({ ...form, receipt_number: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Description *</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Expense details…"
              rows={2}
              voiceMode="translate_english"
            />
          </div>

          <Button
            className="w-full"
            onClick={handleSave}
            disabled={!permissions.canRecordExpense || saving || !form.category_id || form.amount <= 0 || !form.given_to.trim() || !form.receipt_number.trim() || !form.description.trim()}
          >
            {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : 'Record Expense'}
          </Button>
        </div>
      </Content>
    </Root>
  );
};
