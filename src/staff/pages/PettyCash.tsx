import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Search, Receipt, ArrowUpRight, ArrowDownLeft, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useExpenseHeads } from '@/hooks/useExpenseHeads';

interface PettyCashTransaction {
  id: string;
  transaction_type: string;
  amount: number;
  category: string;
  description: string;
  receipt_number: string | null;
  created_at: string;
  approved_at: string | null;
}


const PettyCash = () => {
  const { heads: expenseHeads } = useExpenseHeads();
  const { staffProfile } = useStaffAuth();
  const [transactions, setTransactions] = useState<PettyCashTransaction[]>([]);
  const [register, setRegister] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    transaction_type: 'withdrawal',
    amount: '',
    category: '',
    description: '',
    receipt_number: ''
  });

  useEffect(() => {
    if (staffProfile) {
      fetchData();
    }
  }, [staffProfile]);

  const resolveBranchAndClinic = async () => {
    let branchId = staffProfile?.branch_id || null;
    let clinicId = staffProfile?.clinic_id || null;

    if (!branchId && clinicId) {
      const { data: b } = await supabase
        .from('clinic_branches')
        .select('id')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (b?.id) branchId = b.id;
    }

    if (!clinicId && branchId) {
      const { data: branch } = await supabase
        .from('clinic_branches')
        .select('clinic_id')
        .eq('id', branchId)
        .maybeSingle();
      if (branch?.clinic_id) clinicId = branch.clinic_id;
    }

    return { branchId, clinicId };
  };

  const fetchData = async () => {
    if (!staffProfile) {
      setLoading(false);
      return;
    }

    try {
      const { branchId, clinicId } = await resolveBranchAndClinic();

      if (!clinicId) {
        setLoading(false);
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      
      // Get today's register
      let regQuery = supabase
        .from('cash_registers')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('register_date', today);

      if (branchId) {
        regQuery = regQuery.eq('branch_id', branchId);
      }

      const { data: reg } = await regQuery.maybeSingle();

      setRegister(reg);

      if (reg) {
        // Get petty cash transactions for this register
        const { data: trans } = await supabase
          .from('petty_cash_transactions')
          .select('*')
          .eq('register_id', reg.id)
          .order('created_at', { ascending: false });

        setTransactions(trans || []);
      }
    } catch (err) {
      console.error('Error fetching petty cash:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!register || !formData.amount || !formData.category || !formData.description) {
      toast.error('Please fill all required fields');
      return;
    }

    const { branchId, clinicId } = await resolveBranchAndClinic();

    if (!clinicId) {
      toast.error('Could not find clinic information');
      return;
    }

    // Insert petty cash transaction
    const { error: ptError } = await supabase
      .from('petty_cash_transactions')
      .insert({
        register_id: register.id,
        clinic_id: clinicId,
        branch_id: branchId || null,
        transaction_type: formData.transaction_type,
        amount: parseFloat(formData.amount),
        category: formData.category,
        description: formData.description,
        receipt_number: formData.receipt_number || null,
        created_by: staffProfile?.user_id || null
      });

    if (ptError) {
      toast.error('Failed to record transaction');
      console.error(ptError);
      return;
    }

    // Also add to register_transactions for balance tracking
    const { error: rtError } = await supabase
      .from('register_transactions')
      .insert({
        register_id: register.id,
        transaction_type: formData.transaction_type === 'withdrawal' ? 'petty_cash_out' : 'petty_cash_in',
        payment_method: 'cash',
        amount: parseFloat(formData.amount),
        reference_type: 'petty_cash',
        description: `${formData.category}: ${formData.description}`,
        created_by: staffProfile?.user_id
      });

    if (rtError) {
      console.error('Failed to record register transaction:', rtError);
    }

    toast.success('Petty cash transaction recorded');
    fetchData();
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      transaction_type: 'withdrawal',
      amount: '',
      category: '',
      description: '',
      receipt_number: ''
    });
    setIsDialogOpen(false);
  };

  const totalWithdrawals = transactions
    .filter(t => t.transaction_type === 'withdrawal')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalDeposits = transactions
    .filter(t => t.transaction_type === 'deposit')
    .reduce((sum, t) => sum + t.amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!register || register.status !== 'open') {
    return (
      <div className="max-w-md mx-auto mt-12">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center mb-4">
              <AlertCircle className="h-6 w-6 text-yellow-600" />
            </div>
            <CardTitle>Register Not Open</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-muted-foreground mb-4">
              Please open the cash register before recording petty cash transactions.
            </p>
            <Button onClick={() => window.location.href = '/staff/cash-register/open'}>
              Open Register
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const filteredTransactions = transactions.filter(t =>
    t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Petty Cash</h1>
          <p className="text-muted-foreground">Record small cash withdrawals and deposits</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" /> Record Transaction
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record Petty Cash Transaction</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Transaction Type</Label>
                <Select 
                  value={formData.transaction_type} 
                  onValueChange={(v) => setFormData({ ...formData, transaction_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="withdrawal">Withdrawal (Taking from drawer)</SelectItem>
                    <SelectItem value="deposit">Deposit (Putting into drawer)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>Expense Head *</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(v) => setFormData({ ...formData, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select expense head" />
                  </SelectTrigger>
                  <SelectContent>
                    {expenseHeads.map(head => (
                      <SelectItem key={head.id} value={head.category_name}>{head.category_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Description *</Label>
                <Textarea
                  placeholder="What was this expense for?"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Receipt Number (optional)</Label>
                <Input
                  placeholder="Bill/Receipt number"
                  value={formData.receipt_number}
                  onChange={(e) => setFormData({ ...formData, receipt_number: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={resetForm}>Cancel</Button>
                <Button onClick={handleSubmit}>Record Transaction</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Withdrawals</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">₹{totalWithdrawals.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Deposits</CardTitle>
            <ArrowDownLeft className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">₹{totalDeposits.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Petty Cash</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalDeposits - totalWithdrawals >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              ₹{(totalDeposits - totalWithdrawals).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredTransactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Receipt className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No petty cash transactions today.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Receipt #</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.map((trans) => (
                  <TableRow key={trans.id}>
                    <TableCell>{format(new Date(trans.created_at), 'hh:mm a')}</TableCell>
                    <TableCell>
                      <Badge variant={trans.transaction_type === 'withdrawal' ? 'destructive' : 'default'}>
                        {trans.transaction_type === 'withdrawal' ? 'Out' : 'In'}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">
                      {trans.category.replace('_', ' ')}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{trans.description}</TableCell>
                    <TableCell>{trans.receipt_number || '-'}</TableCell>
                    <TableCell className={`text-right font-medium ${
                      trans.transaction_type === 'withdrawal' ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {trans.transaction_type === 'withdrawal' ? '-' : '+'}₹{trans.amount.toLocaleString()}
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

export default PettyCash;
