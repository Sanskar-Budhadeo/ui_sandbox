import React, { useState, useMemo } from 'react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Wallet, TrendingUp, TrendingDown, Users, Eye, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { format } from 'date-fns';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

export default function WalletManagement() {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNotes, setCreditNotes] = useState('');
  const [crediting, setCrediting] = useState(false);

  const searchPatients = async (q: string) => {
    setPatientSearch(q);
    if (q.length < 2 || !clinicId) { setPatients([]); return; }
    const data = await sharedPatientSearch(q, { clinicId });
    setPatients(data || []);
  };

  const handleCreditWallet = async () => {
    if (!selectedPatient || !clinicId) { toast.error('Select a patient'); return; }
    const amt = parseFloat(creditAmount);
    if (!amt || amt <= 0) { toast.error('Enter a valid amount'); return; }
    setCrediting(true);
    try {
      // Upsert wallet
      const { data: existing } = await supabase.from('patient_wallets').select('id, balance, total_credited').eq('patient_id', selectedPatient.id).eq('clinic_id', clinicId).single();
      let walletId: string;
      if (existing) {
        walletId = existing.id;
        await supabase.from('patient_wallets').update({ balance: (existing.balance || 0) + amt, total_credited: (existing.total_credited || 0) + amt }).eq('id', existing.id);
      } else {
        const { data: newW, error } = await supabase.from('patient_wallets').insert({ patient_id: selectedPatient.id, clinic_id: clinicId, balance: amt, total_credited: amt, is_active: true }).select('id').single();
        if (error) throw error;
        walletId = newW.id;
      }
      // Insert transaction
      const balanceAfter = (existing?.balance || 0) + amt;
      await supabase.from('wallet_transactions').insert({ wallet_id: walletId, transaction_type: 'credit', amount: amt, balance_after: balanceAfter, notes: creditNotes || 'Manual credit by admin', created_by: null });
      toast.success(`₹${amt} credited to ${selectedPatient.full_name}'s wallet`);
      setCreditOpen(false);
      setSelectedPatient(null);
      setCreditAmount('');
      setCreditNotes('');
      setPatientSearch('');
      queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to credit wallet');
    } finally {
      setCrediting(false);
    }
  };

  // Fetch all wallets with patient names
  const { data: wallets = [], isLoading } = useQuery({
    queryKey: ['admin-wallets', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('patient_wallets')
        .select('*, profiles:patient_id(full_name, phone)')
        .eq('clinic_id', clinicId)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch transactions for selected wallet
  const { data: transactions = [], isLoading: txLoading } = useQuery({
    queryKey: ['wallet-transactions', selectedWalletId],
    queryFn: async () => {
      if (!selectedWalletId) return [];
      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('wallet_id', selectedWalletId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!selectedWalletId,
  });

  const stats = useMemo(() => {
    const active = wallets.filter((w: any) => w.is_active);
    const totalBalance = wallets.reduce((s: number, w: any) => s + (w.balance || 0), 0);
    const totalCredited = wallets.reduce((s: number, w: any) => s + (w.total_credited || 0), 0);
    const totalDebited = wallets.reduce((s: number, w: any) => s + (w.total_debited || 0), 0);
    return { activeCount: active.length, totalBalance, totalCredited, totalDebited };
  }, [wallets]);

  const filtered = useMemo(() => {
    if (!search.trim()) return wallets;
    const q = search.toLowerCase();
    return wallets.filter((w: any) => {
      const name = (w.profiles as any)?.full_name?.toLowerCase() || '';
      const phone = (w.profiles as any)?.phone?.toLowerCase() || '';
      return name.includes(q) || phone.includes(q);
    });
  }, [wallets, search]);
  const { paginatedData: paginatedWallets, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  if (isLoading) return <LoadingSkeleton variant="card" count={4} />;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active Wallets', value: stats.activeCount, sub: 'Patient wallets', icon: Users, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Total Balance', value: `₹${stats.totalBalance.toLocaleString()}`, sub: 'Outstanding balance', icon: Wallet, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Total Credited', value: `₹${stats.totalCredited.toLocaleString()}`, sub: 'Money added', icon: TrendingUp, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Total Debited', value: `₹${stats.totalDebited.toLocaleString()}`, sub: 'Money used', icon: TrendingDown, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Search + Credit Button */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by patient name or phone…" value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Button onClick={() => setCreditOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />Credit Wallet
        </Button>
      </div>

      {/* Credit Wallet Dialog */}
      <Dialog open={creditOpen} onOpenChange={(o) => { setCreditOpen(o); if (!o) { setSelectedPatient(null); setPatients([]); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Credit Patient Wallet</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Search Patient</Label>
              <Input placeholder="Name or phone..." value={patientSearch} onChange={e => searchPatients(e.target.value)} />
              {patients.length > 0 && !selectedPatient && (
                <div className="border rounded-md max-h-32 overflow-y-auto">
                  {patients.map(p => (
                    <div key={p.id} className="px-3 py-2 hover:bg-muted cursor-pointer text-sm" onClick={() => { setSelectedPatient(p); setPatients([]); setPatientSearch(p.full_name); }}>
                      {p.full_name} — {p.phone}
                    </div>
                  ))}
                </div>
              )}
              {selectedPatient && <Badge variant="default">{selectedPatient.full_name}</Badge>}
            </div>
            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" placeholder="0" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Reason for credit..." value={creditNotes} onChange={e => setCreditNotes(e.target.value)} />
            </div>
            <Button className="w-full" onClick={handleCreditWallet} disabled={crediting || !selectedPatient}>
              {crediting ? 'Processing...' : 'Credit Wallet'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Wallets Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Credited</TableHead>
                <TableHead className="text-right">Debited</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground h-24">
                    No wallets found
                  </TableCell>
                </TableRow>
              ) : (
                paginatedWallets.map((w: any) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{(w.profiles as any)?.full_name || '—'}</TableCell>
                    <TableCell>{(w.profiles as any)?.phone || '—'}</TableCell>
                    <TableCell className="text-right font-semibold">₹{(w.balance || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-scoring-excellent">₹{(w.total_credited || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-scoring-poor">₹{(w.total_debited || 0).toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge variant={w.is_active ? 'default' : 'secondary'}>
                        {w.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(w.updated_at), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => setSelectedWalletId(w.id)}>
                        <Eye className="h-4 w-4 mr-1" /> History
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />

      {/* Transaction History Dialog */}
      <Dialog open={!!selectedWalletId} onOpenChange={() => setSelectedWalletId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Transaction History</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            {txLoading ? (
              <LoadingSkeleton variant="table" count={5} />
            ) : transactions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No transactions yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance After</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx: any) => (
                    <TableRow key={tx.id}>
                      <TableCell className="text-sm">{format(new Date(tx.created_at), 'dd MMM yyyy, hh:mm a')}</TableCell>
                      <TableCell>
                        <Badge variant={tx.transaction_type === 'credit' ? 'default' : 'destructive'}>
                          {tx.transaction_type}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-right font-medium ${tx.transaction_type === 'credit' ? 'text-scoring-excellent' : 'text-scoring-poor'}`}>
                        {tx.transaction_type === 'credit' ? '+' : '-'}₹{tx.amount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">₹{tx.balance_after.toLocaleString()}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">{tx.notes || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

