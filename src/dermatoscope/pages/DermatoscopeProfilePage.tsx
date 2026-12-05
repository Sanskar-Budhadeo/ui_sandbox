import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LogOut, User, Building2, Mail } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';

export const DermatoscopeProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { doctorProfile, user } = useDoctorAuth();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/dermatoscope-login');
  };

  return (
    <DermatoscopeLayout title="Profile">
      <div className="p-3 space-y-3 max-w-lg mx-auto w-full">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="w-6 h-6 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold">{doctorProfile?.clinic_name || 'Doctor'}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Building2 className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Clinic</span>
              <span className="ml-auto font-medium">{doctorProfile?.clinic_name || '-'}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-4 h-4 text-muted-foreground" />
              <span className="text-muted-foreground">Email</span>
              <span className="ml-auto font-medium truncate">{user?.email}</span>
            </div>
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" onClick={handleLogout}>
          <LogOut className="w-4 h-4 mr-2" /> Sign out
        </Button>
      </div>
    </DermatoscopeLayout>
  );
};

export default DermatoscopeProfilePage;
