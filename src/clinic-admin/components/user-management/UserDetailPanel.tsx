import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserRosterTab } from './UserRosterTab';
import { UserAttendanceTab } from './UserAttendanceTab';
import { UserLeaveTab } from './UserLeaveTab';
import { UserPayrollTab } from './UserPayrollTab';
import { UserPermissionsTab } from './UserPermissionsTab';
import { LoginCredentialsDialog } from './LoginCredentialsDialog';
import { EditDoctorDialog } from './EditDoctorDialog';
import { DoctorWeeklyScheduleDialog } from './DoctorWeeklyScheduleDialog';
import { StaffWeeklyScheduleDialog } from './StaffWeeklyScheduleDialog';
import { Users, Mail, Phone, MapPin, Stethoscope, Calendar, Clock, CalendarDays, DollarSign, KeyRound, TrendingUp, ListChecks, Pencil } from 'lucide-react';
import type { UnifiedUser } from './UserListPanel';

interface UserDetailPanelProps {
  user: UnifiedUser | null;
  clinicId: string | null;
  rosterData: any;
}

export function UserDetailPanel({ user, clinicId, rosterData }: UserDetailPanelProps) {
  const [credOpen, setCredOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);

  if (!user) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Select a user from the list</p>
        </div>
      </div>
    );
  }

  const raw = user.raw || {};

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Profile Header */}
      <div className="border-b p-4 bg-card">
        <div className="flex items-start gap-4">
          <Avatar className="h-14 w-14">
            {user.avatar_url && <AvatarImage src={user.avatar_url} />}
            <AvatarFallback className="text-lg bg-primary/10 text-primary font-semibold">
              {user.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold truncate">{user.full_name}</h2>
              <Badge variant={user.is_active ? 'default' : 'secondary'} className="text-[10px]">
                {user.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
              {user.email && (
                <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{user.email}</span>
              )}
              {user.phone && (
                <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{user.phone}</span>
              )}
              {user.branch_name && (
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{user.branch_name}</span>
              )}
              {user.specialty && (
                <span className="flex items-center gap-1"><Stethoscope className="h-3.5 w-3.5" />{user.specialty}</span>
              )}
            </div>
            {/* Extra info for doctors */}
            {user.type === 'doctor' && raw.medical_license_number && (
              <p className="text-xs text-muted-foreground mt-1">Reg. No: {raw.medical_license_number}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {user.type === 'doctor' && (
              <Button variant="outline" size="sm" className="gap-1" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />Edit Doctor
              </Button>
            )}
            {(
              <Button variant="outline" size="sm" className="gap-1" onClick={() => setSchedOpen(true)}>
                <Calendar className="h-3.5 w-3.5" />Weekly Schedule
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-1" onClick={() => setCredOpen(true)}>
              <KeyRound className="h-3.5 w-3.5" />Login Credentials
            </Button>
          </div>
        </div>
      </div>

      {/* KAN-39: the button opened nothing because the dialog was never rendered. */}
      <LoginCredentialsDialog
        open={credOpen}
        onOpenChange={setCredOpen}
        targetUserId={user.user_id || raw.user_id || user.id}
        targetEmail={user.email}
        targetName={user.full_name}
        clinicId={clinicId}
      />

      {user.type === 'doctor' && (
        <DoctorWeeklyScheduleDialog
          open={schedOpen}
          onOpenChange={setSchedOpen}
          doctorId={raw.id || user.id}
          clinicId={clinicId}
          doctorName={user.full_name}
        />
      )}

      {user.type === 'staff' && (
        <StaffWeeklyScheduleDialog
          open={schedOpen}
          onOpenChange={setSchedOpen}
          staffId={raw.id || user.id}
          branchId={raw.branch_id || null}
          clinicId={clinicId}
          staffName={user.full_name}
        />
      )}

      {user.type === 'doctor' && (
        <EditDoctorDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          doctor={user.raw}
          clinicId={clinicId}
        />
      )}

      {/* Tabbed Content */}
      <Tabs defaultValue="roster" className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-4 h-10 shrink-0">
          <TabsTrigger value="roster" className="gap-1 text-xs data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">
            <Calendar className="h-3.5 w-3.5" />Roster
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1 text-xs data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">
            <Clock className="h-3.5 w-3.5" />Attendance
          </TabsTrigger>
          <TabsTrigger value="leave" className="gap-1 text-xs data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">
            <CalendarDays className="h-3.5 w-3.5" />Leave
          </TabsTrigger>
          <TabsTrigger value="payroll" className="gap-1 text-xs data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">
            <DollarSign className="h-3.5 w-3.5" />Payroll
          </TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1 text-xs data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">
            <KeyRound className="h-3.5 w-3.5" />Permissions
          </TabsTrigger>
        </TabsList>

        <div className="flex-1 overflow-y-auto p-4">
          <TabsContent value="roster" className="mt-0">
            <UserRosterTab user={user} clinicId={clinicId} rosterData={rosterData} />
          </TabsContent>
          <TabsContent value="attendance" className="mt-0">
            <UserAttendanceTab user={user} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="leave" className="mt-0">
            <UserLeaveTab user={user} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="payroll" className="mt-0">
            <UserPayrollTab user={user} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="permissions" className="mt-0">
            <UserPermissionsTab user={user} clinicId={clinicId} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
