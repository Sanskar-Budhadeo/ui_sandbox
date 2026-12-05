import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Copy, Plus, Trash2, GitBranch } from 'lucide-react';
import { StepProps, BranchData, createEmptyBranch } from './types';
import { BranchFormCard } from './BranchFormCard';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';

export const ClinicBranchStep: React.FC<StepProps> = ({ data, onChange, errors = {} }) => {
  const { data: doctors, isLoading: loadingDoctors } = useQuery({
    queryKey: ['selectable-doctors-for-branch'],
    queryFn: async () => {
      // Include not-yet-verified doctors: a freshly created doctor is pending,
      // and hiding them made branch/owner assignment look broken.
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          user_id,
          is_verified,
          medical_license_number,
          specialization,
          profiles!doctor_profiles_user_id_fkey (full_name, email)
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch selected license tier for branch quota
  const { data: selectedTier } = useQuery({
    queryKey: ['license-tier-detail', data.license_tier_id],
    queryFn: async () => {
      if (!data.license_tier_id) return null;
      const { data: tier, error } = await supabase
        .from('license_tiers')
        .select('*')
        .eq('id', data.license_tier_id)
        .single();
      if (error) throw error;
      return tier;
    },
    enabled: !!data.license_tier_id,
  });

  // Auto-generate branch code for primary branch
  useEffect(() => {
    if (!data.branch_code && data.branch_name) {
      const code = data.branch_name
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
      onChange({ branch_code: code || 'MAIN' });
    }
  }, [data.branch_name]);

  const totalBranches = 1 + data.additional_branches.length;
  const maxBranches = selectedTier?.max_branches || Infinity;
  const canAddMore = totalBranches < maxBranches;

  const copyFromClinic = () => {
    onChange({
      branch_address: data.address,
      branch_phone: data.phone,
      branch_email: data.email,
    });
  };

  const handlePrimaryBranchChange = (updates: Partial<BranchData>) => {
    const mapped: Partial<typeof data> = {};
    if (updates.branch_name !== undefined) mapped.branch_name = updates.branch_name;
    if (updates.branch_code !== undefined) mapped.branch_code = updates.branch_code;
    if (updates.branch_address !== undefined) mapped.branch_address = updates.branch_address;
    if (updates.branch_phone !== undefined) mapped.branch_phone = updates.branch_phone;
    if (updates.branch_email !== undefined) mapped.branch_email = updates.branch_email;
    if (updates.branch_is_active !== undefined) mapped.branch_is_active = updates.branch_is_active;
    if (updates.doctor_id !== undefined) mapped.branch_doctor_id = updates.doctor_id;
    if (updates.doctor_mode !== undefined) mapped.branch_doctor_mode = updates.doctor_mode;
    if (updates.new_doctor !== undefined) mapped.branch_new_doctor = updates.new_doctor;
    if (updates.rooms !== undefined) mapped.branch_rooms = updates.rooms;
    onChange(mapped);
  };

  const addBranch = () => {
    onChange({
      additional_branches: [...data.additional_branches, createEmptyBranch()],
    });
  };

  const updateAdditionalBranch = (index: number, updates: Partial<BranchData>) => {
    const updated = [...data.additional_branches];
    updated[index] = { ...updated[index], ...updates };
    // Auto-generate code for additional branches
    if (updates.branch_name && !updated[index].branch_code) {
      updated[index].branch_code = updates.branch_name
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
    }
    onChange({ additional_branches: updated });
  };

  const removeBranch = (index: number) => {
    const updated = data.additional_branches.filter((_, i) => i !== index);
    onChange({ additional_branches: updated });
  };

  // Map primary branch to BranchData shape for the form card
  const primaryBranch: BranchData = {
    branch_name: data.branch_name,
    branch_code: data.branch_code,
    branch_address: data.branch_address,
    branch_phone: data.branch_phone,
    branch_email: data.branch_email,
    branch_is_active: data.branch_is_active,
    doctor_id: data.branch_doctor_id,
    doctor_mode: data.branch_doctor_mode,
    new_doctor: data.branch_new_doctor,
    rooms: data.branch_rooms || [],
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-4">
        <div className="inline-flex items-center gap-2">
          <h3 className="text-lg font-semibold">Branch Setup</h3>
          <SectionInfoTooltip
            title="Clinic Branches & Facilities"
            description="Set up your primary clinic facility and configure satellite branches or operating suites."
            guidelines={[
              'At least one active primary branch is required for scheduling appointments and generating invoices',
              'Branch codes serve as billing and UHID identifiers (e.g. MAIN, WEST)',
              'You can define consultation rooms and assign designated branch doctors'
            ]}
            example="Main Branch (MAIN), Downtown Center (DWTN)"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Configure branches for this clinic
        </p>
        {selectedTier && (
          <Badge variant="outline" className="mt-2">
            {totalBranches} of {selectedTier.max_branches} branches
          </Badge>
        )}
      </div>

      {/* Primary Branch */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <GitBranch className="h-4 w-4" />
              Primary Branch
            </CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={copyFromClinic}>
              <Copy className="h-4 w-4 mr-2" />
              Copy from Clinic
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <BranchFormCard
            branch={primaryBranch}
            onChange={handlePrimaryBranchChange}
            doctors={doctors}
            loadingDoctors={loadingDoctors}
            errors={{
              branch_name: errors.branch_name,
              branch_code: errors.branch_code,
              branch_phone: errors.branch_phone,
              branch_email: errors.branch_email,
              doctor_id: errors.branch_doctor_id,
              'new_doctor.full_name': errors['branch_new_doctor.full_name'],
              'new_doctor.email': errors['branch_new_doctor.email'],
              'new_doctor.phone': errors['branch_new_doctor.phone'],
              'new_doctor.medical_license_number': errors['branch_new_doctor.medical_license_number'],
              'new_doctor.specialization': errors['branch_new_doctor.specialization'],
            } as Record<string, string>}
          />
        </CardContent>
      </Card>

      {/* Additional Branches */}
      {data.additional_branches.map((branch, index) => (
        <Card key={index}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <GitBranch className="h-4 w-4" />
                Branch {index + 2}
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => removeBranch(index)}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Remove
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <BranchFormCard
              branch={branch}
              onChange={(updates) => updateAdditionalBranch(index, updates)}
              doctors={doctors}
              loadingDoctors={loadingDoctors}
            />
          </CardContent>
        </Card>
      ))}

      {/* Add Branch Button */}
      {canAddMore && (
        <Button type="button" variant="outline" className="w-full" onClick={addBranch}>
          <Plus className="h-4 w-4 mr-2" />
          Add Another Branch
        </Button>
      )}

      {!canAddMore && selectedTier && (
        <p className="text-sm text-center text-muted-foreground">
          Maximum branches ({selectedTier.max_branches}) reached for the {selectedTier.tier_label} tier.
        </p>
      )}
    </div>
  );
};
