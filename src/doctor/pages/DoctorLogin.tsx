
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';

export default function DoctorLogin() {
  const navigate = useNavigate();
  const { user, isDoctor, loading } = useDoctorAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Only redirect if user is authenticated AND is a doctor
  useEffect(() => {
    if (loading) return;
    if (user && isDoctor) {
      navigate('/doctor', { replace: true });
    }
  }, [user, isDoctor, loading, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setIsLoading(false);
      return;
    }

    // Check doctor verification status
    if (data.user) {
      const { data: doctorProfile, error: profileError } = await supabase
        .from('doctor_profiles')
        .select('verification_status, rejection_reason')
        .eq('user_id', data.user.id)
        .single();

      if (profileError) {
        setError('Error fetching doctor profile');
        await supabase.auth.signOut();
        setIsLoading(false);
        return;
      }

      if (doctorProfile.verification_status === 'pending') {
        setError('Your account is pending admin verification. You will receive an email once approved.');
        await supabase.auth.signOut();
        setIsLoading(false);
        return;
      }

      if (doctorProfile.verification_status === 'rejected') {
        setError(`Your account was rejected: ${doctorProfile.rejection_reason || 'No reason provided'}. Please contact support.`);
        await supabase.auth.signOut();
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-2xl border-border">
        <CardHeader className="space-y-6 pb-6">
          <div className="flex items-center justify-between">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate('/')}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Home
            </Button>
          </div>
          
          <div className="flex items-center justify-center">
            <div className="p-4 bg-primary/10 rounded-2xl border border-primary/20">
              <MediKnoLogo size="md" animated={false} />
            </div>
          </div>
          
          <div className="text-center space-y-2">
            <CardTitle className="text-display-md font-bold text-foreground">Doctor Portal</CardTitle>
            <CardDescription className="text-body-md text-muted-foreground">
              Sign in to access your medical dashboard
            </CardDescription>
          </div>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <Alert variant="destructive" className="border-destructive/20 bg-destructive/10">
                <AlertDescription className="text-destructive">{error}</AlertDescription>
              </Alert>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email" className="text-body-md font-medium text-foreground">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="doctor@clinic.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12 border-input bg-background text-foreground placeholder:text-muted-foreground focus:ring-primary focus:border-primary"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="password" className="text-body-md font-medium text-foreground">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12 border-input bg-background text-foreground focus:ring-primary focus:border-primary"
              />
            </div>
            
            <Button 
              type="submit" 
              className="w-full h-12 bg-primary text-white hover:bg-primary/90 font-medium text-body-md mt-6" 
              disabled={isLoading}
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          
          <div className="mt-6 text-center">
            <p className="text-body-sm text-muted-foreground">
              Don't have an account?{' '}
              <Link to="/doctor/register" className="text-primary hover:text-primary/80 font-medium">
                Register here
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
