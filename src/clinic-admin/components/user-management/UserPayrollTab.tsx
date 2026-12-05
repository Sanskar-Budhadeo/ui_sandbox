import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Loader2 } from 'lucide-react';
import type { UnifiedUser } from './UserListPanel';

interface UserPayrollTabProps {
  user: UnifiedUser;
  clinicId: string | null;
}

export function UserPayrollTab({ user, clinicId }: UserPayrollTabProps) {
  const { data: payroll, isLoading } = useQuery({
    queryKey: ['user-payroll', user.id, user.type, clinicId],
    queryFn: async () => {
      if (!clinicId) return null;
      const staffId = user.type === 'staff' ? user.id : user.user_id;
      const { data, error } = await (supabase as any)
        .from('staff_payroll')
        .select('*')
        .eq('staff_id', staffId)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }

  if (!payroll) {
    return <p className="text-sm text-muted-foreground text-center py-6">No payroll record found</p>;
  }

  const fields = [
    { label: 'Employee Code', value: payroll.employee_code },
    { label: 'Base Salary', value: payroll.base_salary ? `₹${Number(payroll.base_salary).toLocaleString()}` : '—' },
    { label: 'Pay Frequency', value: payroll.pay_frequency || '—' },
    { label: 'Bank Name', value: payroll.bank_name || '—' },
    { label: 'Account Number', value: payroll.account_number ? `****${payroll.account_number.slice(-4)}` : '—' },
    { label: 'IFSC Code', value: payroll.ifsc_code || '—' },
    { label: 'PAN', value: payroll.pan_number || '—' },
    { label: 'PF Number', value: payroll.pf_number || '—' },
    { label: 'ESI Number', value: payroll.esi_number || '—' },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Payroll & HR Details</h3>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(f => (
          <div key={f.label} className="border rounded-lg p-3">
            <p className="text-[10px] uppercase text-muted-foreground tracking-wider">{f.label}</p>
            <p className="text-sm font-medium mt-0.5">{f.value || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
