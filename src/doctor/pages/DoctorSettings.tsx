import { LanguageSettingsCard } from '@/shared/components/settings/LanguageSettingsCard';
import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { User, Bell, Shield, Globe, Palette, Database, Smartphone, Loader2, Mic, Monitor, MessageCircle, KeyRound } from "lucide-react";

import { useDoctorAuth } from "@/doctor/hooks/useDoctorAuth";
import { useDoctorPreferences } from "@/doctor/hooks/useDoctorPreferences";
import { supabase } from "@/integrations/supabase/client";
import { ClinicLogoUpload } from "@/doctor/components/settings/ClinicLogoUpload";
import { VoiceSettingsCard } from "@/doctor/components/voice/VoiceSettingsCard";
import { WhatsAppSettingsCard } from "@/doctor/components/settings/WhatsAppSettingsCard";
import { PasswordChangeForm } from "@/components/profile/PasswordChangeForm";
import { RetentionPoliciesDialog } from '@/doctor/components/settings/RetentionPoliciesDialog';
import { LoginHistoryDialog } from "@/doctor/components/settings/LoginHistoryDialog";
import { useBranchContext } from '@/contexts/BranchContext';
import { exportDoctorPatients } from '@/lib/patients/exportDoctorPatients';
import { exportToCsv } from '@/lib/exportUtils';

const AVAILABLE_LANGUAGES = [
  'English', 'Hindi', 'Marathi', 'Gujarati', 'Bengali', 'Tamil',
  'Telugu', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu', 'Spanish', 'French', 'German', 'Arabic'
];

// Form validation schemas
const profileSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().optional(),
  specialization: z.array(z.string()).default([]),
  clinic_name: z.string().optional(),
  clinic_address: z.string().optional(),
  years_of_experience: z.union([z.number(), z.string()]).optional().nullable(),
  languages_spoken: z.array(z.string()).default(['English']),
  credentials: z.array(z.string()).default([]),
  medical_license_number: z.string().min(1, "Medical license number is required"),
});

type ProfileFormData = z.infer<typeof profileSchema>;

const DoctorSettings = () => {
  const { user, doctorProfile, loading, refreshDoctorProfile } = useDoctorAuth();
  const { selectedBranchId } = useBranchContext();
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("profile");
  const [isSaving, setIsSaving] = useState(false);
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isLoginHistoryDialogOpen, setIsLoginHistoryDialogOpen] = useState(false);
  const exportPatients = async () => {
    if (!doctorProfile?.clinic_id || exporting) return;
    setExporting(true);
    try {
      const rows = await exportDoctorPatients(supabase, doctorProfile.clinic_id, selectedBranchId);
      if (!rows.length) { toast({ title: 'No patients to export' }); return; }
      exportToCsv(rows, `patients-${new Date().toISOString().slice(0, 10)}`);
      toast({ title: 'Patient export downloaded' });
    } catch {
      toast({ title: 'Export failed', description: 'Unable to load patient data. Please try again.', variant: 'destructive' });
    } finally { setExporting(false); }
  };
  
  const { preferences, loading: preferencesLoading, saving: preferencesSaving, error: preferencesError, reload: loadPreferencesFromStorage, save } = useDoctorPreferences(user?.id);
  const { isCompactView, autoSaveReports, displayOrientation } = preferences;
  const savePreferences = async (patch = {}) => {
    try {
      await save(patch);
      toast({ title: 'Preferences Updated' });
    } catch {
      toast({ title: 'Could not save preferences', description: 'Please try again.', variant: 'destructive' });
    }
  };
  const handleCompactViewToggle = (checked: boolean) => savePreferences({ isCompactView: checked });
  const handleAutoSaveToggle = (checked: boolean) => savePreferences({ autoSaveReports: checked });
  const handleOrientationChange = (orientation: 'vertical' | 'horizontal') => savePreferences({ displayOrientation: orientation });

  // Form setup
  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      email: "",
      phone: "",
      specialization: [],
      clinic_name: "",
      clinic_address: "",
      years_of_experience: 0,
      languages_spoken: ['English'],
      credentials: [],
      medical_license_number: "",
    },
  });

  // Clinic record the doctor belongs to — used to auto-populate clinic info
  const [clinicRecord, setClinicRecord] = useState<{
    clinic_name: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    clinic_logo_url: string | null;
  } | null>(null);

  // Load profile data when available
  useEffect(() => {
    if (user && doctorProfile) {
      // Fetch complete profile data
      const fetchProfileData = async () => {
        try {
          const [{ data: profileData }, clinicResult] = await Promise.all([
            supabase.from('profiles').select('*').eq('id', user.id).single(),
            doctorProfile.clinic_id
              ? supabase
                  .from('clinics')
                  .select('clinic_name, address, phone, email, clinic_logo_url')
                  .eq('id', doctorProfile.clinic_id)
                  .maybeSingle()
              : Promise.resolve({ data: null } as any),
          ]);

          const clinic = (clinicResult as any)?.data || null;
          setClinicRecord(clinic);

          if (profileData) {
            form.reset({
              full_name: profileData.full_name || "",
              email: profileData.email || "",
              phone: profileData.phone || "",
              specialization: doctorProfile.specialization || [],
              // Inherit clinic details from the clinic record when the doctor
              // profile has no override of its own.
              clinic_name: doctorProfile.clinic_name || clinic?.clinic_name || "",
              clinic_address: doctorProfile.clinic_address || clinic?.address || "",
              years_of_experience: doctorProfile.years_of_experience ?? 0,
              languages_spoken: ((doctorProfile as any).registration_details as any)?.languages_spoken || ['English'],
              credentials: doctorProfile.credentials || [],
              medical_license_number: doctorProfile.medical_license_number || "",
            });
            // Load clinic logo (fall back to the clinic's own logo)
            setClinicLogoUrl(doctorProfile.clinic_logo_url || clinic?.clinic_logo_url || null);
          }
        } catch (error) {
          console.error('Error fetching profile data:', error);
        }
      };

      fetchProfileData();
    }
  }, [user, doctorProfile, form]);


  const onSubmitProfile = async (data: ProfileFormData) => {
    if (!user) return;
    
    setIsSaving(true);
    try {
      // Update profiles table
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (profileError) throw profileError;

      const existingReg = ((doctorProfile as any)?.registration_details as any) || {};
      const numericExp = typeof data.years_of_experience === 'number'
        ? data.years_of_experience
        : (parseInt(String(data.years_of_experience), 10) || 0);

      // Update doctor_profiles table
      const { error: doctorError } = await supabase
        .from('doctor_profiles')
        .update({
          specialization: data.specialization,
          clinic_name: data.clinic_name,
          clinic_address: data.clinic_address,
          clinic_logo_url: clinicLogoUrl,
          years_of_experience: numericExp,
          credentials: data.credentials,
          medical_license_number: data.medical_license_number,
          registration_details: { ...existingReg, languages_spoken: data.languages_spoken },
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);

      if (doctorError) throw doctorError;

      // Refresh doctor profile to get the updated logo URL
      const { data: updatedDoctorProfile } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (updatedDoctorProfile) {
        setClinicLogoUrl(updatedDoctorProfile.clinic_logo_url || null);
        form.reset({
          full_name: data.full_name,
          email: data.email,
          phone: data.phone || '',
          specialization: updatedDoctorProfile.specialization || [],
          clinic_name: updatedDoctorProfile.clinic_name || clinicRecord?.clinic_name || '',
          clinic_address: updatedDoctorProfile.clinic_address || clinicRecord?.address || '',

          years_of_experience: updatedDoctorProfile.years_of_experience || 0,
          credentials: updatedDoctorProfile.credentials || [],
          medical_license_number: updatedDoctorProfile.medical_license_number || '',
        });
      }

      queryClient.invalidateQueries({ queryKey: ['user-profile', user.id] });
      queryClient.invalidateQueries({ queryKey: ['doctor-profile'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-bootstrap'] });
      refreshDoctorProfile?.();
      window.dispatchEvent(new CustomEvent('doctorProfileUpdated'));

      toast({
        title: "Profile Updated",
        description: "Your profile and clinic logo have been successfully updated.",
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Update Failed",
        description: "There was an error updating your profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-auto p-6 space-y-6">
      <div className="max-w-md"><LanguageSettingsCard /></div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="preferences" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Preferences
          </TabsTrigger>
          <TabsTrigger value="voice" className="flex items-center gap-2">
            <Mic className="h-4 w-4" />
            Voice
          </TabsTrigger>
          <TabsTrigger value="whatsapp" className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </TabsTrigger>
          <TabsTrigger value="data" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            Data
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitProfile)} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Personal Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="full_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter your full name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input {...field} type="email" placeholder="Enter your email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Enter your phone number" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Professional Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="medical_license_number"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Medical License Number</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter your medical license number" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="specialization"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Specialization</FormLabel>
                          <FormControl>
                            <Input 
                              value={field.value?.join(', ') || ''} 
                              onChange={(e) => field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                              placeholder="e.g., Dermatology, General Practice" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="years_of_experience"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years of Experience</FormLabel>
                          <FormControl>
                            <Input 
                              type="number"
                              min="0"
                              max="100"
                              value={field.value !== undefined && field.value !== null ? field.value : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                field.onChange(val === '' ? '' : Math.max(0, parseInt(val, 10) || 0));
                              }}
                              placeholder="Enter years of experience" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="credentials"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Credentials</FormLabel>
                        <FormControl>
                          <Input 
                            value={field.value?.join(', ') || ''} 
                            onChange={(e) => field.onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                            placeholder="e.g., MD, PhD, FRCP" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="languages_spoken"
                    render={({ field }) => {
                      const currentLangs: string[] = field.value || [];
                      const toggleLang = (lang: string) => {
                        if (currentLangs.includes(lang)) {
                          field.onChange(currentLangs.filter(l => l !== lang));
                        } else {
                          field.onChange([...currentLangs, lang]);
                        }
                      };
                      return (
                        <FormItem>
                          <FormLabel>Languages Spoken</FormLabel>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {AVAILABLE_LANGUAGES.map((lang) => {
                              const isSelected = currentLangs.includes(lang);
                              return (
                                <button
                                  type="button"
                                  key={lang}
                                  onClick={() => toggleLang(lang)}
                                  className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                                    isSelected
                                      ? 'bg-primary text-primary-foreground border-primary font-medium shadow-sm'
                                      : 'bg-muted/40 text-muted-foreground border-border/60 hover:bg-muted'
                                  }`}
                                >
                                  {isSelected ? '✓ ' : '+ '}{lang}
                                </button>
                              );
                            })}
                          </div>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Globe className="h-5 w-5" />
                    Clinic Information
                    {clinicRecord ? (
                      <Badge variant="secondary" className="text-xs">
                        Inherited from {clinicRecord.clinic_name || 'clinic'}
                      </Badge>
                    ) : null}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {clinicRecord ? (
                    <p className="text-xs text-muted-foreground">
                      These details are pre-filled from your clinic record
                      {clinicRecord.phone ? ` (${clinicRecord.phone})` : ''}. Edit them only if your
                      prescriptions should carry a different name or address.
                    </p>
                  ) : null}
                  <FormField
                    control={form.control}
                    name="clinic_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Clinic Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder={clinicRecord?.clinic_name || 'Enter your clinic name'} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="clinic_address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Clinic Address</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder={clinicRecord?.address || 'Enter your clinic address'} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  
                  <Separator />
                  
                  <ClinicLogoUpload
                    logoUrl={clinicLogoUrl}
                    onLogoUrlChange={setClinicLogoUrl}
                  />
                </CardContent>
              </Card>

              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => form.reset()}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </TabsContent>


        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Push Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive push notifications on your device</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Patient Updates</Label>
                  <p className="text-sm text-muted-foreground">Get notified about patient status changes</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Appointment Reminders</Label>
                  <p className="text-sm text-muted-foreground">Receive reminders about upcoming appointments</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
          <div className="flex justify-end gap-3">
            <Button variant="outline">Cancel</Button>
            <Button>Save Changes</Button>
          </div>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security & Privacy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Two-Factor Authentication</Label>
                  <p className="text-sm text-muted-foreground">Add an extra layer of security to your account</p>
                </div>
                <Badge variant="outline" className="text-orange-600">Not Enabled</Badge>
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Change Password</Label>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPasswordDialogOpen(true)}
                    className="flex items-center gap-2"
                  >
                    <KeyRound className="h-4 w-4 text-muted-foreground" />
                    Change Password
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Login History</Label>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsLoginHistoryDialogOpen(true)}
                    className="flex items-center gap-2"
                  >
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    View Login History
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Change Password Dialog */}
          <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-primary" />
                  Change Password
                </DialogTitle>
                <DialogDescription>
                  Update your account password. You'll need to enter your current password to set a new one.
                </DialogDescription>
              </DialogHeader>
              <div className="pt-2">
                <PasswordChangeForm onSuccess={() => setIsPasswordDialogOpen(false)} />
              </div>
            </DialogContent>
          </Dialog>

          {/* Login History Dialog */}
          <LoginHistoryDialog
            open={isLoginHistoryDialogOpen}
            onOpenChange={setIsLoginHistoryDialogOpen}
            userId={user?.id}
          />
        </TabsContent>

        <TabsContent value="preferences" className="space-y-6">
          {preferencesError && <p role="alert" className="text-destructive">Preferences could not be loaded. Please retry.</p>}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Application Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Compact View</Label>
                  <p className="text-sm text-muted-foreground">Show more information in less space</p>
                </div>
                <Switch 
                  disabled={preferencesLoading || preferencesSaving || !!preferencesError}
                  checked={isCompactView}
                  onCheckedChange={handleCompactViewToggle}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Auto-save Reports</Label>
                  <p className="text-sm text-muted-foreground">Automatically save report drafts</p>
                </div>
                <Switch 
                  disabled={preferencesLoading || preferencesSaving || !!preferencesError}
                  checked={autoSaveReports}
                  onCheckedChange={handleAutoSaveToggle}
                />
              </div>
              
              <Separator />
              
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <Label>Display Layout</Label>
                  <p className="text-sm text-muted-foreground">Choose between tablet view (bottom navigation) or desktop view (sidebar navigation)</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    disabled={preferencesLoading || preferencesSaving || !!preferencesError}
                    variant={displayOrientation === 'vertical' ? 'default' : 'outline'}
                    className="h-24 flex-col gap-2"
                    onClick={() => handleOrientationChange('vertical')}
                  >
                    <Smartphone className="h-6 w-6" />
                    <span className="text-sm font-medium">Tablet View</span>
                    <span className="text-xs text-muted-foreground">Bottom navigation</span>
                  </Button>
                  <Button 
                    disabled={preferencesLoading || preferencesSaving || !!preferencesError}
                    variant={displayOrientation === 'horizontal' ? 'default' : 'outline'}
                    className="h-24 flex-col gap-2"
                    onClick={() => handleOrientationChange('horizontal')}
                  >
                    <Monitor className="h-6 w-6" />
                    <span className="text-sm font-medium">Desktop View</span>
                    <span className="text-xs text-muted-foreground">Sidebar navigation</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          <div className="flex justify-end gap-3">
            <Button variant="outline" type="button" onClick={() => loadPreferencesFromStorage()}>
              Cancel
            </Button>
            <Button type="button" disabled={preferencesLoading || preferencesSaving || !!preferencesError} onClick={() => savePreferences()}>
              Save Changes
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="voice" className="space-y-6">
          <VoiceSettingsCard />
        </TabsContent>

        <TabsContent value="whatsapp" className="space-y-6">
          <WhatsAppSettingsCard />
        </TabsContent>

        <TabsContent value="data" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Data Management
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Export Data</Label>
                <p className="text-sm text-muted-foreground">Patient register · selected branch</p>
                <Button variant="outline" size="sm" onClick={exportPatients} disabled={exporting || !doctorProfile?.clinic_id}>
                  {exporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Export Patient Data
                </Button>
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Data Retention</Label>
                <p className="text-sm text-muted-foreground">Manage how long your data is stored</p>
                <RetentionPoliciesDialog />
              </div>
            </CardContent>
          </Card>
          <div className="flex justify-end gap-3">
            <Button variant="outline">Cancel</Button>
            <Button>Save Changes</Button>
          </div>
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
};

export default DoctorSettings;
