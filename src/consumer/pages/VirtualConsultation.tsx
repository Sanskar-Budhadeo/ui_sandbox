import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { MobileCard, MobileEmptyState, MobileSectionHeader } from '@/components/ui/mobile-card';
import { Video, Calendar, MessageSquare, Clock, Building2, MapPin, CheckCircle, ArrowRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { UnifiedAppointmentForm } from '@/components/appointments';
import { PreScreeningChat } from '@/consumer/components/tele/PreScreeningChat';

interface Clinic {
  id: string;
  clinic_name: string;
  address: string | null;
}

interface VirtualAppointment {
  id: string;
  room_id: string;
  status: string;
  prescreening_completed: boolean;
  prescreening_summary: Record<string, unknown> | null;
  appointment: {
    appointment_date: string;
    appointment_type: string;
    status: string;
  } | null;
  doctor: {
    full_name: string;
  } | null;
}

export function VirtualConsultation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [selectedClinic, setSelectedClinic] = useState('');
  const [appointments, setAppointments] = useState<VirtualAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<{ full_name: string; phone: string | null; email: string | null } | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchClinics();
      fetchAppointments();
      fetchProfile();
    }
  }, [user?.id]);

  const fetchProfile = async () => {
    const { data } = await supabase.from('profiles').select('full_name, phone, email').eq('id', user!.id).maybeSingle();
    if (data) setUserProfile(data);
  };

  const fetchClinics = async () => {
    const { data } = await supabase
      .from('clinic_patient_relationships')
      .select('clinic_id, clinics(id, clinic_name, address)')
      .eq('patient_id', user!.id)
      .eq('relationship_status', 'active');
    setClinics((data?.map((r: any) => r.clinics).filter(Boolean) as Clinic[]) || []);
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const { data } = await (supabase.from('virtual_consultations') as any)
        .select(`*, appointment:appointment_id(appointment_date, appointment_type, status), doctor:doctor_id(full_name)`)
        .eq('patient_id', user!.id)
        .order('created_at', { ascending: false });
      setAppointments(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBookingSuccess = () => {
    toast.success('Virtual consultation booked!');
    fetchAppointments();
  };

  const upcomingAppointments = appointments.filter(a => a.status === 'waiting' || a.status === 'in_progress');
  const pastAppointments = appointments.filter(a => a.status === 'completed' || a.status === 'cancelled');

  return (
    <MobilePageTemplate loading={false}>
      <Tabs defaultValue="book" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="book" className="text-xs"><Video className="h-3.5 w-3.5 mr-1" />Book</TabsTrigger>
          <TabsTrigger value="appointments" className="text-xs"><Calendar className="h-3.5 w-3.5 mr-1" />My Visits</TabsTrigger>
          <TabsTrigger value="prescreening" className="text-xs"><MessageSquare className="h-3.5 w-3.5 mr-1" />Pre-Screen</TabsTrigger>
        </TabsList>

        {/* Book Tab */}
        <TabsContent value="book" className="space-y-4">
          <MobileCard>
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Select Clinic</h3>
            </div>
            <Select value={selectedClinic} onValueChange={setSelectedClinic}>
              <SelectTrigger><SelectValue placeholder="Choose a clinic" /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {clinics.map(c => <SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </MobileCard>

          {selectedClinic && (
            <MobileCard>
              <MobileSectionHeader title="Book Virtual Consultation" />
              <UnifiedAppointmentForm
                mode="consumer"
                preselectedClinic={selectedClinic}
                preselectedPatient={{
                  id: user?.id || '',
                  full_name: userProfile?.full_name || 'Patient',
                  phone: userProfile?.phone || null,
                  email: userProfile?.email || null,
                }}
                showRoomSelector={false}
                showProcedureSelector={false}
                showDurationSelector={false}
                showSummary={false}
                submitLabel="Book Virtual Consultation"
                onSuccess={handleBookingSuccess}
                onSubmit={async (data) => {
                  // Create appointment with virtual consultation mode
                  const { data: appt, error: apptErr } = await supabase.from('appointments').insert({
                    patient_id: user?.id,
                    doctor_id: data.doctor_id,
                    appointment_date: data.appointment_date,
                    appointment_type: data.appointment_type,
                    consultation_mode: 'virtual',
                    status: 'scheduled',
                    clinic_id: selectedClinic,
                    created_by: user?.id,
                  }).select('id').single();
                  if (apptErr) throw apptErr;

                  // Create virtual consultation record
                  const { error: vcErr } = await (supabase.from('virtual_consultations') as any).insert({
                    appointment_id: appt.id,
                    clinic_id: selectedClinic,
                    doctor_id: data.doctor_id,
                    patient_id: user?.id,
                  });
                  if (vcErr) throw vcErr;
                }}
              />
            </MobileCard>
          )}
        </TabsContent>

        {/* Appointments Tab */}
        <TabsContent value="appointments" className="space-y-4">
          {loading ? (
            <MobileCard><p className="text-center text-muted-foreground py-8">Loading...</p></MobileCard>
          ) : upcomingAppointments.length === 0 && pastAppointments.length === 0 ? (
            <MobileEmptyState icon={<Video />} title="No virtual consultations" description="Book a virtual consultation to get started" />
          ) : (
            <>
              {upcomingAppointments.length > 0 && (
                <>
                  <MobileSectionHeader title="Upcoming" />
                  {upcomingAppointments.map(a => (
                    <MobileCard key={a.id}>
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-sm">{a.doctor?.full_name || 'Doctor'}</h4>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            <Clock className="h-3 w-3 inline mr-1" />
                            {a.appointment?.appointment_date && format(parseISO(a.appointment.appointment_date), 'MMM d, h:mm a')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {a.prescreening_completed && (
                            <Badge variant="outline" className="text-scoring-excellent text-xs"><CheckCircle className="h-3 w-3 mr-1" />Screened</Badge>
                          )}
                          <Badge variant={a.status === 'in_progress' ? 'default' : 'secondary'} className="text-xs">
                            {a.status === 'waiting' ? 'Scheduled' : 'In Progress'}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        {a.status === 'in_progress' && (
                          <Button size="sm" onClick={() => navigate(`/virtual-consultation/${a.room_id}`)} className="gap-1">
                            <Video className="h-3.5 w-3.5" />Join
                          </Button>
                        )}
                        {!a.prescreening_completed && (
                          <Button size="sm" variant="outline" onClick={() => setActiveChat(a.id)} className="gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />Pre-Screen
                          </Button>
                        )}
                      </div>
                    </MobileCard>
                  ))}
                </>
              )}

              {pastAppointments.length > 0 && (
                <>
                  <MobileSectionHeader title="Past Consultations" />
                  {pastAppointments.map(a => (
                    <MobileCard key={a.id} className="opacity-70">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold text-sm">{a.doctor?.full_name || 'Doctor'}</h4>
                          <p className="text-xs text-muted-foreground">
                            {a.appointment?.appointment_date && format(parseISO(a.appointment.appointment_date), 'MMM d, yyyy')}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs">{a.status}</Badge>
                      </div>
                    </MobileCard>
                  ))}
                </>
              )}
            </>
          )}
        </TabsContent>

        {/* Pre-screening Tab */}
        <TabsContent value="prescreening" className="space-y-4">
          {activeChat ? (
            <PreScreeningChat
              virtualConsultationId={activeChat}
              patientName={userProfile?.full_name || 'Patient'}
              onComplete={() => {
                setActiveChat(null);
                fetchAppointments();
                toast.success('Pre-screening complete!');
              }}
            />
          ) : (
            <>
              {upcomingAppointments.filter(a => !a.prescreening_completed).length === 0 ? (
                <MobileEmptyState icon={<CheckCircle />} title="All caught up!" description="No pending pre-screenings" />
              ) : (
                upcomingAppointments.filter(a => !a.prescreening_completed).map(a => (
                  <MobileCard key={a.id}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-semibold text-sm">Pre-screening for {a.doctor?.full_name}</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {a.appointment?.appointment_date && format(parseISO(a.appointment.appointment_date), 'MMM d, h:mm a')}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => setActiveChat(a.id)} className="gap-1">
                        Start <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </MobileCard>
                ))
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </MobilePageTemplate>
  );
}
