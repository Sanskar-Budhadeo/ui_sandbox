import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, UserPlus, CalendarPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AddPatientDialog } from '@/shared/components/patients/AddPatientDialog';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';

/**
 * Quick Register uses the same Add Patient form as every other screen, so the patient
 * is really saved and shows up in search and booking straight away.
 */
export const QuickPatientRegistration = () => {
  const { staffProfile } = useStaffAuth() as any;
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [added, setAdded] = useState<{ id: string; name: string; phone?: string | null; code?: string | null } | null>(null);

  const onAdded = async (patientId: string) => {
    const { data } = await supabase.from('profiles').select('full_name, phone').eq('id', patientId).maybeSingle();
    const code: string | null = null;
    setAdded({ id: patientId, name: data?.full_name || 'Patient', phone: data?.phone, code });
    setOpen(false);
  };

  return (
    <div className="w-full py-4">
      <div className="max-w-md mx-auto">
        {added ? (
          <Card className="border-scoring-excellent">
            <CardHeader className="text-center">
              <CheckCircle className="h-16 w-16 text-scoring-excellent mx-auto mb-2" />
              <CardTitle>Patient registered</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-center">
              <p className="font-medium">{added.name}</p>
              {added.phone && <p className="text-sm text-muted-foreground">{added.phone}</p>}
              {added.code && <p className="text-sm">Patient ID: <strong>{added.code}</strong></p>}
              <div className="flex gap-2 justify-center pt-2">
                <Button onClick={() => navigate('/staff/calendar')}><CalendarPlus className="h-4 w-4 mr-1" />Book appointment</Button>
                <Button variant="outline" onClick={() => { setAdded(null); setOpen(true); }}>Register another</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="text-center"><CardTitle>Quick Register</CardTitle></CardHeader>
            <CardContent className="text-center">
              <Button onClick={() => setOpen(true)}><UserPlus className="h-4 w-4 mr-1" />Add new patient</Button>
            </CardContent>
          </Card>
        )}
        <AddPatientDialog
          doctorId={staffProfile?.doctor_id || ''}
          clinicId={staffProfile?.clinic_id || undefined}
          allowDoctorSelection
          onPatientAdded={onAdded}
          open={open}
          onOpenChange={setOpen}
        />
      </div>
    </div>
  );
};

export default QuickPatientRegistration;
