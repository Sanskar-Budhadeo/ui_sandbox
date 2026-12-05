import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Upload, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function UnifiedRegister() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('consumer');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Consumer form state
  const [consumerData, setConsumerData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
  });

  // Doctor form state
  const [doctorData, setDoctorData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    clinicName: '',
    licenseNumber: '',
    phone: '',
  });
  
  const [verificationDocs, setVerificationDocs] = useState<File[]>([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  const handleConsumerSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');

    if (consumerData.password !== consumerData.confirmPassword) {
      setError('Passwords do not match');
      setIsLoading(false);
      return;
    }

    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error: authError } = await supabase.auth.signUp({
        email: consumerData.email,
        password: consumerData.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: consumerData.fullName,
            user_type: 'individual_user',
          },
        },
      });

      if (authError) throw authError;

      if (data.user) {
        // Ensure consumer role
        const { error: roleError } = await supabase
          .from('user_roles')
          .insert({
            user_id: data.user.id,
            role: 'individual_user',
          });

        if (roleError && roleError.code !== '23505') {
          console.error('Failed to set consumer role:', roleError);
        }

        setSuccess('Account created successfully! Please check your email to verify your account.');
        toast({
          title: 'Success',
          description: 'Account created! Check your email to verify.',
        });
        
        setTimeout(() => navigate('/login'), 2000);
      }
    } catch (error: any) {
      setError(error.message);
      toast({
        variant: 'destructive',
        title: 'Signup Failed',
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDoctorSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');

    if (doctorData.password !== doctorData.confirmPassword) {
      setError('Passwords do not match');
      setIsLoading(false);
      return;
    }

    if (verificationDocs.length === 0) {
      setError('Please upload at least one verification document (medical license, credentials, etc.)');
      setIsLoading(false);
      return;
    }

    try {
      setUploadingDocs(true);

      // Step 1: Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: doctorData.email,
        password: doctorData.password,
        options: {
          data: {
            full_name: doctorData.fullName,
            user_type: 'doctor',
          },
        },
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error('Failed to create user account');

      // Step 2: Upload verification documents
      const documentUrls: { name: string; url: string }[] = [];
      
      for (const file of verificationDocs) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${authData.user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('doctor-verification')
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('doctor-verification')
          .getPublicUrl(fileName);

        documentUrls.push({
          name: file.name,
          url: publicUrl,
        });
      }

      setUploadingDocs(false);

      // Step 3: Create doctor profile with verification status
      const { error: profileError } = await supabase
        .from('doctor_profiles')
        .insert({
          user_id: authData.user.id,
          medical_license_number: doctorData.licenseNumber,
          clinic_name: doctorData.clinicName,
          phone: doctorData.phone,
          verification_status: 'pending',
          verification_documents: documentUrls,
          verification_submitted_at: new Date().toISOString(),
        });

      if (profileError) throw profileError;

      // Step 4: Ensure doctor role
      const { error: roleError } = await supabase
        .from('user_roles')
        .insert({
          user_id: authData.user.id,
          role: 'doctor',
        });

      if (roleError && roleError.code !== '23505') {
        console.error('Failed to set doctor role:', roleError);
      }

      setSuccess('Registration submitted! Your documents will be reviewed by our admin team. You will receive an email once your account is verified.');
      toast({
        title: 'Registration Submitted',
        description: 'Your account will be reviewed and verified by our team.',
      });

      setTimeout(() => navigate('/login'), 3000);
    } catch (error: any) {
      setError(error.message);
      toast({
        variant: 'destructive',
        title: 'Signup Failed',
        description: error.message,
      });
    } finally {
      setIsLoading(false);
      setUploadingDocs(false);
    }
  };

  const handleGoogleSignup = async () => {
    try {
      const { signInWithGoogleUniversal } = await import('@/lib/auth/nativeGoogleSignIn');
      const result = await signInWithGoogleUniversal();
      if (result?.error) throw result.error;
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Google Signup Failed',
        description: error.message,
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setVerificationDocs(Array.from(e.target.files));
    }
  };

  const removeFile = (index: number) => {
    setVerificationDocs(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/20 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-3xl font-bold tracking-tight">
            Create Your Account
          </CardTitle>
          <CardDescription className="text-base">
            Choose your account type to get started
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="consumer">Consumer</TabsTrigger>
              <TabsTrigger value="doctor">Doctor</TabsTrigger>
            </TabsList>

            {/* Consumer Signup */}
            <TabsContent value="consumer" className="space-y-4 mt-4">
              <form onSubmit={handleConsumerSignup} className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                {success && (
                  <Alert>
                    <AlertDescription>{success}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="consumer-name">Full Name</Label>
                  <Input
                    id="consumer-name"
                    placeholder="John Doe"
                    value={consumerData.fullName}
                    onChange={(e) => setConsumerData({ ...consumerData, fullName: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="consumer-email">Email</Label>
                  <Input
                    id="consumer-email"
                    type="email"
                    placeholder="you@example.com"
                    value={consumerData.email}
                    onChange={(e) => setConsumerData({ ...consumerData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="consumer-password">Password</Label>
                  <Input
                    id="consumer-password"
                    type="password"
                    placeholder="••••••••"
                    value={consumerData.password}
                    onChange={(e) => setConsumerData({ ...consumerData, password: e.target.value })}
                    required
                    minLength={6}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="consumer-confirm">Confirm Password</Label>
                  <Input
                    id="consumer-confirm"
                    type="password"
                    placeholder="••••••••"
                    value={consumerData.confirmPassword}
                    onChange={(e) => setConsumerData({ ...consumerData, confirmPassword: e.target.value })}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    'Create Account'
                  )}
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleGoogleSignup}
                >
                  <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </Button>
              </form>
            </TabsContent>

            {/* Doctor Signup */}
            <TabsContent value="doctor" className="space-y-4 mt-4">
              <form onSubmit={handleDoctorSignup} className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                {success && (
                  <Alert>
                    <AlertDescription>{success}</AlertDescription>
                  </Alert>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="doctor-name">Full Name</Label>
                    <Input
                      id="doctor-name"
                      placeholder="Dr. John Smith"
                      value={doctorData.fullName}
                      onChange={(e) => setDoctorData({ ...doctorData, fullName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="doctor-phone">Phone</Label>
                    <Input
                      id="doctor-phone"
                      placeholder="+1234567890"
                      value={doctorData.phone}
                      onChange={(e) => setDoctorData({ ...doctorData, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="doctor-email">Email</Label>
                  <Input
                    id="doctor-email"
                    type="email"
                    placeholder="doctor@clinic.com"
                    value={doctorData.email}
                    onChange={(e) => setDoctorData({ ...doctorData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="doctor-clinic">Clinic Name</Label>
                    <Input
                      id="doctor-clinic"
                      placeholder="ABC Medical Center"
                      value={doctorData.clinicName}
                      onChange={(e) => setDoctorData({ ...doctorData, clinicName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="doctor-license">License Number</Label>
                    <Input
                      id="doctor-license"
                      placeholder="MD123456"
                      value={doctorData.licenseNumber}
                      onChange={(e) => setDoctorData({ ...doctorData, licenseNumber: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="doctor-password">Password</Label>
                  <Input
                    id="doctor-password"
                    type="password"
                    placeholder="••••••••"
                    value={doctorData.password}
                    onChange={(e) => setDoctorData({ ...doctorData, password: e.target.value })}
                    required
                    minLength={6}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="doctor-confirm">Confirm Password</Label>
                  <Input
                    id="doctor-confirm"
                    type="password"
                    placeholder="••••••••"
                    value={doctorData.confirmPassword}
                    onChange={(e) => setDoctorData({ ...doctorData, confirmPassword: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="verification-docs">
                    Verification Documents *
                    <span className="text-xs text-muted-foreground ml-2">
                      (Upload medical license, credentials, etc.)
                    </span>
                  </Label>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary transition-colors">
                    <Input
                      id="verification-docs"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <label
                      htmlFor="verification-docs"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">
                        Click to upload documents
                      </span>
                    </label>
                  </div>

                  {verificationDocs.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {verificationDocs.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-2 bg-muted rounded"
                        >
                          <span className="text-sm truncate">{file.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={isLoading || uploadingDocs}>
                  {isLoading || uploadingDocs ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {uploadingDocs ? 'Uploading Documents...' : 'Creating Account...'}
                    </>
                  ) : (
                    'Submit for Verification'
                  )}
                </Button>

                <Alert>
                  <AlertDescription className="text-xs">
                    Your documents will be reviewed by our admin team. You'll receive an email once verified.
                  </AlertDescription>
                </Alert>
              </form>
            </TabsContent>
          </Tabs>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <p>
              Already have an account?{' '}
              <button
                onClick={() => navigate('/login')}
                className="text-primary hover:underline font-medium"
              >
                Sign in
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
