import React, { useState } from 'react';
import { DoctorLayout } from '@/doctor/components/layout/DoctorLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { 
  Building2, 
  Users, 
  UserPlus, 
  Shield, 
  Copy,
  Check,
  Loader2,
  Mail,
  Phone,
  Award,
  Eye,
  EyeOff,
  MapPin,
  Monitor,
  Save,
  Settings,
  FileText,
  Pill,
  Briefcase
} from 'lucide-react';
import { PrescriptionTemplates } from '@/doctor/components/settings/PrescriptionTemplates';
import { MedicationManagement } from '@/doctor/components/settings/MedicationManagement';
import { DoctorServicesManager } from '@/doctor/components/settings/DoctorServicesManager';
import { ProcedureTypesManager } from '@/doctor/components/settings/ProcedureTypesManager';
import { useClinic } from '@/hooks/useClinic';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert';
import { ClinicLogoUpload } from '@/doctor/components/settings/ClinicLogoUpload';
import { ClinicBranchesTab } from '@/doctor/components/clinic/ClinicBranchesTab';
import { ClinicKiosksTab } from '@/doctor/components/clinic/ClinicKiosksTab';
import { ClinicStaffTab } from '@/doctor/components/clinic/ClinicStaffTab';
import { ClinicPatientsTab } from '@/doctor/components/clinic/ClinicPatientsTab';

export default function ClinicManagement() {
  const { clinic, clinicDoctors, clinicAdmins, isClinicOwner, isClinicAdmin, loading, refetch } = useClinic();
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createdDoctor, setCreatedDoctor] = useState<{ email: string; password: string; name: string } | null>(null);
  const [isSavingClinic, setIsSavingClinic] = useState(false);
  
  // Clinic edit state
  const [clinicAddress, setClinicAddress] = useState(clinic?.address || '');
  const [clinicLogoUrl, setClinicLogoUrl] = useState(clinic?.clinic_logo_url || null);
  
  // Update state when clinic loads
  React.useEffect(() => {
    if (clinic) {
      setClinicAddress(clinic.address || '');
      setClinicLogoUrl(clinic.clinic_logo_url || null);
    }
  }, [clinic]);
  
  // Form state for adding doctor
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    phone: '',
    medical_license_number: '',
    specialization: ''
  });
  const [inviting, setInviting] = useState(false);

  const copyClinicCode = () => {
    if (clinic?.clinic_code) {
      navigator.clipboard.writeText(clinic.clinic_code);
      setCopied(true);
      toast({ title: 'Clinic code copied!' });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyPassword = () => {
    if (createdDoctor?.password) {
      navigator.clipboard.writeText(createdDoctor.password);
      toast({ title: 'Password copied!' });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleSaveClinicInfo = async () => {
    if (!clinic?.id) return;
    
    setIsSavingClinic(true);
    try {
      // Update clinic table
      const { error: clinicError } = await supabase
        .from('clinics')
        .update({
          address: clinicAddress,
          clinic_logo_url: clinicLogoUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinic.id);

      if (clinicError) throw clinicError;

      // Sync to all doctor_profiles in this clinic
      const { error: syncError } = await supabase
        .from('doctor_profiles')
        .update({
          clinic_address: clinicAddress,
          clinic_logo_url: clinicLogoUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('clinic_id', clinic.id);

      if (syncError) throw syncError;

      toast({ title: 'Clinic information updated!' });
      refetch();
    } catch (error: any) {
      console.error('Error saving clinic info:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save clinic information',
        variant: 'destructive',
      });
    } finally {
      setIsSavingClinic(false);
    }
  };

  const handleAddDoctor = async () => {
    if (!formData.email.trim() || !formData.full_name.trim() || !formData.medical_license_number.trim() || !clinic?.id) {
      toast({
        title: 'Missing fields',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    setInviting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await supabase.functions.invoke('register-clinic-doctor', {
        body: {
          clinic_id: clinic.id,
          email: formData.email.trim(),
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim() || null,
          medical_license_number: formData.medical_license_number.trim(),
          specialization: formData.specialization ? formData.specialization.split(',').map(s => s.trim()) : []
        }
      });

      if (response.error) {
        throw new Error(response.error.message || 'Failed to add doctor');
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      // Success - show credentials
      setCreatedDoctor({
        email: formData.email,
        password: response.data.temporary_password,
        name: formData.full_name
      });
      
      setInviteDialogOpen(false);
      setSuccessDialogOpen(true);
      
      // Reset form
      setFormData({
        email: '',
        full_name: '',
        phone: '',
        medical_license_number: '',
        specialization: ''
      });
      
      // Refresh clinic data
      refetch();

    } catch (error: any) {
      console.error('Error adding doctor:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to add doctor',
        variant: 'destructive',
      });
    } finally {
      setInviting(false);
    }
  };

  if (loading) {
    return (
      <DoctorLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DoctorLayout>
    );
  }

  if (!clinic) {
    return (
      <DoctorLayout>
        <div className="p-6">
          <Card>
            <CardContent className="py-12 text-center">
              <Building2 className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Clinic Associated</h3>
              <p className="text-muted-foreground">
                You are not currently part of any clinic. Contact support to set up your clinic.
              </p>
            </CardContent>
          </Card>
        </div>
      </DoctorLayout>
    );
  }

  const canManage = isClinicOwner || isClinicAdmin;

  return (
    <DoctorLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="sr-only">
              <Building2 className="h-6 w-6" />
              Clinic Management
            </h1>
            <p className="text-muted-foreground">
              Manage your clinic, doctors, branches, and devices
            </p>
          </div>
          {canManage && (
            <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add Doctor
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Add Doctor to Clinic</DialogTitle>
                  <DialogDescription>
                    Create a new doctor account linked to your clinic.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="full_name">Full Name *</Label>
                    <Input
                      id="full_name"
                      name="full_name"
                      placeholder="Dr. John Doe"
                      value={formData.full_name}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="doctor@example.com"
                      value={formData.email}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      name="phone"
                      placeholder="+91 9876543210"
                      value={formData.phone}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="medical_license_number">Medical License Number *</Label>
                    <Input
                      id="medical_license_number"
                      name="medical_license_number"
                      placeholder="MCI-12345"
                      value={formData.medical_license_number}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="specialization">Specialization (comma separated)</Label>
                    <Input
                      id="specialization"
                      name="specialization"
                      placeholder="Dermatology, Cosmetology"
                      value={formData.specialization}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddDoctor} disabled={inviting}>
                    {inviting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Add Doctor
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Success Dialog with Credentials */}
        <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-green-600">Doctor Added Successfully</DialogTitle>
              <DialogDescription>
                Share these credentials with {createdDoctor?.name}
              </DialogDescription>
            </DialogHeader>
            <Alert className="bg-amber-50 border-amber-200">
              <AlertTitle className="text-amber-800">Important: Save these credentials</AlertTitle>
              <AlertDescription className="text-amber-700">
                This is the only time the password will be shown. Make sure to share it securely.
              </AlertDescription>
            </Alert>
            <div className="space-y-4 py-2">
              <div className="space-y-1">
                <Label className="text-muted-foreground text-xs">Email</Label>
                <div className="font-medium">{createdDoctor?.email}</div>
              </div>
              <div className="space-y-1">
                <Label className="text-muted-foreground text-xs">Temporary Password</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-muted px-3 py-2 rounded font-mono text-sm">
                    {showPassword ? createdDoctor?.password : '••••••••••••'}
                  </code>
                  <Button variant="ghost" size="icon" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button aria-label="Copy" variant="ghost" size="icon" onClick={copyPassword}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => {
                setSuccessDialogOpen(false);
                setCreatedDoctor(null);
                setShowPassword(false);
              }}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Clinic Info Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-4">
              {clinic.clinic_logo_url ? (
                <img
                  src={clinic.clinic_logo_url}
                  alt={clinic.clinic_name}
                  className="h-16 w-16 rounded-lg object-cover"
                />
              ) : (
                <div className="h-16 w-16 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-8 w-8 text-primary" />
                </div>
              )}
              <div>
                <CardTitle className="text-xl">{clinic.clinic_name}</CardTitle>
                <CardDescription className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-sm bg-muted px-2 py-0.5 rounded">
                    {clinic.clinic_code}
                  </span>
                  <Button variant="ghost" size="sm" onClick={copyClinicCode}>
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold">{clinicDoctors.length}</div>
                <div className="text-xs text-muted-foreground">Doctors</div>
              </div>
              <div className="text-center p-3 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold">{clinicAdmins.length}</div>
                <div className="text-xs text-muted-foreground">Admins</div>
              </div>
              {clinic.phone && (
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <Phone className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                  <div className="text-xs truncate">{clinic.phone}</div>
                </div>
              )}
              {clinic.email && (
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <Mail className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                  <div className="text-xs truncate">{clinic.email}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="info">
          <TabsList>
            <TabsTrigger value="info" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Clinic Info
            </TabsTrigger>
            <TabsTrigger value="doctors" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Doctors ({clinicDoctors.length})
            </TabsTrigger>
            {canManage && (
              <>
                <TabsTrigger value="branches" className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Branches
                </TabsTrigger>
                <TabsTrigger value="kiosks" className="flex items-center gap-2">
                  <Monitor className="h-4 w-4" />
                  Kiosks
                </TabsTrigger>
                <TabsTrigger value="staff" className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Staff
                </TabsTrigger>
                <TabsTrigger value="patients" className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Patients
                </TabsTrigger>
              </>
            )}
            {isClinicOwner && (
              <TabsTrigger value="settings" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </TabsTrigger>
            )}
          </TabsList>

          {/* Clinic Info Tab */}
          <TabsContent value="info" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Clinic Information</CardTitle>
                <CardDescription>
                  {canManage ? 'Update your clinic logo and address' : 'View clinic details'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {canManage ? (
                  <>
                    <ClinicLogoUpload
                      logoUrl={clinicLogoUrl}
                      onLogoUrlChange={setClinicLogoUrl}
                    />
                    <div className="space-y-2">
                      <Label>Clinic Address</Label>
                      <Textarea
                        value={clinicAddress}
                        onChange={(e) => setClinicAddress(e.target.value)}
                        placeholder="Enter clinic address"
                        rows={3}
                      />
                    </div>
                    <Button onClick={handleSaveClinicInfo} disabled={isSavingClinic}>
                      {isSavingClinic ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4 mr-2" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <div className="space-y-4">
                    {clinic.clinic_logo_url && (
                      <div>
                        <Label className="text-muted-foreground">Clinic Logo</Label>
                        <img
                          src={clinic.clinic_logo_url}
                          alt={clinic.clinic_name}
                          className="h-24 w-24 rounded-lg object-cover mt-2"
                        />
                      </div>
                    )}
                    <div>
                      <Label className="text-muted-foreground">Address</Label>
                      <p className="mt-1">{clinic.address || 'No address set'}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Doctors Tab */}
          <TabsContent value="doctors" className="mt-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {clinicDoctors.map((doctor) => (
                <Card key={doctor.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={doctor.avatar_url} />
                        <AvatarFallback>
                          {doctor.full_name?.charAt(0) || 'D'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold truncate">{doctor.full_name || 'Unknown'}</h4>
                          {doctor.is_clinic_owner && (
                            <Badge variant="secondary" className="text-xs">Owner</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{doctor.email}</p>
                        {doctor.specialization && doctor.specialization.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {doctor.specialization.slice(0, 2).map((spec, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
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
                        <div className="flex items-center gap-2 mt-2">
                          {doctor.is_verified ? (
                            <Badge className="bg-green-100 text-green-800 text-xs">
                              <Award className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs">Pending</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Branches Tab (Owner/Admin only) */}
          {canManage && (
            <TabsContent value="branches" className="mt-4">
              <ClinicBranchesTab clinicId={clinic.id} />
            </TabsContent>
          )}

          {/* Kiosks Tab (Owner/Admin only) */}
          {canManage && (
            <TabsContent value="kiosks" className="mt-4">
              <ClinicKiosksTab clinicId={clinic.id} />
            </TabsContent>
          )}

          {/* Staff Tab (Owner/Admin only) */}
          {canManage && (
            <TabsContent value="staff" className="mt-4">
              <ClinicStaffTab clinicId={clinic.id} />
            </TabsContent>
          )}

          {/* Patients Tab (Owner/Admin only) */}
          {canManage && (
            <TabsContent value="patients" className="mt-4">
              <ClinicPatientsTab clinicId={clinic.id} />
            </TabsContent>
          )}

          {/* Clinic Settings Tab (Owner only) */}
          {isClinicOwner && user && (
            <TabsContent value="settings" className="mt-4 space-y-6">
              <Tabs defaultValue="templates" className="w-full">
                <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                  <TabsTrigger value="templates" className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Templates
                  </TabsTrigger>
                  <TabsTrigger value="medicines" className="flex items-center gap-2">
                    <Pill className="h-4 w-4" />
                    Medicines
                  </TabsTrigger>
                  <TabsTrigger value="services" className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Services
                  </TabsTrigger>
                  <TabsTrigger value="procedure-types" className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Procedure Types
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="templates" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Prescription Templates</CardTitle>
                      <CardDescription>
                        Manage clinic-wide prescription templates available to all doctors
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <PrescriptionTemplates doctorId={user.id} />
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="medicines" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Clinic Medicines</CardTitle>
                      <CardDescription>
                        Manage medicines available to all doctors in the clinic
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <MedicationManagement doctorId={user.id} />
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="services" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Clinic Services</CardTitle>
                      <CardDescription>
                        Manage services offered by the clinic
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <DoctorServicesManager doctorId={user.id} />
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="procedure-types" className="mt-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Procedure Types</CardTitle>
                      <CardDescription>
                        Define the types of procedures offered by the clinic
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ProcedureTypesManager />
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </DoctorLayout>
  );
}
