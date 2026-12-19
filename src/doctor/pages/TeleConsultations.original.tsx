import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Video, Phone, Clock, User, CheckCircle, AlertCircle, Calendar, MessageSquare } from 'lucide-react';
import { format, isToday, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { PrescreeningReview } from '@/doctor/components/tele/PrescreeningReview';

interface VirtualConsultation {
  id: string;
  appointment_id: string;
  room_id: string;
  status: string;
  prescreening_summary: Record<string, unknown> | null;
  prescreening_completed: boolean;
  doctor_joined_at: string | null;
  patient_joined_at: string | null;
  ended_at: string | null;
  consultation_notes: string | null;
  patient_id: string;
  appointment: {
    appointment_date: string;
    appointment_type: string;
    status: string;
    notes: string | null;
  } | null;
  patient: {
    full_name: string;
    phone: string | null;
    avatar_url: string | null;
  } | null;
}

export default function TeleConsultations() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const navigate = useNavigate();
  const [consultations, setConsultations] = useState<VirtualConsultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConsultation, setSelectedConsultation] = useState<VirtualConsultation | null>(null);

  useEffect(() => {
    if (user?.id && clinicId) fetchConsultations();
  }, [user?.id, clinicId]);

  const fetchConsultations = async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase
        .from('virtual_consultations') as any)
        .select(`
          *,
          appointment:appointment_id(appointment_date, appointment_type, status, notes),
          patient:patient_id(full_name, phone, avatar_url)
        `)
        .eq('doctor_id', user!.id)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setConsultations(data || []);
    } catch (err) {
      console.error('Error fetching consultations:', err);
    } finally {
      setLoading(false);
    }
  };

  const todayConsultations = consultations.filter(c => 
    c.appointment?.appointment_date && isToday(parseISO(c.appointment.appointment_date))
  );
  const waitingConsultations = consultations.filter(c => c.status === 'waiting');
  const completedConsultations = consultations.filter(c => c.status === 'completed');

  const handleJoinCall = async (consultation: VirtualConsultation) => {
    try {
      await (supabase.from('virtual_consultations') as any)
        .update({ status: 'in_progress', doctor_joined_at: new Date().toISOString() })
        .eq('id', consultation.id);
      navigate(`/doctor/tele-consultations/${consultation.room_id}`);
    } catch (err) {
      toast.error('Failed to join call');
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      waiting: { variant: 'secondary', label: 'Waiting' },
      in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'outline', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };
    const v = variants[status] || { variant: 'outline' as const, label: status };
    return <Badge variant={v.variant}>{v.label}</Badge>;
  };

  const ConsultationCard = ({ consultation }: { consultation: VirtualConsultation }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold text-foreground">{consultation.patient?.full_name || 'Unknown Patient'}</h4>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                <Calendar className="h-3 w-3" />
                {consultation.appointment?.appointment_date && 
                  format(parseISO(consultation.appointment.appointment_date), 'MMM d, h:mm a')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {consultation.prescreening_completed && (
              <Badge variant="outline" className="text-scoring-excellent border-scoring-excellent/30 bg-scoring-excellent/10 text-xs">
                <CheckCircle className="h-3 w-3 mr-1" />Pre-screened
              </Badge>
            )}
            {getStatusBadge(consultation.status)}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-4">
          {consultation.status === 'waiting' && (
            <Button size="sm" onClick={() => handleJoinCall(consultation)} className="gap-1.5">
              <Video className="h-4 w-4" />Join Call
            </Button>
          )}
          {consultation.status === 'in_progress' && (
            <Button size="sm" onClick={() => navigate(`/doctor/tele-consultations/${consultation.room_id}`)} className="gap-1.5">
              <Phone className="h-4 w-4" />Rejoin
            </Button>
          )}
          {consultation.prescreening_completed && (
            <Button size="sm" variant="outline" onClick={() => setSelectedConsultation(consultation)} className="gap-1.5">
              <MessageSquare className="h-4 w-4" />View Pre-screening
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><Video className="h-5 w-5 text-primary" /></div>
            <div><div className="text-2xl font-bold">{todayConsultations.length}</div><div className="text-xs text-muted-foreground">Today's Virtual</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-scoring-average/10"><Clock className="h-5 w-5 text-scoring-average" /></div>
            <div><div className="text-2xl font-bold">{waitingConsultations.length}</div><div className="text-xs text-muted-foreground">Waiting</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-scoring-excellent/10"><CheckCircle className="h-5 w-5 text-scoring-excellent" /></div>
            <div><div className="text-2xl font-bold">{completedConsultations.length}</div><div className="text-xs text-muted-foreground">Completed</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-category-medicine/10"><AlertCircle className="h-5 w-5 text-category-medicine" /></div>
            <div><div className="text-2xl font-bold">{consultations.filter(c => c.prescreening_completed).length}</div><div className="text-xs text-muted-foreground">Pre-screened</div></div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Virtual Queue ({waitingConsultations.length})</TabsTrigger>
          <TabsTrigger value="today">Today ({todayConsultations.length})</TabsTrigger>
          <TabsTrigger value="all">All Consultations</TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="space-y-3 mt-4">
          {waitingConsultations.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">
              <Video className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No patients waiting</p>
            </CardContent></Card>
          ) : (
            waitingConsultations.map(c => <ConsultationCard key={c.id} consultation={c} />)
          )}
        </TabsContent>

        <TabsContent value="today" className="space-y-3 mt-4">
          {todayConsultations.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No virtual consultations today</p>
            </CardContent></Card>
          ) : (
            todayConsultations.map(c => <ConsultationCard key={c.id} consultation={c} />)
          )}
        </TabsContent>

        <TabsContent value="all" className="space-y-3 mt-4">
          {loading ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">Loading...</CardContent></Card>
          ) : consultations.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">
              <Video className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No virtual consultations yet</p>
            </CardContent></Card>
          ) : (
            consultations.map(c => <ConsultationCard key={c.id} consultation={c} />)
          )}
        </TabsContent>
      </Tabs>

      {/* Pre-screening Review Sheet */}
      {selectedConsultation && (
        <PrescreeningReview
          open={!!selectedConsultation}
          onClose={() => setSelectedConsultation(null)}
          summary={selectedConsultation.prescreening_summary as Record<string, unknown>}
          patientName={selectedConsultation.patient?.full_name || 'Patient'}
        />
      )}
    </div>
  );
}
