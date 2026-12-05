import { useAuth } from '@/contexts/AuthContext';
import { DoctorServicesManager } from '@/shared/components/clinical-masters/DoctorServicesManager';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';

export default function MasterServices() {
  const { user } = useAuth();
  const { selectedBranchId } = useBranchFilter();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Clinic Services</CardTitle>
            <CardDescription>Manage services offered by the clinic for public-facing pages and billing</CardDescription>
          </div>
          <BranchSelect value={selectedBranchId} onChange={() => {}} />
        </div>
      </CardHeader>
      <CardContent>
        {user?.id && <DoctorServicesManager doctorId={user.id} branchId={selectedBranchId} />}
      </CardContent>
    </Card>
  );
}
