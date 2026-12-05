import React, { useState, useEffect, useRef } from 'react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { 
  Search, Wallet, Crown, Gift, CreditCard, Banknote, 
  Smartphone, ArrowLeft, Package
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Patient {
  id: string;
  full_name: string;
  phone: string;
}

interface WalletData {
  id: string;
  balance: number;
}

interface MembershipData {
  id: string;
  program_name: string;
  discount_percent: number;
  applicable_categories: string[];
  end_date: string;
}

interface PackageSession {
  id: string;
  package_name: string;
  sessions_remaining: number;
  sessions_total: number;
}

export const RedemptionCenter = () => {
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
    setMembership(null);
    setPackages([]);
    setUseWallet(false);
    setUseMembership(false);
  }, [staffProfile?.clinic_id]);
  const [searchQuery, setSearchQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  
  // Payment options
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [membership, setMembership] = useState<MembershipData | null>(null);
  const [packages, setPackages] = useState<PackageSession[]>([]);
  
  // Invoice details
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [serviceCategory, setServiceCategory] = useState('skin');
  
  const [useWallet, setUseWallet] = useState(false);
  const [useMembership, setUseMembership] = useState(false);
  const [loading, setLoading] = useState(false);

  const searchPatients = async () => {
    if (!searchQuery.trim() || !staffProfile?.clinic_id) return;

    let data: any[] | null = null; let error: unknown = null;
    try { data = await sharedPatientSearch(searchQuery, { clinicId: staffProfile.clinic_id }); } catch (e) { error = e; }

    if (!error && data) {
      setPatients(data as Patient[]);
    }
  };

  const selectPatient = async (patient: Patient) => {
    if (!staffProfile?.clinic_id) return;
    const clinicId = staffProfile.clinic_id;
    const request = ++selectionRequest.current;
    const isCurrent = () => selectionRequest.current === request && currentClinic.current === clinicId;
    setWallet(null);
    setMembership(null);
    setPackages([]);
    setUseWallet(false);
    setUseMembership(false);
    setSelectedPatient(patient);
    setPatients([]);
    setSearchQuery('');

    // Fetch wallet
    const { data: walletData } = await supabase
      .from('patient_wallets')
      .select('id, balance')
      .eq('patient_id', patient.id).eq('clinic_id', clinicId)
      .maybeSingle();

    if (!isCurrent()) return;
    setWallet(walletData);

    // Fetch membership with program details
    const { data: membershipData } = await supabase
      .from('patient_memberships')
      .select('id, end_date, program_id')
      .eq('patient_id', patient.id).eq('clinic_id', clinicId)
      .eq('status', 'active')
      .gte('end_date', new Date().toISOString().split('T')[0])
      .maybeSingle();

    if (!isCurrent()) return;
    if (membershipData) {
      // Fetch program details separately
      const { data: programData } = await supabase
        .from('membership_programs')
        .select('program_name, discount_percent, applicable_categories')
        .eq('id', membershipData.program_id).eq('clinic_id', clinicId)
        .single();

      if (!isCurrent()) return;
      if (programData) {
        setMembership({
          id: membershipData.id,
          program_name: programData.program_name || '',
          discount_percent: programData.discount_percent || 0,
          applicable_categories: programData.applicable_categories || [],
          end_date: membershipData.end_date
        });
      } else {
        setMembership(null);
      }
    } else {
      setMembership(null);
    }

    // Fetch packages - simplified query
    const { data: packagesData } = await supabase
      .from('patient_packages')
      .select('id, sessions_remaining, package_id')
      .eq('patient_id', patient.id).eq('clinic_id', clinicId)
      .eq('status', 'active')
      .gt('sessions_remaining', 0);

    if (!isCurrent()) return;
    if (packagesData && packagesData.length > 0) {
      const packagesList: PackageSession[] = [];
      for (const p of packagesData) {
        const { data: pkgInfo } = await supabase
          .from('treatment_packages')
          .select('package_name, total_sessions')
          .eq('id', p.package_id).eq('clinic_id', clinicId)
          .single();
        
        packagesList.push({
          id: p.id,
          package_name: pkgInfo?.package_name || 'Package',
          sessions_remaining: p.sessions_remaining,
          sessions_total: pkgInfo?.total_sessions || 0
        });
      }
      if (!isCurrent()) return;
      setPackages(packagesList);
    } else {
      setPackages([]);
    }
  };

  const calculateTotal = () => {
    const amount = parseFloat(invoiceAmount) || 0;
    let discount = 0;

    if (useMembership && membership) {
      if (membership.applicable_categories.length === 0 || 
          membership.applicable_categories.includes(serviceCategory)) {
        discount = (amount * membership.discount_percent) / 100;
      }
    }

    const afterDiscount = amount - discount;
    const walletUsed = useWallet ? Math.min(wallet?.balance || 0, afterDiscount) : 0;
    const remaining = afterDiscount - walletUsed;

    return { original: amount, discount, afterDiscount, walletUsed, remaining };
  };

  const totals = calculateTotal();

  const handlePayment = async () => {
    if (!selectedPatient || !staffProfile?.clinic_id) return;
    
    setLoading(true);
    try {
      if (useWallet && wallet && totals.walletUsed > 0) {
        const { data: ownedWallet, error: ownershipError } = await supabase.from('patient_wallets')
          .select('id, balance').eq('id', wallet.id).eq('patient_id', selectedPatient.id)
          .eq('clinic_id', staffProfile.clinic_id).single();
        if (ownershipError || !ownedWallet || ownedWallet.balance < totals.walletUsed) throw new Error('Wallet unavailable or balance changed');
        const newBalance = ownedWallet.balance - totals.walletUsed;
        
        const { error: transactionError } = await supabase.from('wallet_transactions').insert({
          wallet_id: wallet.id,
          transaction_type: 'debit',
          amount: totals.walletUsed,
          balance_after: newBalance,
          reference_type: 'payment',
          notes: `Payment for ${serviceCategory} service`,
          created_by: staffProfile.user_id
        });
        if (transactionError) throw transactionError;
        
        const { data: updatedWallet, error: updateError } = await supabase.from('patient_wallets')
          .update({ balance: newBalance })
          .eq('id', wallet.id).eq('clinic_id', staffProfile.clinic_id).eq('patient_id', selectedPatient.id).select('id').single();
        if (updateError || !updatedWallet) throw updateError || new Error('Wallet update failed');
      }

      toast.success('Payment processed successfully');
      setSelectedPatient(null);
      setInvoiceAmount('');
      setUseWallet(false);
      setUseMembership(false);
    } catch (error) {
      console.error('Payment error:', error);
      toast.error('Failed to process payment');
    } finally {
      setLoading(false);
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
              <Gift className="h-6 w-6 text-primary" />
              Redemption Center
            </h1>
            <p className="text-muted-foreground">Apply discounts, wallet & packages</p>
          </div>
        </div>

        {/* Patient Search */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Select Patient</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                placeholder="Search by name or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchPatients()}
              />
              <Button onClick={searchPatients}><Search className="h-4 w-4 mr-2" />Search</Button>
            </div>
            {patients.length > 0 && (
              <div className="mt-4 border rounded-lg divide-y">
                {patients.map((patient) => (
                  <div key={patient.id} className="p-3 hover:bg-muted cursor-pointer" onClick={() => selectPatient(patient)}>
                    <p className="font-medium">{patient.full_name}</p>
                    <p className="text-sm text-muted-foreground">{patient.phone}</p>
                  </div>
                ))}
              </div>
            )}
            {selectedPatient && (
              <div className="mt-4 p-4 bg-muted rounded-lg">
                <p className="font-medium">{selectedPatient.full_name}</p>
                <p className="text-sm text-muted-foreground">{selectedPatient.phone}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {selectedPatient && (
          <>
            {/* Payment Options */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className={wallet && wallet.balance > 0 ? 'border-green-200 bg-green-50' : 'opacity-50'}>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Wallet className="h-5 w-5 text-green-600" />
                    <span className="font-medium">Wallet</span>
                  </div>
                  <p className="text-2xl font-bold">₹{wallet?.balance?.toFixed(2) || '0.00'}</p>
                  {wallet && wallet.balance > 0 && (
                    <div className="flex items-center gap-2 mt-2">
                      <Checkbox checked={useWallet} onCheckedChange={(c) => setUseWallet(!!c)} />
                      <span className="text-sm">Use wallet</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className={membership ? 'border-amber-200 bg-amber-50' : 'opacity-50'}>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Crown className="h-5 w-5 text-amber-600" />
                    <span className="font-medium">Membership</span>
                  </div>
                  {membership ? (
                    <>
                      <Badge className="bg-amber-100 text-amber-800">{membership.program_name}</Badge>
                      <p className="text-lg font-bold mt-1">{membership.discount_percent}% OFF</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Checkbox checked={useMembership} onCheckedChange={(c) => setUseMembership(!!c)} />
                        <span className="text-sm">Apply discount</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">No active membership</p>
                  )}
                </CardContent>
              </Card>

              <Card className={packages.length > 0 ? 'border-purple-200 bg-purple-50' : 'opacity-50'}>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Package className="h-5 w-5 text-purple-600" />
                    <span className="font-medium">Packages</span>
                  </div>
                  {packages.length > 0 ? (
                    packages.slice(0, 2).map((pkg) => (
                      <div key={pkg.id} className="text-sm">
                        <span className="font-medium">{pkg.package_name}</span>
                        <Badge variant="outline" className="ml-2">{pkg.sessions_remaining}/{pkg.sessions_total}</Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No active packages</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Invoice & Payment */}
            <Card>
              <CardHeader><CardTitle className="text-lg">Invoice Details</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Amount (₹)</Label>
                    <Input type="number" value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <select className="w-full h-10 rounded-md border px-3" value={serviceCategory} onChange={(e) => setServiceCategory(e.target.value)}>
                      <option value="skin">Skin</option>
                      <option value="hair">Hair</option>
                      <option value="body">Body</option>
                      <option value="laser">Laser</option>
                    </select>
                  </div>
                </div>

                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between"><span>Invoice Amount</span><span>₹{totals.original.toFixed(2)}</span></div>
                  {totals.discount > 0 && <div className="flex justify-between text-green-600"><span>Membership Discount</span><span>-₹{totals.discount.toFixed(2)}</span></div>}
                  {totals.walletUsed > 0 && <div className="flex justify-between text-blue-600"><span>Wallet</span><span>-₹{totals.walletUsed.toFixed(2)}</span></div>}
                  <div className="border-t pt-2 flex justify-between font-bold text-lg"><span>To Pay</span><span>₹{totals.remaining.toFixed(2)}</span></div>
                </div>

                {totals.remaining > 0 && (
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1"><Banknote className="h-4 w-4 mr-2" />Cash</Button>
                    <Button variant="outline" className="flex-1"><CreditCard className="h-4 w-4 mr-2" />Card</Button>
                    <Button variant="outline" className="flex-1"><Smartphone className="h-4 w-4 mr-2" />UPI</Button>
                  </div>
                )}

                <Button className="w-full" size="lg" onClick={handlePayment} disabled={loading || !invoiceAmount}>
                  {loading ? 'Processing...' : 'Complete Payment'}
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};
