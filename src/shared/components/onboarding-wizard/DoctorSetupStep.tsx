import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Stethoscope, Loader2, CheckCircle2, Clock, Crown, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { NewDoctorData } from './types';

export interface DoctorSetupStepProps {
  clinicId: string;
  onSaved?: () => void;
}

export function DoctorSetupStep({ clinicId, onSaved }: DoctorSetupStepProps) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [createdDoctor, setCreatedDoctor] = useState<{ email: string; password: string; name: string } | null>(null);
  const [isAssigningOwner, setIsAssigningOwner] = useState<string | null>(null);
  const [formData, setFormData] = useState<NewDoctorData>({
    full_name: '',
    email: '',
    phone: '',
    medical_license_number: '',
    specialization: '',
    is_clinic_owner: false,
  });

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ['wizard-doctors', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          *,
          profile:profiles!doctor_profiles_user_id_fkey(full_name, email, phone, avatar_url)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const assignDoctorAsOwner = async (doctorUserId: string, doctorName?: string, showSuccessToast = true) => {
    setIsAssigningOwner(doctorUserId);
    try {
      // 1. Remove owner flag from all other doctors in this clinic
      await supabase
        .from('doctor_profiles')
        .update({ is_clinic_owner: false, updated_at: new Date().toISOString() })
        .eq('clinic_id', clinicId)
        .eq('is_clinic_owner', true);

      // 2. Set this doctor as owner
      const { error: setDocErr } = await supabase
        .from('doctor_profiles')
        .update({ is_clinic_owner: true, updated_at: new Date().toISOString() })
        .eq('user_id', doctorUserId)
        .eq('clinic_id', clinicId);
      if (setDocErr) throw setDocErr;

      // 3. Remove existing owner in clinic_admins for this clinic
      await supabase
        .from('clinic_admins')
        .delete()
        .eq('clinic_id', clinicId)
        .eq('admin_role', 'owner');

      // 4. Upsert this doctor into clinic_admins as owner
      const { error: adminErr } = await supabase
        .from('clinic_admins')
        .upsert(
          { clinic_id: clinicId, user_id: doctorUserId, admin_role: 'owner' },
          { onConflict: 'clinic_id,user_id' }
        );
      if (adminErr) throw adminErr;

      // 5. Invalidate relevant queries
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wizard-doctors', clinicId] }),
        queryClient.invalidateQueries({ queryKey: ['clinic-setup-status', clinicId] }),
        queryClient.invalidateQueries({ queryKey: ['clinic', clinicId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-clinics'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-clinic-doctors', clinicId] }),
      ]);

      if (showSuccessToast) {
        toast.success(doctorName ? `${doctorName} has been assigned as Clinic Owner` : 'Clinic Owner assigned successfully');
      }
      onSaved?.();
    } catch (err: any) {
      console.error('Failed to assign clinic owner:', err);
      toast.error(err.message || 'Failed to assign clinic owner');
    } finally {
      setIsAssigningOwner(null);
    }
  };

  const createMutation = useMutation({
    mutationFn: async (data: NewDoctorData) => {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) throw new Error('Not authenticated');

      const response = await supabase.functions.invoke('register-clinic-doctor', {
        body: {
          clinic_id: clinicId,
          email: data.email,
          full_name: data.full_name,
          phone: data.phone || null,
          medical_license_number: data.medical_license_number,
          specialization: data.specialization ? [data.specialization] : [],
          is_clinic_owner: !!data.is_clinic_owner,
        },
        headers: {
          Authorization: `Bearer ${session.session.access_token}`,
        },
      });

      if (response.error) {
        let errorMessage = response.error.message;
        try {
          const errBody = await response.error.context?.json?.();
          if (errBody?.error) errorMessage = errBody.error;
        } catch {}
        throw new Error(errorMessage);
      }
      if (response.data?.error) throw new Error(response.data.error);
      return response.data;
    },
    onSuccess: async (data) => {
      if (formData.is_clinic_owner && data?.doctor?.id) {
        await assignDoctorAsOwner(data.doctor.id, formData.full_name, false);
      } else {
        queryClient.invalidateQueries({ queryKey: ['wizard-doctors', clinicId] });
        queryClient.invalidateQueries({ queryKey: ['clinic-setup-status', clinicId] });
      }

      setCreatedDoctor({
        email: formData.email,
        password: data.temporary_password,
        name: formData.full_name,
      });
      setShowCredentials(true);
      resetForm();
      onSaved?.();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create doctor');
    },
  });

  const openAddDoctorDialog = () => {
    const hasOwner = doctors.some((d: any) => d.is_clinic_owner);
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      medical_license_number: '',
      specialization: '',
      is_clinic_owner: !hasOwner,
    });
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      medical_license_number: '',
      specialization: '',
      is_clinic_owner: false,
    });
    setIsDialogOpen(false);
  };

  const [isCheckingEmail, setIsCheckingEmail] = useState(false);

  const handleSubmit = async () => {
    if (!formData.full_name.trim()) {
      toast.error('Full name is required');
      return;
    }
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (!formData.medical_license_number.trim()) {
      toast.error('Medical license number is required');
      return;
    }

    // Pre-check email availability across all user roles
    setIsCheckingEmail(true);
    try {
      const { data: checkRes, error: checkErr } = await (supabase.rpc as any)('check_email_available', {
        p_email: cleanEmail,
      });
      if (checkErr) throw checkErr;
      if (checkRes && !checkRes.available) {
        toast.error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
        return;
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to verify email availability');
      return;
    } finally {
      setIsCheckingEmail(false);
    }

    createMutation.mutate({ ...formData, email: cleanEmail });
  };

  const hasOwner = doctors.some((d: any) => d.is_clinic_owner);

  return (
    <div className="space-y-6">
      {doctors.length > 0 && !hasOwner && (
        <div className="flex items-start gap-3 p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-900 dark:text-amber-200 text-sm">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold block">No Clinic Owner Assigned:</span>
            <span>
              Every clinic requires an owner to hold full administrative and clinic setup access. Click &quot;Assign as Owner&quot; next to a doctor below to assign them as the clinic owner.
            </span>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg">Clinic Doctors</CardTitle>
                <SectionInfoTooltip
                  title="Doctors & Medical Practitioners"
                  description="Register licensed physicians, dermatologists, and specialists who conduct visits and sign prescriptions."
                  guidelines={[
                    'Medical registration numbers are required for regulatory prescription validity',
                    'At least one doctor should be designated as the Clinic Owner',
                    'Specialty tags enable automatic routing and booking configuration'
                  ]}
                  example="Dr. Jane Smith (Dermatology, Reg: MCI-2018-091)"
                />
              </div>
              <CardDescription>
                Add physicians who will practice at your clinic, and designate the Clinic Owner.
              </CardDescription>
            </div>
            <Button onClick={openAddDoctorDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Doctor
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : doctors.length === 0 ? (
            <div className="text-center py-8">
              <Stethoscope className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Doctors Added</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Add doctors to start scheduling appointments and assign the clinic owner
              </p>
              <Button onClick={openAddDoctorDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Doctor
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {doctors.map((doctor: any) => (
                <div
                  key={doctor.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {doctor.profile?.avatar_url ? (
                      <img
                        src={doctor.profile.avatar_url}
                        alt={doctor.profile?.full_name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Stethoscope className="h-5 w-5 text-primary" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">
                          Dr. {doctor.profile?.full_name || 'Unknown'}
                        </span>
                        {doctor.is_verified ? (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <Clock className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        )}
                        {doctor.is_clinic_owner ? (
                          <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-medium flex items-center gap-1 shadow-sm">
                            <Crown className="h-3.5 w-3.5" />
                            Clinic Owner
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground text-xs">
                            Staff Doctor
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{doctor.profile?.email}</span>
                        {doctor.specialization && (
                          <>
                            <span>•</span>
                            <span>
                              {Array.isArray(doctor.specialization)
                                ? doctor.specialization.join(', ')
                                : doctor.specialization}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {doctor.medical_license_number && (
                      <Badge variant="outline" className="font-mono hidden sm:inline-flex">
                        {doctor.medical_license_number}
                      </Badge>
                    )}
                    {!doctor.is_clinic_owner ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/60 font-medium"
                        disabled={isAssigningOwner === doctor.user_id}
                        onClick={() =>
                          assignDoctorAsOwner(
                            doctor.user_id,
                            doctor.profile?.full_name ? `Dr. ${doctor.profile.full_name}` : undefined
                          )
                        }
                      >
                        {isAssigningOwner === doctor.user_id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                        ) : (
                          <Crown className="h-3.5 w-3.5 mr-1.5 text-amber-500" />
                        )}
                        Assign as Owner
                      </Button>
                    ) : (
                      <div className="flex items-center text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                        <Crown className="h-3.5 w-3.5 mr-1 text-amber-500" />
                        Primary Owner
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Doctor Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Doctor</DialogTitle>
            <DialogDescription>
              Create a new doctor account with login credentials and assign clinic ownership
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="Dr. Jane Smith"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="jane@clinic.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground px-2 py-2 border rounded-md bg-muted/40 shrink-0">+91</span>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={(formData.phone || '').replace(/^\+91/, '').replace(/\D/g, '').slice(0, 10)}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="9876543210"
                  />
                </div>
                {formData.phone && formData.phone.replace(/^\+91/, '').replace(/\D/g, '').length !== 10 && (
                  <p className="text-[11px] text-destructive">Phone number must be exactly 10 digits</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="medical_license_number">Medical License *</Label>
                <Input
                  id="medical_license_number"
                  value={formData.medical_license_number}
                  onChange={(e) => setFormData({ ...formData, medical_license_number: e.target.value })}
                  placeholder="MCI-12345"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="specialization">Specialization</Label>
              <Input
                id="specialization"
                value={formData.specialization}
                onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                placeholder="Dermatology"
              />
            </div>

            {/* Assign as Clinic Owner Checkbox */}
            <div className="flex items-start space-x-3 p-3.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
              <Checkbox
                id="is_clinic_owner"
                checked={formData.is_clinic_owner}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, is_clinic_owner: !!checked }))
                }
                className="mt-0.5 data-[state=checked]:bg-amber-600 data-[state=checked]:border-amber-600"
              />
              <div className="grid gap-1 leading-none">
                <Label
                  htmlFor="is_clinic_owner"
                  className="text-sm font-semibold cursor-pointer flex items-center gap-1.5 text-amber-950 dark:text-amber-200"
                >
                  <Crown className="h-4 w-4 text-amber-600" />
                  Assign as Clinic Owner
                </Label>
                <p className="text-xs text-muted-foreground">
                  Grants full owner &amp; administrator permissions over the clinic portal, settings, and billing.
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetForm}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending || isCheckingEmail}>
              {(createMutation.isPending || isCheckingEmail) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isCheckingEmail ? 'Verifying email...' : 'Create Doctor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials Modal */}
      {createdDoctor && (
        <CredentialsModal
          open={showCredentials}
          onClose={() => {
            setShowCredentials(false);
            setCreatedDoctor(null);
          }}
          email={createdDoctor.email}
          password={createdDoctor.password}
          userType="doctor"
          userName={createdDoctor.name}
        />
      )}
    </div>
  );
}

