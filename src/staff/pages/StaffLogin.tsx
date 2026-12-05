/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { STAFF_LANDING_ROUTE } from '../lib/staffLanding';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { UserCog, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

export const StaffLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useStaffAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const from = (location.state as any)?.from?.pathname || STAFF_LANDING_ROUTE;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { user } = await login(email, password);
      
      // Check if user is staff
      const userType = user?.user_metadata?.user_type;
      if (userType !== 'branch_staff') {
        setError('Invalid credentials. This login is for staff members only.');
        setLoading(false);
        return;
      }

      toast.success('Logged in successfully');
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Invalid email or password');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background p-4 md:p-6">
      <Card className="w-full max-w-md mx-auto overflow-hidden rounded-2xl shadow-xl border-border/50">
        {/* Noir hero strip */}
        <div className="relative bg-[#0a0a0a] px-6 py-6 text-center overflow-hidden">
          <div className="absolute -top-12 left-1/4 w-40 h-40 bg-emerald-500/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-14 right-1/4 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="relative z-10 flex flex-col items-center">
            <div className="h-12 w-12 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm flex items-center justify-center">
              <UserCog className="h-6 w-6 text-emerald-400" />
            </div>
            <h1 className="mt-3 text-heading-lg font-bold text-white">
              Staff <span className="text-emerald-400">Login</span>
            </h1>
            <p className="text-body-xs text-white/60 mt-1">Sign in to access your staff dashboard</p>
          </div>
        </div>
        <CardContent className="pt-6">

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <p>Staff member access only</p>
            <p className="mt-1">
              Contact your clinic administrator for assistance
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
