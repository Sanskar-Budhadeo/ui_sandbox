import { Card } from '@/components/ui/card';
import { Users, Mail, Phone, Building2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Staff {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  staff_role: string;
  is_active: boolean;
  clinic_branches?: {
    branch_name: string;
  };
  created_at: string;
}

interface StaffListProps {
  staff: Staff[];
  isLoading: boolean;
}

export const StaffList = ({ staff, isLoading }: StaffListProps) => {
  if (isLoading) {
    return <div>Loading staff...</div>;
  }

  if (staff.length === 0) {
    return (
      <Card className="p-12 text-center">
        <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No staff members yet</h3>
        <p className="text-muted-foreground">
          Add staff members to manage your branches
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {staff.map((member) => (
        <Card key={member.id} className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">{member.full_name}</h3>
                <p className="text-sm text-muted-foreground capitalize">
                  {member.staff_role.replace('_', ' ')}
                </p>
              </div>
            </div>
            <Badge variant={member.is_active ? "default" : "secondary"}>
              {member.is_active ? "Active" : "Inactive"}
            </Badge>
          </div>
          
          <div className="space-y-2 text-sm">
            {member.clinic_branches && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 className="h-4 w-4" />
                <span>{member.clinic_branches.branch_name}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="h-4 w-4" />
              <span>{member.email}</span>
            </div>
            {member.phone && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>{member.phone}</span>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
};
