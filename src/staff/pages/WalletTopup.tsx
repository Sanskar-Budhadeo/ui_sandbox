import React, { useState, useEffect, useRef } from 'react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Wallet, Search, CreditCard, Banknote, Smartphone, History, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useClinicSettings, CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';

interface Patient {
  id: string;
  full_name: string;
  phone: string;
  email: string;
}

interface WalletData {
  id: string;
  balance: number;
  total_credited: number;
  total_debited: number;
}

interface Transaction {
  id: string;
  transaction_type: string;
  amount: number;
  balance_after: number;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
}

export const WalletTopup = () => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();
  const selectionRequest = useRef(0);
  const currentClinic = useRef(staffProfile?.clinic_id);
  currentClinic.current = staffProfile?.clinic_id;
  useEffect(() => {
    selectionRequest.current += 1;
    setSelectedPatient(null);
    setPatients([]);
    setWallet(null);
    setTransactions([]);
  }, [staffProfile?.clinic_id]);
  const { quickTopupAmounts } = useClinicSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [topupAmount, setTopupAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const searchPatients = async () => {
    if (!searchQuery.trim() || !staffProfile?.clinic_id) return;

    let data: any[] = []; let error: unknown = null;
    try {
      // KAN-129: Pass clinic_id so the search is properly scoped to this clinic
      data = await sharedPatientSearch(searchQuery, {
        withEmail: true,
        clinicId: staffProfile.clinic_id || null,
      });
    } catch (e) { error = e; }

    if (error) {
      toast.error('Error searching patients');
      return;
    }
    setPatients(data || []);
  };

  const selectPatient = async (patient: Patient) => {
    if (!staffProfile?.clinic_id) return;
    const clinicId = staffProfile.clinic_id;
    const request = ++selectionRequest.current;
    const isCurrent = () => selectionRequest.current === request && currentClinic.current === clinicId;
    setWallet(null);
    setTransactions([]);
    setSelectedPatient(patient);
    setPatients([]);
    setSearchQuery('');

    // Fetch or create wallet
    const { data: existingWallet, error: fetchError } = await supabase
      .from('patient_wallets')
      .select('*')
      .eq('patient_id', patient.id).eq('clinic_id', clinicId)
      .maybeSingle();

    if (!isCurrent()) return;
    if (fetchError) {
      toast.error('Error fetching wallet');
      return;
    }

    if (existingWallet) {
      setWallet(existingWallet);
      fetchTransactions(existingWallet.id);
    } else {
      // Wallet ownership is the current clinic, even without a branch.
      const { data: newWallet, error: createError } = await supabase
        .from('patient_wallets')
        .insert({ patient_id: patient.id, clinic_id: clinicId, balance: 0, total_credited: 0, total_debited: 0 })
        .select().single();
      if (!isCurrent()) return;
      if (createError) { toast.error('Error creating wallet'); return; }
      setWallet(newWallet);
      setTransactions([]);
    }
  };

  const fetchTransactions = async (walletId: string) => {
    const request = selectionRequest.current;
    const { data, error } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('wallet_id', walletId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (!error && request === selectionRequest.current) {
      setTransactions(data || []);
    }
  };

  const handleTopup = async () => {
    if (!wallet || !selectedPatient || !topupAmount || !staffProfile?.clinic_id) return;

    const amount = parseFloat(topupAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setLoading(true);
    try {
      const { data: ownedWallet, error: ownershipError } = await supabase.from('patient_wallets')
        .select('id, balance, total_credited').eq('id', wallet.id)
        .eq('patient_id', selectedPatient.id).eq('clinic_id', staffProfile.clinic_id).single();
      if (ownershipError || !ownedWallet) throw new Error('Wallet is not available in this clinic');
      const newBalance = ownedWallet.balance + amount;

      // Create transaction
      const { error: txError } = await supabase
        .from('wallet_transactions')
        .insert({
          wallet_id: wallet.id,
          transaction_type: 'credit',
          amount: amount,
          balance_after: newBalance,
          reference_type: 'topup',
          payment_method: paymentMethod,
          notes: notes || null,
          created_by: staffProfile.user_id
        });

      if (txError) throw txError;

      // Update wallet balance
      const { data: updatedWallet, error: updateError } = await supabase
        .from('patient_wallets')
        .update({
          balance: newBalance,
          total_credited: ownedWallet.total_credited + amount
        })
        .eq('id', wallet.id).eq('clinic_id', staffProfile.clinic_id).eq('patient_id', selectedPatient.id)
        .select()
        .single();

      if (updateError) throw updateError;

      setWallet(updatedWallet);
      fetchTransactions(wallet.id);
      setTopupAmount('');
      setNotes('');
      toast.success(`₹${amount.toFixed(2)} added to wallet successfully`);
    } catch (error) {
      console.error('Error processing top-up:', error);
      toast.error('Failed to process top-up');
    } finally {
      setLoading(false);
    }
  };

  const getPaymentIcon = (method: string | null) => {
    switch (method) {
      case 'card': return <CreditCard className="h-4 w-4" />;
      case 'upi': return <Smartphone className="h-4 w-4" />;
      default: return <Banknote className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="w-full space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/staff/calendar')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="sr-only">
              <Wallet className="h-6 w-6 text-primary" />
              Wallet Top-up
            </h1>
            <p className="text-muted-foreground">Add credit to patient wallet</p>
          </div>
        </div>

        {/* Patient Search */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Search Patient</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="Search by name or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && searchPatients()}
                />
              </div>
              <Button onClick={searchPatients}>
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
            </div>

            {patients.length > 0 && (
              <div className="mt-4 border rounded-lg divide-y">
                {patients.map((patient) => (
                  <div
                    key={patient.id}
                    className="p-3 hover:bg-muted cursor-pointer transition-colors"
                    onClick={() => selectPatient(patient)}
                  >
                    <p className="font-medium">{patient.full_name}</p>
                    <p className="text-sm text-muted-foreground">{patient.phone}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {selectedPatient && wallet && (
          <>
            {/* Wallet Balance */}
            <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Patient</p>
                    <p className="text-lg font-semibold">{selectedPatient.full_name}</p>
                    <p className="text-sm text-muted-foreground">{selectedPatient.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Current Balance</p>
                    <p className="text-3xl font-bold text-primary">₹{wallet.balance.toFixed(2)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t">
                  <div>
                    <p className="text-xs text-muted-foreground">Total Credited</p>
                    <p className="text-lg font-medium text-green-600">₹{wallet.total_credited.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Debited</p>
                    <p className="text-lg font-medium text-red-600">₹{wallet.total_debited.toFixed(2)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Top-up Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Add Credit</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Amount (₹)</Label>
                    <Input
                      type="number"
                      placeholder="Enter amount"
                      value={topupAmount}
                      onChange={(e) => setTopupAmount(e.target.value)}
                      min="0"
                      step="100"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Method</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">
                          <span className="flex items-center gap-2">
                            <Banknote className="h-4 w-4" /> Cash
                          </span>
                        </SelectItem>
                        <SelectItem value="card">
                          <span className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4" /> Card
                          </span>
                        </SelectItem>
                        <SelectItem value="upi">
                          <span className="flex items-center gap-2">
                            <Smartphone className="h-4 w-4" /> UPI
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Notes (Optional)</Label>
                  <Input
                    placeholder="Add notes for this transaction"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
                {/* Quick amounts */}
                <div className="flex gap-2 flex-wrap">
                  {quickTopupAmounts.map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      size="sm"
                      onClick={() => setTopupAmount(amount.toString())}
                    >
                      ₹{amount.toLocaleString()}
                    </Button>
                  ))}
                </div>
                <Button
                  className="w-full"
                  onClick={handleTopup}
                  disabled={loading || !topupAmount}
                >
                  {loading ? 'Processing...' : `Add ₹${topupAmount || '0'} to Wallet`}
                </Button>
              </CardContent>
            </Card>

            {/* Transaction History */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Recent Transactions
                </CardTitle>
              </CardHeader>
              <CardContent>
                {transactions.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No transactions yet</p>
                ) : (
                  <div className="divide-y">
                    {transactions.map((tx) => (
                      <div key={tx.id} className="py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${
                            tx.transaction_type === 'credit' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                          }`}>
                            {getPaymentIcon(tx.payment_method)}
                          </div>
                          <div>
                            <p className="font-medium capitalize">{tx.transaction_type}</p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(tx.created_at), 'dd MMM yyyy, HH:mm')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-semibold ${
                            tx.transaction_type === 'credit' ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {tx.transaction_type === 'credit' ? '+' : '-'}₹{tx.amount.toFixed(2)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Balance: ₹{tx.balance_after.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};
