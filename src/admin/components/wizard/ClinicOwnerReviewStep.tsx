import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Building2, MapPin, Phone, Mail, Settings, User, GitBranch, Wallet, UserPlus, Clock, Shield, Stethoscope } from 'lucide-react';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { StepProps, OwnerMode } from './types';
import { DoctorPicker } from './DoctorPicker';

export const ClinicOwnerReviewStep: React.FC<StepProps> = ({ data, onChange, errors = {} }) => {
  const { data: availableDoctors, isLoading: loadingAvailableDoctors } = useQuery({
    queryKey: ['selectable-doctors-for-wizard'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          user_id,
          is_verified,
          profile:profiles!doctor_profiles_user_id_fkey(
            full_name,
            email
          )
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: selectedTier } = useQuery({
    queryKey: ['license-tier-review', data.license_tier_id],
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

  // Also fetch doctor names for branch assignments
  const { data: allDoctors } = useQuery({
    queryKey: ['selectable-doctors-for-branch-names'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          user_id,
          profiles!doctor_profiles_user_id_fkey (full_name)
        `);
      if (error) throw error;
      return data;
    },
  });

  const getDoctorName = (doctorId: string) => {
    const doc = allDoctors?.find((d: any) => d.user_id === doctorId);
    return doc?.profiles?.full_name || 'Unknown';
  };

  const handleModeChange = (mode: OwnerMode) => {
    onChange({ 
      owner_mode: mode,
      owner_id: mode === 'existing' ? data.owner_id : '',
    });
  };

  const handleNewDoctorChange = (field: string, value: string) => {
    onChange({
      new_doctor: {
        ...data.new_doctor,
        [field]: value,
      },
    });
  };

  const renderBranchDoctor = (mode: string, doctorId: string, newDoctor: typeof data.branch_new_doctor) => {
    if (mode === 'existing' && doctorId) {
      return <span>{getDoctorName(doctorId)}</span>;
    } else if (mode === 'create' && newDoctor.full_name) {
      return (
        <span className="flex items-center gap-1">
          <UserPlus className="h-3 w-3" />
          New: {newDoctor.full_name}
        </span>
      );
    }
    return <span className="text-muted-foreground italic">No doctor assigned</span>;
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2">
          <h3 className="text-lg font-semibold">Review & Assign Owner</h3>
          <SectionInfoTooltip
            title="Clinic Owner & Creation Gate"
            description="Assign the primary administrator or doctor owner who will have top-level governance over the clinic."
            guidelines={[
              'Select an existing physician account or create a brand new owner account',
              'The owner holds master privileges for subscription, role management, and clinic finances',
              'Completing this step provisions the clinic entity and unlocks all subsequent operations'
            ]}
            example="Dr. Jane Smith, owner@clinic.com"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Review your clinic setup and assign an owner
        </p>
      </div>

      {/* Owner Assignment */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" />
            Clinic Owner <span className="text-destructive">*</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup
            value={data.owner_mode}
            onValueChange={(value) => handleModeChange(value as OwnerMode)}
            className="space-y-4"
          >
            <div className="flex items-start space-x-3">
              <RadioGroupItem value="existing" id="existing" className="mt-1" />
              <div className="flex-1 space-y-2">
                <Label htmlFor="existing" className="flex items-center gap-2 cursor-pointer">
                  <User className="h-4 w-4" />
                  Select Existing Doctor
                </Label>
                {data.owner_mode === 'existing' && (
                  <div className="mt-2">
                    <DoctorPicker
                      doctors={availableDoctors as any}
                      value={data.owner_id || ''}
                      onChange={(userId) => onChange({ owner_id: userId })}
                      loading={loadingAvailableDoctors}
                    />
                  </div>
                )}
                {data.owner_mode === 'existing' && errors.owner_id && (
                  <p className="text-xs text-destructive">{errors.owner_id}</p>
                )}
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <RadioGroupItem value="create" id="create" className="mt-1" />
              <div className="flex-1 space-y-3">
                <Label htmlFor="create" className="flex items-center gap-2 cursor-pointer">
                  <UserPlus className="h-4 w-4" />
                  Create New Doctor
                </Label>
                {data.owner_mode === 'create' && (
                  <div className="space-y-3 p-4 bg-muted/30 rounded-lg border">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Full Name *</Label>
                        <Input
                          value={data.new_doctor.full_name}
                          onChange={(e) => handleNewDoctorChange('full_name', e.target.value)}
                          placeholder="Dr. John Doe"
                        />
                        {errors['new_doctor.full_name'] && (
                          <p className="text-xs text-destructive">{errors['new_doctor.full_name']}</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Email *</Label>
                        <Input
                          type="email"
                          value={data.new_doctor.email}
                          onChange={(e) => handleNewDoctorChange('email', e.target.value)}
                          placeholder="doctor@example.com"
                        />
                        {errors['new_doctor.email'] && (
                          <p className="text-xs text-destructive">{errors['new_doctor.email']}</p>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Phone *</Label>
                        <Input
                          value={data.new_doctor.phone}
                          onChange={(e) => handleNewDoctorChange('phone', e.target.value)}
                          placeholder="+91 9876543210"
                        />
                        {errors['new_doctor.phone'] && (
                          <p className="text-xs text-destructive">{errors['new_doctor.phone']}</p>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Medical License # *</Label>
                        <Input
                          value={data.new_doctor.medical_license_number}
                          onChange={(e) => handleNewDoctorChange('medical_license_number', e.target.value)}
                          placeholder="MCI-12345"
                        />
                        {errors['new_doctor.medical_license_number'] && (
                          <p className="text-xs text-destructive">{errors['new_doctor.medical_license_number']}</p>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Specialization *</Label>
                      <Input
                        value={data.new_doctor.specialization}
                        onChange={(e) => handleNewDoctorChange('specialization', e.target.value)}
                        placeholder="Dermatology, Cosmetology"
                      />
                      {errors['new_doctor.specialization'] && (
                        <p className="text-xs text-destructive">{errors['new_doctor.specialization']}</p>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      A temporary password will be generated and displayed after clinic creation.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <RadioGroupItem value="none" id="none" className="mt-1" />
              <div className="flex-1">
                <Label htmlFor="none" className="flex items-center gap-2 cursor-pointer">
                  <Clock className="h-4 w-4" />
                  Assign Owner Later
                </Label>
                <p className="text-xs text-muted-foreground mt-1">
                  You can assign a clinic owner after creation
                </p>
              </div>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Summary */}
      <Card className="bg-muted/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Setup Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Clinic Info */}
          <div className="flex items-start gap-3 p-3 bg-background rounded-lg">
            {data.clinic_logo_url ? (
              <img src={data.clinic_logo_url} alt="Logo" className="h-12 w-12 shrink-0 rounded-lg object-contain bg-muted" />
            ) : (
              <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                <Building2 className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1">
              <p className="font-semibold">{data.clinic_name || 'Clinic Name'}</p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                <Badge variant="outline" className="text-xs">Code: Auto-generated</Badge>
                {selectedTier && (
                  <Badge variant="secondary" className="text-xs flex items-center gap-1">
                    <Shield className="h-3 w-3" />
                    {selectedTier.tier_label}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* License Tier Details */}
          {selectedTier && (
            <div className="space-y-1 text-sm">
              <p className="font-medium text-muted-foreground flex items-center gap-1">
                <Shield className="h-3 w-3" /> License Tier
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{selectedTier.max_branches} branches</Badge>
                <Badge variant="secondary">{selectedTier.max_kiosks} kiosks</Badge>
              </div>
            </div>
          )}

          {/* Contact */}
          {(data.phone || data.email || data.address) && (
            <div className="space-y-1 text-sm">
              <p className="font-medium text-muted-foreground">Contact</p>
              {data.phone && <p className="flex items-center gap-2"><Phone className="h-3 w-3" /> {data.phone}</p>}
              {data.email && <p className="flex items-center gap-2"><Mail className="h-3 w-3" /> {data.email}</p>}
              {data.address && <p className="flex items-center gap-2"><MapPin className="h-3 w-3" /> {data.address}</p>}
            </div>
          )}

          {/* Branches */}
          <div className="space-y-2 text-sm">
            <p className="font-medium text-muted-foreground flex items-center gap-1">
              <GitBranch className="h-3 w-3" /> Branches ({1 + data.additional_branches.length})
            </p>
            
            {/* Primary */}
            <div className="p-2 bg-background rounded-lg space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium">{data.branch_name} ({data.branch_code || 'MAIN'})</span>
                <Badge variant="outline" className="text-xs">Primary</Badge>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Stethoscope className="h-3 w-3" />
                {renderBranchDoctor(data.branch_doctor_mode, data.branch_doctor_id, data.branch_new_doctor)}
              </div>
            </div>

            {/* Additional */}
            {data.additional_branches.map((branch, i) => (
              <div key={i} className="p-2 bg-background rounded-lg space-y-1">
                <span className="font-medium">
                  {branch.branch_name || `Branch ${i + 2}`} ({branch.branch_code || 'AUTO'})
                </span>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Stethoscope className="h-3 w-3" />
                  {renderBranchDoctor(branch.doctor_mode, branch.doctor_id, branch.new_doctor)}
                </div>
              </div>
            ))}
          </div>


          {/* Owner */}
          <div className="space-y-1 text-sm">
            <p className="font-medium text-muted-foreground flex items-center gap-1">
              <User className="h-3 w-3" /> Owner
            </p>
            {data.owner_mode === 'existing' && data.owner_id ? (
              <p>
                {availableDoctors?.find((d: any) => d.user_id === data.owner_id)?.profile?.full_name || 'Selected Doctor'}
              </p>
            ) : data.owner_mode === 'create' && data.new_doctor.full_name ? (
              <p className="flex items-center gap-2">
                <UserPlus className="h-3 w-3" />
                {data.new_doctor.full_name} (New Account)
              </p>
            ) : (
              <p className="text-muted-foreground italic">No owner - assign later</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
