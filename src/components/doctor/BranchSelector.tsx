import { doctorClinicId } from '@/lib/doctorClinic';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MapPin } from 'lucide-react';

interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

interface BranchSelectorProps {
  onBranchChange?: (branchId: string) => void;
}

export function BranchSelector({ onBranchChange }: BranchSelectorProps) {
  const { user } = useDoctorAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>(() => {
    return localStorage.getItem('selectedBranchId') || 'all';
  });

  useEffect(() => {
    if (user) {
      fetchBranches();
    }
  }, [user]);

  const fetchBranches = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('clinic_branches')
      .select('id, branch_name, branch_code')
      .eq('clinic_id', await doctorClinicId(user.id))
      .eq('is_active', true)
      .order('branch_name');

    if (error) {
      console.error('Error fetching branches:', error);
      return;
    }

    setBranches(data || []);
  };

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
    localStorage.setItem('selectedBranchId', branchId);
    onBranchChange?.(branchId);
  };

  // Single-branch clinics: pin to the only branch and hide the picker entirely.
  useEffect(() => {
    if (branches.length === 1 && selectedBranch !== branches[0].id) {
      setSelectedBranch(branches[0].id);
      localStorage.setItem('selectedBranchId', branches[0].id);
      onBranchChange?.(branches[0].id);
    }
  }, [branches]);

  if (branches.length <= 1) return null;


  return (
    <Select value={selectedBranch} onValueChange={handleBranchChange}>
      <SelectTrigger className="w-[200px]">
        <MapPin className="w-4 h-4 mr-2" />
        <SelectValue placeholder="Select Branch" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All Branches</SelectItem>
        {branches.map(branch => (
          <SelectItem key={branch.id} value={branch.id}>
            {branch.branch_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
