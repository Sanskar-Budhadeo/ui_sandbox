/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { MapPin, CheckCircle, Loader2, Building2 } from 'lucide-react';
import { UnifiedAppointmentForm } from '@/components/appointments';
import { submitPublicBooking } from '@/lib/booking/submitPublicBooking';

interface ClinicInfo {
  id: string;
  clinic_name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
}

export default function PublicBookingPage() {
  const [searchParams] = useSearchParams();
  const clinicId = searchParams.get('clinic');

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [bookedData, setBookedData] = useState<{ date: Date; time: string } | null>(null);

  useEffect(() => {
    if (clinicId) {
      fetchClinicData();
    }
  }, [clinicId]);

  const fetchClinicData = async () => {
    try {
      const { data: clinicData } = await supabase
        .from('clinics')
        .select('*')
        .eq('id', clinicId)
        .eq('is_active', true)
        .single();

      if (!clinicData) {
        toast.error('Clinic not found');
        return;
      }
      setClinic(clinicData);
    } catch (error) {
      console.error('Error fetching clinic data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!clinicId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Clinic Not Found</h2>
            <p className="text-muted-foreground">
              Please use a valid booking link provided by your clinic.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (success && bookedData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-scoring-excellent/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-8 w-8 text-scoring-excellent" />
            </div>
            <h2 className="text-2xl font-semibold mb-2">Booking Confirmed!</h2>
            <p className="text-muted-foreground mb-4">
              Your appointment has been scheduled for
            </p>
            <div className="bg-muted rounded-lg p-4 mb-4">
              <p className="font-semibold">
                {format(bookedData.date, 'EEEE, MMMM d, yyyy')}
              </p>
              <p className="text-primary font-medium">{bookedData.time}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              You will receive a confirmation SMS/WhatsApp shortly.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-background to-muted/30 py-6 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Clinic Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">{clinic?.clinic_name}</h1>
          <p className="text-muted-foreground">Book your appointment online</p>
          {clinic?.address && (
            <div className="flex items-center justify-center gap-2 mt-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" />
              <span>{clinic.address}</span>
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Book Appointment</CardTitle>
            <CardDescription>Fill in your details to schedule a visit</CardDescription>
          </CardHeader>
          <CardContent>
            <UnifiedAppointmentForm
              mode="public"
              preselectedClinic={clinicId || undefined}
              showRoomSelector={false}
              showProcedureSelector={false}
              showDurationSelector={false}
              submitLabel="Book Appointment"
              onSubmit={async (data) => {
                await submitPublicBooking(supabase, { ...data, clinic_id: clinicId });
                setBookedData({ 
                  date: new Date(data.appointment_date), 
                  time: format(new Date(data.appointment_date), 'HH:mm') 
                });
                setSuccess(true);
              }}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
