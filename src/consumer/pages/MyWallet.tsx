import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Wallet, ArrowUpRight, ArrowDownLeft, QrCode, Ticket } from 'lucide-react';
import { format } from 'date-fns';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import QRCode from 'qrcode';
import { MobileCard, MobileEmptyState, MobileSectionHeader } from '@/components/ui/mobile-card';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';

interface WalletData {
  id: string;
  balance: number;
  clinic_name: string;
  clinic_id: string;
}

interface Transaction {
  id: string;
  amount: number;
  transaction_type: string;
  notes: string | null;
  created_at: string;
}

interface VoucherRow {
  id: string;
  code: string;
  amount: number;
  redeemed_amount: number;
  balance_amount: number;
  status: string;
  valid_to: string | null;
  clinic_id: string;
}

export const MyWallet = () => {
  const { user } = useAuth();
  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWallet, setSelectedWallet] = useState<WalletData | null>(null);
  const [qrCode, setQrCode] = useState<string>('');

  useEffect(() => {
    if (user?.id) {
      fetchWallets();
    }
  }, [user?.id]);

  const fetchWallets = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const { data: walletData, error } = await supabase
        .from('patient_wallets')
        .select(`
          id,
          balance,
          clinic_id,
          clinics(clinic_name)
        `)
        .eq('patient_id', user.id);

      if (error) throw error;

      const formatted = walletData?.map(w => ({
        id: w.id,
        balance: w.balance || 0,
        clinic_id: w.clinic_id,
        clinic_name: (w.clinics as any)?.clinic_name || 'Unknown Clinic'
      })) || [];

      setWallets(formatted);

      if (formatted.length > 0) {
        const walletIds = formatted.map(w => w.id);
        const { data: txns } = await supabase
          .from('wallet_transactions')
          .select('*')
          .in('wallet_id', walletIds)
          .order('created_at', { ascending: false })
          .limit(20);

        setTransactions(txns || []);
      }

      const { data: voucherData } = await supabase
        .from('vouchers')
        .select('id, code, amount, redeemed_amount, balance_amount, status, valid_to, clinic_id')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false });
      setVouchers((voucherData as any) || []);
    } catch (error) {
      console.error('Error fetching wallets:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateQR = async (wallet: WalletData) => {
    setSelectedWallet(wallet);
    const qrData = JSON.stringify({
      type: 'wallet_topup',
      patient_id: user?.id,
      clinic_id: wallet.clinic_id,
      wallet_id: wallet.id
    });
    const qrUrl = await QRCode.toDataURL(qrData);
    setQrCode(qrUrl);
  };

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <MobilePageTemplate loading={loading}>
      {/* Total Balance */}
      <MobileCard className="bg-primary/5 border-primary/20">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
            <Wallet className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Balance</p>
            <p className="text-2xl font-bold text-foreground">₹{totalBalance.toLocaleString()}</p>
          </div>
        </div>
      </MobileCard>

      {/* Wallet Cards */}
      {wallets.length === 0 ? (
        <MobileEmptyState
          icon={<Wallet />}
          title="No wallet found"
          description="Visit a clinic to create your wallet"
        />
      ) : (
        <div className="space-y-3">
          <MobileSectionHeader title="Clinic Wallets" />
          {wallets.map(wallet => (
            <MobileCard key={wallet.id}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-foreground text-sm">{wallet.clinic_name}</p>
                  <p className="text-xl font-bold text-foreground">₹{wallet.balance.toLocaleString()}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => generateQR(wallet)}
                  className="h-9 rounded-lg"
                >
                  <QrCode className="h-4 w-4 mr-2" />
                  Top-up
                </Button>
              </div>
            </MobileCard>
          ))}
        </div>
      )}

      {/* Vouchers */}
      {vouchers.length > 0 && (
        <div className="space-y-3">
          <MobileSectionHeader title="My Vouchers" />
          {vouchers.map(v => {
            const isActive = v.status === 'active';
            return (
              <MobileCard key={v.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      isActive ? 'bg-scoring-good/10' : 'bg-muted'
                    }`}>
                      <Ticket className={`h-5 w-5 ${isActive ? 'text-scoring-good' : 'text-muted-foreground'}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-muted-foreground truncate">{v.code}</p>
                      <p className="text-xs text-muted-foreground">
                        {v.valid_to ? `Valid till ${format(new Date(v.valid_to), 'dd MMM yyyy')}` : 'No expiry'}
                        {' · '}{v.status}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-foreground">₹{Number(v.balance_amount || 0).toLocaleString()}</p>
                    <p className="text-[10px] text-muted-foreground">of ₹{Number(v.amount).toLocaleString()}</p>
                  </div>
                </div>
              </MobileCard>
            );
          })}
        </div>
      )}

      {/* Recent Transactions */}
      <div className="space-y-3">
        <MobileSectionHeader title="Recent Transactions" />
        {transactions.length === 0 ? (
          <MobileCard>
            <p className="text-sm text-muted-foreground text-center py-4">No transactions yet</p>
          </MobileCard>
        ) : (
          <MobileCard noPadding>
            <div className="divide-y divide-border/50">
              {transactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      tx.transaction_type === 'credit' ? 'bg-scoring-excellent/10' : 'bg-scoring-poor/10'
                    }`}>
                      {tx.transaction_type === 'credit' ? (
                        <ArrowDownLeft className="h-4 w-4 text-scoring-excellent" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 text-scoring-poor" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-foreground">{tx.notes || tx.transaction_type}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(tx.created_at), 'MMM d, h:mm a')}
                      </p>
                    </div>
                  </div>
                  <p className={`font-semibold text-sm ${
                    tx.transaction_type === 'credit' ? 'text-scoring-excellent' : 'text-scoring-poor'
                  }`}>
                    {tx.transaction_type === 'credit' ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </MobileCard>
        )}
      </div>

      <ConsumerSheet
        open={!!selectedWallet && !!qrCode}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedWallet(null);
            setQrCode('');
          }
        }}
        title="Top-up QR Code"
        icon={<QrCode className="h-5 w-5 text-primary" />}
      >
        <div className="flex flex-col items-center py-4">
          {qrCode && <img src={qrCode} alt="QR Code" className="w-48 h-48 rounded-lg" />}
          <p className="text-sm text-muted-foreground mt-4 text-center">
            Show this QR code at {selectedWallet?.clinic_name} to add funds
          </p>
        </div>
      </ConsumerSheet>
    </MobilePageTemplate>
  );
};
