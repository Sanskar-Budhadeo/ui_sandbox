import { useClinic } from '@/hooks/useClinic';
import { ClinicProcedureCatalog } from '../components/ClinicProcedureCatalog';
import { Loader2 } from 'lucide-react';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';

export default function MasterProcedureCatalog() {
  const { clinic, loading } = useClinic();
  const { selectedBranchId } = useBranchFilter();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!clinic) return null;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <BranchSelect value={selectedBranchId} onChange={() => {}} />
      </div>
      <ClinicProcedureCatalog clinicId={clinic.id} branchId={selectedBranchId} />
    </div>
  );
}
