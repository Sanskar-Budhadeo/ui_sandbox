import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { requiresExpenseDescription } from '@/lib/expenses/standardExpenseHeads';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { Receipt, Plus, TrendingDown, Calendar, Filter } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';

// Use 'any' for database types to avoid schema mismatches
type ExpenseCategory = any;
type Expense = any;

export default function ExpenseManagement() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const permissions = useClinicActionPermissions(clinic?.id);
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });

  const [newExpense, setNewExpense] = useState({
    category_id: '',
    amount: 0,
    expense_date: format(new Date(), 'yyyy-MM-dd'),
    description: '',
    payment_method: 'cash',
    receipt_number: '',
    given_to: ''
  });

  useEffect(() => {
    setActions(
      <Button disabled={!permissions.canRecordExpense} onClick={() => setShowAddExpense(true)}>
        <Plus className="h-4 w-4 mr-2" />
        Add Expense
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions, permissions.canRecordExpense]);

  useEffect(() => {
    if (clinic?.id) {
      fetchExpenseData();
    }
  }, [clinic?.id, dateRange, selectedBranchId]);

  const fetchExpenseData = async () => {
    if (!clinic?.id) return;
    setLoading(true);

    try {
      let expenseQuery = supabase
        .from('expenses')
        .select('*, category:expense_categories(*)')
        .eq('clinic_id', clinic.id)
        .gte('expense_date', dateRange.from)
        .lte('expense_date', dateRange.to)
        .order('expense_date', { ascending: false });
      if (selectedBranchId) expenseQuery = expenseQuery.eq('branch_id', selectedBranchId);

      const [expensesRes, categoriesRes] = await Promise.all([
        expenseQuery,
        supabase
          .from('expense_categories')
          .select('*')
          .eq('clinic_id', clinic.id)
          .eq('is_active', true)
          .order('category_name')
      ]);

      if (expensesRes.data) setExpenses(expensesRes.data);
      if (categoriesRes.data) setCategories(categoriesRes.data);
    } catch (error) {
      console.error('Error fetching expenses:', error);
      toast.error('Failed to load expense data');
    } finally {
      setLoading(false);
    }
  };

  const selectedExpenseHead = categories.find((c: any) => c.id === newExpense.category_id);
  const expenseNeedsDescription = requiresExpenseDescription(selectedExpenseHead?.category_name);

  const handleAddExpense = async () => {
    if (!permissions.canRecordExpense) { toast.error('You do not have permission to record expenses'); return; }
    if (!clinic?.id || !newExpense.category_id || newExpense.amount <= 0) {
      toast.error('Please fill all required fields');
      return;
    }
    if (!newExpense.given_to.trim()) {
      toast.error('Given To (vendor / staff name) is required');
      return;
    }
    if (!newExpense.receipt_number.trim()) {
      toast.error('Receipt number is required');
      return;
    }
    if (!newExpense.description.trim()) {
      toast.error('Description is required');
      return;
    }

    try {
      const { error } = await supabase.from('expenses').insert({
        clinic_id: clinic.id,
        category_id: newExpense.category_id,
        amount: newExpense.amount,
        expense_date: newExpense.expense_date,
        description: newExpense.description || null,
        payment_method: newExpense.payment_method,
        receipt_number: newExpense.receipt_number || null,
        given_to: newExpense.given_to || null,
        status: 'paid',
        created_by: user?.id,
        branch_id: selectedBranchId || null
      } as any);

      if (error) throw error;
      toast.success('Expense recorded successfully');
      setShowAddExpense(false);
      setNewExpense({
        category_id: '',
        amount: 0,
        expense_date: format(new Date(), 'yyyy-MM-dd'),
        description: '',
        payment_method: 'cash',
        receipt_number: '',
    given_to: ''
      });
      fetchExpenseData();
    } catch (error: any) {
      toast.error(error.message || 'Failed to record expense');
    }
  };

  const totalExpenses = expenses.reduce((sum: number, exp: any) => sum + (exp.amount || 0), 0);
  const expensesByCategory = expenses.reduce((acc: Record<string, number>, exp: any) => {
    const cat = exp.category?.category_name || 'Uncategorized';
    acc[cat] = (acc[cat] || 0) + (exp.amount || 0);
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Date Filter + Add Button */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-4">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <Label className="text-sm">From:</Label>
              <Input type="date" value={dateRange.from} onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })} className="w-36" />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-sm">To:</Label>
              <Input type="date" value={dateRange.to} onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })} className="w-36" />
            </div>
            <div className="ml-auto">
              <Button onClick={() => setShowAddExpense(true)}>
                <Plus className="h-4 w-4 mr-2" /> Add Expense
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add Expense Dialog */}
      <Dialog open={showAddExpense} onOpenChange={setShowAddExpense}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>Expense Head *</Label>
              <div className="flex gap-2">
                <Select value={newExpense.category_id} onValueChange={(v) => setNewExpense({ ...newExpense, category_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select expense head" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-body-xs text-muted-foreground">
                Heads are standardised. Manage them in Settings → Expense Heads.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount (₹)</Label>
                <Input type="number" value={newExpense.amount || ''} onChange={(e) => setNewExpense({ ...newExpense, amount: parseFloat(e.target.value) || 0 })} placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={newExpense.expense_date} onChange={(e) => setNewExpense({ ...newExpense, expense_date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select value={newExpense.payment_method} onValueChange={(v) => setNewExpense({ ...newExpense, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Given To (Vendor / Staff Name) *</Label>
              <Input value={newExpense.given_to} onChange={(e) => setNewExpense({ ...newExpense, given_to: e.target.value })} placeholder="Vendor / Staff name" />
            </div>
            <div className="space-y-2">
              <Label>Receipt Number *</Label>
              <Input value={newExpense.receipt_number} onChange={(e) => setNewExpense({ ...newExpense, receipt_number: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Description *</Label>
              <Textarea value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} placeholder="Expense details..." />
            </div>
            <Button className="w-full" onClick={handleAddExpense} disabled={!newExpense.category_id || newExpense.amount <= 0 || !newExpense.given_to.trim() || !newExpense.receipt_number.trim() || !newExpense.description.trim()}>
              Record Expense
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <TrendingDown className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Expenses</p>
                <p className="text-2xl font-bold">₹{totalExpenses.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Receipt className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Transactions</p>
                <p className="text-2xl font-bold">{expenses.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Categories</p>
                <p className="text-2xl font-bold">{Object.keys(expensesByCategory).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown */}
      {Object.keys(expensesByCategory).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">By Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(expensesByCategory)
                .sort((a, b) => (b[1] as number) - (a[1] as number))
                .map(([category, amount]) => (
                  <div key={category} className="flex items-center justify-between">
                    <span className="font-medium">{category}</span>
                    <div className="flex items-center gap-4">
                      <div className="w-32 bg-muted rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full"
                          style={{ width: `${((amount as number) / totalExpenses) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium w-24 text-right">
                        ₹{(amount as number).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Expense List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Expenses</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map((expense: any) => (
                <TableRow key={expense.id}>
                  <TableCell>{format(new Date(expense.expense_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {expense.category?.category_name || 'Uncategorized'}
                    </Badge>
                  </TableCell>
                  <TableCell>{expense.description || '-'}</TableCell>
                  <TableCell className="capitalize">{(expense.payment_method || 'cash').replace('_', ' ')}</TableCell>
                  <TableCell className="text-right font-medium">₹{(expense.amount || 0).toLocaleString()}</TableCell>
                </TableRow>
              ))}
              {expenses.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No expenses recorded for this period
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
