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
    <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-neutral-300 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-all duration-150">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
              <User className="h-5 w-5 text-neutral-700" />
            </div>
            <div>
              <h4 className="font-semibold text-neutral-950">{consultation.patient?.full_name || 'Unknown Patient'}</h4>
              <div className="flex items-center gap-2 text-xs text-neutral-500 mt-0.5 tabular-nums">
                <Calendar className="h-3 w-3" />
                {consultation.appointment?.appointment_date &&
                  format(parseISO(consultation.appointment.appointment_date), 'MMM d, h:mm a')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {consultation.prescreening_completed && (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                <CheckCircle className="h-3 w-3 mr-1" />Pre-screened
              </Badge>
            )}
            {getStatusBadge(consultation.status)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-neutral-100">
          {consultation.status === 'waiting' && (
            <Button
              size="sm"
              onClick={() => handleJoinCall(consultation)}
              className="gap-1.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 transition-all duration-150"
            >
              <Video className="h-4 w-4" />Join Call
            </Button>
          )}
          {consultation.status === 'in_progress' && (
            <Button
              size="sm"
              onClick={() => navigate(`/doctor/tele-consultations/${consultation.room_id}`)}
              className="gap-1.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 transition-all duration-150"
            >
              <Phone className="h-4 w-4" />Rejoin
            </Button>
          )}
          {consultation.prescreening_completed && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelectedConsultation(consultation)}
              className="gap-1.5 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150"
            >
              <MessageSquare className="h-4 w-4" />View Pre-screening
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const EmptyState = ({
    icon: Icon,
    title,
    description,
  }: {
    icon: typeof Video;
    title: string;
    description: string;
  }) => (
    <div className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 px-6 py-8">
      <div className="max-w-md mx-auto text-center space-y-3">
        <div className="h-11 w-11 rounded-xl bg-white border border-neutral-200 shadow-xs mx-auto flex items-center justify-center">
          <Icon className="h-5 w-5 text-neutral-700" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-neutral-950">{title}</h3>
          <p className="text-xs text-neutral-500 leading-relaxed">{description}</p>
        </div>
        <div className="pt-1">
          <Button
            size="sm"
            onClick={() => navigate('/doctor/schedule')}
            className="h-8 px-3.5 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs font-medium"
          >
            <Calendar className="h-3.5 w-3.5" />
            View schedule
          </Button>
        </div>
      </div>
    </div>
  );

  const prescreenedCount = consultations.filter(c => c.prescreening_completed).length;

  return (
    <div className="min-h-full bg-white px-4 py-5 sm:px-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Teleconsultations</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Manage your virtual patient queue, pre-screening reviews, and video consultations
          </p>
        </div>
        <div className="shrink-0">
          <Button
            size="sm"
            onClick={() => navigate('/doctor/schedule')}
            className="h-9 px-4 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <Calendar className="h-4 w-4" />
            View schedule
          </Button>
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <Video className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{todayConsultations.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Today's Virtual</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Clock className="h-4 w-4 text-amber-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{waitingConsultations.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Waiting</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <CheckCircle className="h-4 w-4 text-emerald-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{completedConsultations.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Completed</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-200/80 flex items-center justify-center shrink-0">
            <AlertCircle className="h-4 w-4 text-sky-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{prescreenedCount}</div>
            <div className="text-xs text-neutral-500 mt-1">Pre-screened</div>
          </div>
        </div>
      </div>

      {/* Tabs Control Bar & Content */}
      <Tabs defaultValue="queue" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList className="h-auto bg-[#FAF8F4] border border-neutral-200 p-1 rounded-xl flex-wrap justify-start">
            <TabsTrigger
              value="queue"
              className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-xs transition-all"
            >
              Virtual Queue ({waitingConsultations.length})
            </TabsTrigger>
            <TabsTrigger
              value="today"
              className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-xs transition-all"
            >
              Today ({todayConsultations.length})
            </TabsTrigger>
            <TabsTrigger
              value="all"
              className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white data-[state=active]:shadow-xs transition-all"
            >
              All Consultations
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="queue" className="space-y-3 mt-0">
          {waitingConsultations.length === 0 ? (
            <EmptyState
              icon={Video}
              title="No patients waiting"
              description="Patients who check in to their virtual consultation link will appear in your queue here."
            />
          ) : (
            waitingConsultations.map(c => <ConsultationCard key={c.id} consultation={c} />)
          )}
        </TabsContent>

        <TabsContent value="today" className="space-y-3 mt-0">
          {todayConsultations.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No virtual consultations today"
              description="You have no video appointments scheduled for today. Check your full schedule for upcoming visits."
            />
          ) : (
            todayConsultations.map(c => <ConsultationCard key={c.id} consultation={c} />)
          )}
        </TabsContent>

        <TabsContent value="all" className="space-y-3 mt-0">
          {loading ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
              Loading consultations...
            </div>
          ) : consultations.length === 0 ? (
            <EmptyState
              icon={Video}
              title="No virtual consultations yet"
              description="Completed and upcoming teleconsultations for your clinic will be listed here."
            />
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
