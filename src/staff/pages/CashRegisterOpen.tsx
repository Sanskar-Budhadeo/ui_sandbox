import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DollarSign, Unlock, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';

const CashRegisterOpen = () => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [existingRegister, setExistingRegister] = useState<any>(null);
  const [openingBalance, setOpeningBalance] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (staffProfile) {
      checkExistingRegister();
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

  const checkExistingRegister = async () => {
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
      
      let query = supabase
        .from('cash_registers')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('register_date', today);

      if (branchId) {
        query = query.eq('branch_id', branchId);
      }

      const { data: register } = await query.maybeSingle();

      setExistingRegister(register);
    } catch (err) {
      console.error('Error checking existing register:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenRegister = async () => {
    if (!openingBalance) {
      toast.error('Please enter the opening cash balance');
      return;
    }

    setSubmitting(true);

    try {
      const { branchId, clinicId } = await resolveBranchAndClinic();

      if (!clinicId) {
        toast.error('Could not find clinic information');
        setSubmitting(false);
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      const balance = parseFloat(openingBalance) || 0;

      const { error } = await supabase
        .from('cash_registers')
        .insert({
          clinic_id: clinicId,
          branch_id: branchId || null,
          register_date: today,
          status: 'open',
          opening_balance: balance,
          expected_closing_balance: balance,
          opened_by: staffProfile?.user_id || null,
          opened_at: new Date().toISOString()
        });

      if (error) {
        toast.error('Failed to open register: ' + error.message);
        console.error(error);
      } else {
        toast.success('Register opened successfully');
        navigate('/staff/calendar');
      }
    } catch (err: any) {
      toast.error('Failed to open register: ' + (err?.message || err));
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // Register already exists
  if (existingRegister) {
    return (
      <div className="max-w-md mx-auto mt-12">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <CardTitle>Register Already Open</CardTitle>
            <CardDescription>
              Today's register ({format(new Date(), 'dd MMM yyyy')}) is already open
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Opening Balance:</span>
                <span className="font-medium">₹{existingRegister.opening_balance?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Opened At:</span>
                <span className="font-medium">
                  {existingRegister.opened_at 
                    ? format(new Date(existingRegister.opened_at), 'hh:mm a')
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-medium text-green-600 capitalize">{existingRegister.status}</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => navigate('/staff/calendar')}>
              Go to Dashboard
            </Button>
            {existingRegister.status === 'open' && (
              <Button variant="outline" className="w-full" onClick={() => navigate('/staff/cash-register/close')}>
                Close Register
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto mt-12">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Unlock className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Open Cash Register</CardTitle>
          <CardDescription>
            Start your day by entering the opening cash balance
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Count the physical cash in the drawer and enter the exact amount below.
              This will be used to track cash variance at end of day.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input value={format(new Date(), 'dd MMMM yyyy')} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="opening">Opening Cash Balance (₹) *</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="opening"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="0.00"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="pl-9 text-lg"
                  autoFocus
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter the exact amount of cash in the drawer
              </p>
            </div>
          </div>

          <Button 
            className="w-full" 
            size="lg"
            onClick={handleOpenRegister}
            disabled={submitting || !openingBalance}
          >
            {submitting ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
            ) : (
              <>
                <Unlock className="h-4 w-4 mr-2" />
                Open Register
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default CashRegisterOpen;
