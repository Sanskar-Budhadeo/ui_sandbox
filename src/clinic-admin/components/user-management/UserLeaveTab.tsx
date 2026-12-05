import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import type { UnifiedUser } from './UserListPanel';

interface UserLeaveTabProps {
  user: UnifiedUser;
  clinicId: string | null;
}

export function UserLeaveTab({ user, clinicId }: UserLeaveTabProps) {
  const { data: leaves, isLoading } = useQuery({
    queryKey: ['user-leaves', user.id, user.type, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: member, error: memberError } = await supabase
        .from('staff_members').select('id').eq('clinic_id', clinicId)
        .eq('user_id', user.user_id).maybeSingle();
      if (memberError) throw memberError;
      if (!member) return [];
      const { data, error } = await supabase
        .from('staff_leave_requests')
        .select('*')
        .eq('staff_member_id', member.id)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }

  const statusColor = (status: string) => {
    if (status === 'approved') return 'bg-green-50 text-green-700';
    if (status === 'rejected') return 'bg-red-50 text-red-700';
    return 'bg-amber-50 text-amber-700';
  };

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Leave Requests</h3>

      {leaves && leaves.length > 0 ? (
        <div className="space-y-2">
          {leaves.map((leave: any) => (
            <div key={leave.id} className="border rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium capitalize">{leave.leave_type || 'Leave'}</span>
                <Badge variant="outline" className={statusColor(leave.status)}>
                  {leave.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {format(new Date(leave.start_date), 'dd MMM yyyy')} — {format(new Date(leave.end_date), 'dd MMM yyyy')}
              </p>
              {leave.reason && <p className="text-xs text-muted-foreground mt-1">{leave.reason}</p>}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-6">No leave requests</p>
      )}
    </div>
  );
}
