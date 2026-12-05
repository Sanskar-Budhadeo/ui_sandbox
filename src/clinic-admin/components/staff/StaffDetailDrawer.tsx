import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { SalarySettingsForm } from './SalarySettingsForm';
import { StaffSalaryHistoryView } from './StaffSalaryHistoryView';
import { staffRoleLabel } from '@/config/roleConfig';
import { CredentialsManager } from '@/components/credentials/CredentialsManager';

interface Props {
  staff: any | null;
  clinicId: string;
  onOpenChange: (open: boolean) => void;
}

export function StaffDetailDrawer({ staff, clinicId, onOpenChange }: Props) {
  const { data: member } = useQuery({
    queryKey: ['staff-member-id-lookup', staff?.id, clinicId],
    queryFn: async () => {
      if (!staff) return null;
      let q = supabase.from('staff_members').select('id').eq('clinic_id', clinicId).limit(1);
      if (staff.user_id) q = q.eq('user_id', staff.user_id);
      else if (staff.email) q = q.eq('email', staff.email);
      else return null;
      const { data } = await q.maybeSingle();
      return data;
    },
    enabled: !!staff,
  });

  return (
    <Sheet open={!!staff} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        {staff && (
          <>
            <SheetHeader>
              <SheetTitle>{staff.full_name}</SheetTitle>
              <SheetDescription className="flex items-center gap-2">
                <Badge variant="outline" className="capitalize">
                  {staffRoleLabel(staff.staff_role)}
                </Badge>
                <span className="text-xs">{staff.branch?.branch_name || ''}</span>
              </SheetDescription>
            </SheetHeader>

            <Tabs defaultValue="salary-settings" className="mt-4">
              <TabsList className="grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 w-full">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
                <TabsTrigger value="schedule">Schedule</TabsTrigger>
                <TabsTrigger value="salary-settings">Salary Settings</TabsTrigger>
                <TabsTrigger value="salary-history">Salary History</TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="mt-4 space-y-2">
                <Row label="Email" value={staff.email} />
                <Row label="Phone" value={staff.phone || '—'} />
                <Row label="Branch" value={staff.branch?.branch_name || '—'} />
                <Row label="Status" value={staff.is_active ? 'Active' : 'Inactive'} />
              </TabsContent>

              <TabsContent value="documents" className="mt-4">
                <CredentialsManager
                  subjectType="staff"
                  subjectId={staff.id}
                  clinicId={clinicId}
                  title="Certificates & Documents"
                  description="Therapy / nursing certifications, ID proof and contracts. Stored privately."
                />
              </TabsContent>

              <TabsContent value="schedule" className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Manage this staff member's weekly schedule and time-off from the Rosters page.
                </p>
              </TabsContent>

              <TabsContent value="salary-settings" className="mt-4">
                <SalarySettingsForm branchStaff={staff} clinicId={clinicId} />
              </TabsContent>

              <TabsContent value="salary-history" className="mt-4">
                <StaffSalaryHistoryView staffMemberId={member?.id} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex justify-between border-b pb-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
