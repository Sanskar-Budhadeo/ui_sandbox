import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import type { UnifiedUser } from './UserListPanel';
import { AttendancePunchDetails } from '@/shared/components/attendance/AttendancePunchDetails';

interface UserAttendanceTabProps {
  user: UnifiedUser;
  clinicId: string | null;
}

export function UserAttendanceTab({ user, clinicId }: UserAttendanceTabProps) {
  const now = new Date();
  const monthStart = format(startOfMonth(now), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(now), 'yyyy-MM-dd');

  const { data: attendance, isLoading } = useQuery({
    queryKey: ['user-attendance', clinicId, user.id, user.type, monthStart],
    queryFn: async () => {
      if (!clinicId || !user.user_id) return [];
      const { data: member, error: memberError } = await supabase.from('staff_members').select('id').eq('clinic_id', clinicId).eq('user_id', user.user_id).maybeSingle();
      if (memberError) throw memberError;
      if (!member) return [];
      const staffId = member.id;
      const { data, error } = await (supabase as any)
        .from('staff_attendance')
        .select('*')
        .eq('staff_member_id', staffId)
        .eq('clinic_id', clinicId)
        .gte('attendance_date', monthStart)
        .lte('attendance_date', monthEnd)
        .order('attendance_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }

  const present = attendance?.filter((a: any) => a.status === 'present').length || 0;
  const absent = attendance?.filter((a: any) => a.status === 'absent').length || 0;
  const late = attendance?.filter((a: any) => a.status === 'late').length || 0;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Attendance — {format(now, 'MMMM yyyy')}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="border rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-scoring-excellent">{present}</p>
          <p className="text-xs text-muted-foreground">Present</p>
        </div>
        <div className="border rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-scoring-poor">{absent}</p>
          <p className="text-xs text-muted-foreground">Absent</p>
        </div>
        <div className="border rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-scoring-average">{late}</p>
          <p className="text-xs text-muted-foreground">Late</p>
        </div>
      </div>

      {attendance && attendance.length > 0 ? (
        <div className="space-y-1">
          {attendance.slice(0, 15).map((record: any) => (
            <div key={record.id} className="space-y-2 py-2 px-2 border-b text-sm">
              <div className="flex items-center justify-between gap-2">
              <span>{format(new Date(record.attendance_date), 'dd MMM')}</span>
              <Badge variant="outline" className={
                record.status === 'present' ? 'bg-green-50 text-green-700' :
                record.status === 'absent' ? 'bg-red-50 text-red-700' :
                'bg-amber-50 text-amber-700'
              }>
                {record.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {record.clock_in ? format(new Date(record.clock_in), 'HH:mm') : '—'}
                {record.clock_out ? ` → ${format(new Date(record.clock_out), 'HH:mm')}` : ''}
              </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><p className="mb-1 text-xs font-medium">Clock in</p><AttendancePunchDetails record={record} punch="in" /></div>
                <div><p className="mb-1 text-xs font-medium">Clock out</p><AttendancePunchDetails record={record} punch="out" /></div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-6">No attendance records this month</p>
      )}
    </div>
  );
}
