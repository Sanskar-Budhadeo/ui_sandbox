import { useState } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { 
  Stethoscope, 
  Plus, 
  Mail, 
  Phone, 
  BadgeCheck, 
  Clock,
  Users,
  Loader2,
  CheckCircle,
  XCircle,
  Pencil
} from 'lucide-react';
import { EditDoctorDialog } from './user-management/EditDoctorDialog';
import { useAuth } from '@/contexts/AuthContext';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { getDoctorVerificationReadiness } from '@/lib/doctorVerificationReadiness';

interface ClinicDoctorsTabProps {
  clinicId: string;
}

interface DoctorFormData {
  full_name: string;
  email: string;
  phone: string;
  medical_license_number: string;
  specialization: string;
}

const initialFormData: DoctorFormData = {
  full_name: '',
  email: '',
  phone: '',
  medical_license_number: '',
  specialization: '',
};

export function ClinicDoctorsTab({ clinicId }: ClinicDoctorsTabProps) {
  const { clinicDoctors, refetch } = useClinic();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState<DoctorFormData>(initialFormData);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [editDoctor, setEditDoctor] = useState<any>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
    name: string;
  } | null>(null);

  const handleVerifyDoctor = async (doctorId: string) => {
    const target = (clinicDoctors || []).find((d: any) => d.id === doctorId) as any;
    if (target) {
      const { ready, missing } = getDoctorVerificationReadiness({
        full_name: target.full_name,
        email: target.email,
        phone: target.phone,
        medical_license_number: target.medical_license_number,
        specialization: target.specialization,
      });
      if (!ready) {
        toast.error('Cannot verify yet — details missing', {
          description: `Add: ${missing.join(', ')}`,
        });
        return;
      }
    }
    setVerifyingId(doctorId);
    try {
      const { error } = await supabase
        .from('doctor_profiles')
        .update({
          is_verified: true,
          verification_status: 'verified',
          verification_reviewed_at: new Date().toISOString(),
          verification_reviewed_by: user?.id || null,
        })
        .eq('id', doctorId);
      if (error) throw error;
      toast.success('Doctor verified successfully');
      refetch();
      void invalidateClinicState(queryClient, clinicId);
    } catch (err: any) {
      toast.error(err.message || 'Failed to verify doctor');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleRejectDoctor = async (doctorId: string) => {
    const reason = window.prompt('Enter rejection reason:');
    if (!reason) return;
    setRejectingId(doctorId);
    try {
      const { error } = await supabase
        .from('doctor_profiles')
        .update({
          verification_status: 'rejected',
          rejection_reason: reason,
          verification_reviewed_at: new Date().toISOString(),
          verification_reviewed_by: user?.id || null,
        })
        .eq('id', doctorId);
      if (error) throw error;
      toast.success('Doctor rejected');
      refetch();
      void invalidateClinicState(queryClient, clinicId);
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject doctor');
    } finally {
      setRejectingId(null);
    }
  };

  const doctors = clinicDoctors || [];
  const verifiedDoctors = doctors.filter(d => d.is_verified);
  const pendingDoctors = doctors.filter(d => !d.is_verified);

  const createDoctorMutation = useMutation({
    mutationFn: async (data: DoctorFormData) => {
      const { data: response, error } = await supabase.functions.invoke('register-clinic-doctor', {
        body: {
          clinic_id: clinicId,
          email: data.email,
          full_name: data.full_name,
          phone: data.phone || null,
          medical_license_number: data.medical_license_number,
          specialization: data.specialization ? [data.specialization] : [],
        },
      });

      if (error) throw new Error(error.message);
      if (response?.error) throw new Error(response.error);
      
      return response;
    },
    onSuccess: (response) => {
      setShowAddDialog(false);
      setCreatedCredentials({
        email: formData.email,
        password: response.temporary_password,
        name: formData.full_name,
      });
      setFormData(initialFormData);
      refetch();
      void invalidateClinicState(queryClient, clinicId);
      toast.success('Doctor account created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create doctor account');
    },
  });

  const handleSubmit = () => {
    if (!formData.full_name || !formData.email || !formData.medical_license_number) {
      toast.error('Please fill all required fields');
      return;
    }
    createDoctorMutation.mutate(formData);
  };

  const handleCloseDialog = () => {
    setShowAddDialog(false);
    setFormData(initialFormData);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Doctors</p>
                <p className="text-2xl font-bold">{doctors.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <BadgeCheck className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Verified</p>
                <p className="text-2xl font-bold">{verifiedDoctors.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{pendingDoctors.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Doctors List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Clinic Doctors</CardTitle>
              <CardDescription>Manage doctors in your clinic</CardDescription>
            </div>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Doctor
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {doctors.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Stethoscope className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">No doctors registered</p>
              <p className="text-sm">Add your first doctor to get started</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {doctors.map((doctor) => (
                <Card key={doctor.id} className="border">
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={doctor.avatar_url || undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {getInitials(doctor.full_name || 'DR')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold truncate">
                            {doctor.full_name}
                          </h4>
                          {doctor.is_verified ? (
                            <Badge variant="secondary" className="bg-green-100 text-green-700">
                              <BadgeCheck className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-amber-100 text-amber-700">
                              <Clock className="h-3 w-3 mr-1" />
                              Pending
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                          <Mail className="h-3 w-3" />
                          <span className="truncate">{doctor.email}</span>
                        </div>
                        {doctor.phone && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            <span>{doctor.phone}</span>
                          </div>
                        )}
                        {doctor.specialization?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {doctor.specialization.slice(0, 2).map((spec: string) => (
                              <Badge key={spec} variant="outline" className="text-xs">
                                {spec}
                              </Badge>
                            ))}
                            {doctor.specialization.length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{doctor.specialization.length - 2}
                              </Badge>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-2 font-mono">
                          License: {doctor.medical_license_number || 'N/A'}
                        </p>
                        <Button size="sm" variant="outline" className="mt-2" onClick={() => setEditDoctor(doctor)}>
                          <Pencil className="h-3 w-3 mr-1" /> Edit
                        </Button>
                        {!doctor.is_verified && (() => {
                          const readiness = getDoctorVerificationReadiness({
                            full_name: (doctor as any).full_name,
                            email: (doctor as any).email,
                            phone: (doctor as any).phone,
                            medical_license_number: (doctor as any).medical_license_number,
                            specialization: (doctor as any).specialization,
                          });
                          return (
                          <div className="mt-3 space-y-2">
                          {!readiness.ready && (
                            <p className="text-xs text-amber-600">
                              Missing before verification: {readiness.missing.join(', ')}
                            </p>
                          )}
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 border-green-200 hover:bg-green-50"
                              onClick={() => handleVerifyDoctor(doctor.id)}
                              disabled={verifyingId === doctor.id || !readiness.ready}
                            >
                              {verifyingId === doctor.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-200 hover:bg-red-50"
                              onClick={() => handleRejectDoctor(doctor.id)}
                              disabled={rejectingId === doctor.id}
                            >
                              {rejectingId === doctor.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <XCircle className="h-3 w-3 mr-1" />}
                              Reject
                            </Button>
                           </div>
                          </div>
                          );
                        })()}
                       </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {editDoctor && (
        <EditDoctorDialog
          open={!!editDoctor}
          onOpenChange={(o) => { if (!o) { setEditDoctor(null); refetch(); } }}
          doctor={{ ...editDoctor, profiles: { full_name: editDoctor.full_name, phone: editDoctor.phone } }}
          clinicId={clinicId}
        />
      )}

      {/* Add Doctor Dialog */}
      <Dialog open={showAddDialog} onOpenChange={handleCloseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Doctor</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Full Name *</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Dr. John Doe"
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="doctor@clinic.com"
              />
              <p className="text-xs text-muted-foreground mt-1">
                An account will be created with this email
              </p>
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 9876543210"
              />
            </div>
            <div>
              <Label>Medical License Number *</Label>
              <Input
                value={formData.medical_license_number}
                onChange={(e) => setFormData({ ...formData, medical_license_number: e.target.value })}
                placeholder="MCI-123456"
              />
            </div>
            <div>
              <Label>Specialization</Label>
              <Input
                value={formData.specialization}
                onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                placeholder="Dermatology"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleCloseDialog} className="flex-1">
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit} 
                className="flex-1"
                disabled={createDoctorMutation.isPending}
              >
                {createDoctorMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Doctor'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Credentials Modal */}
      {createdCredentials && (
        <CredentialsModal
          open={!!createdCredentials}
          onClose={() => setCreatedCredentials(null)}
          email={createdCredentials.email}
          password={createdCredentials.password}
          userType="doctor"
          userName={createdCredentials.name}
        />
      )}
    </div>
  );
}
