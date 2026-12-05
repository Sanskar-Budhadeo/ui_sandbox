import { Card } from '@/components/ui/card';
import { Building2, MapPin, Phone, Mail } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
  address?: string;
  phone?: string;
  email?: string;
  is_active: boolean;
  created_at: string;
}

interface BranchListProps {
  branches: Branch[];
  isLoading: boolean;
}

export const BranchList = ({ branches, isLoading }: BranchListProps) => {
  if (isLoading) {
    return <div>Loading branches...</div>;
  }

  if (branches.length === 0) {
    return (
      <Card className="p-12 text-center">
        <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No branches yet</h3>
        <p className="text-muted-foreground">
          Add your first clinic branch to get started
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {branches.map((branch) => (
        <Card key={branch.id} className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">{branch.branch_name}</h3>
                <p className="text-sm text-muted-foreground">Code: {branch.branch_code}</p>
              </div>
            </div>
            <Badge variant={branch.is_active ? "default" : "secondary"}>
              {branch.is_active ? "Active" : "Inactive"}
            </Badge>
          </div>
          
          <div className="space-y-2 text-sm">
            {branch.address && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span>{branch.address}</span>
              </div>
            )}
            {branch.phone && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>{branch.phone}</span>
              </div>
            )}
            {branch.email && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>{branch.email}</span>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
};
