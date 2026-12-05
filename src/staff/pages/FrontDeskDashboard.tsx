import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { UserPlus, CalendarDays, CalendarPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { useOptionalBranchContext } from '@/contexts/BranchContext';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import { TodayPatientQueue } from '@/components/shared/TodayPatientQueue';
import { StaffCompactStatBar } from '../components/dashboard/StaffCompactStatBar';
import { StaffLabOrdersWidget } from '../components/dashboard/StaffLabOrdersWidget';
import { BranchPatientList } from '../components/dashboard/BranchPatientList';
import { UpcomingAppointmentsWidget } from '../components/dashboard/UpcomingAppointmentsWidget';
import { useStaffHeaderActions } from '../components/StaffLayout';
import { WalkInEnquiryDialog } from '../components/WalkInEnquiryDialog';
import { StaffTaskBoard } from '../components/StaffTaskBoard';
import { WalkInTracker } from '../components/walkins/WalkInTracker';
import { MyRemindersCard } from '@/components/team/MyRemindersCard';
import { LiveWhatsAppInquiries } from '@/components/whatsapp/LiveWhatsAppInquiries';



export const FrontDeskDashboard = () => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();
  const { setTitle, setActions, clearActions } = useStaffHeaderActions();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const queryClient = useQueryClient();

  // ── Inject header title + actions ──
  useEffect(() => {
    setTitle('Front Desk');
    setActions(
      <>
        {staffProfile?.clinic_id && <LiveWhatsAppInquiries key={staffProfile.clinic_id} clinicId={staffProfile.clinic_id} />}
        <Button variant="outline" size="sm" onClick={() => navigate('/staff/calendar')}>
          <CalendarDays className="h-4 w-4 mr-2" />
          View Calendar
        </Button>
        <Button variant="outline" size="sm" onClick={() => setBookingOpen(true)}>
          <CalendarPlus className="h-4 w-4 mr-2" />
          Book Appointment
        </Button>
        <Button size="sm" onClick={() => setEnquiryOpen(true)}>
          <UserPlus className="h-4 w-4 mr-2" />
          Register Walk-in
        </Button>
      </>
    );
    return () => clearActions();
  }, [staffProfile?.clinic_id, setTitle, setActions, clearActions, navigate]);


  // ── Stats ──
  const [stats, setStats] = useState({
    todayAppointments: 0,
    checkedIn: 0,
    pendingLabOrders: 0,
    waitingQueue: 0,
    completed: 0,
  });

  const branchCtx = useOptionalBranchContext();
  const ctxBranch = branchCtx?.selectedBranchId;
  const activeBranchId = ctxBranch && ctxBranch !== 'all' ? ctxBranch : staffProfile?.branch_id;

  useEffect(() => {
    if (activeBranchId) {
      fetchStats();
    }
  }, [activeBranchId]);

  // Live sync: bookings made in any portal refresh Reception instantly.
  useEffect(() => {
    if (!activeBranchId) return;
    const channel = supabase
      .channel(`frontdesk-appts-${activeBranchId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, () => {
        fetchStats();
        queryClient.invalidateQueries();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeBranchId]);

  const fetchStats = async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const branchId = activeBranchId!;

    try {
      // Branchless visits are matched only within this branch's clinic.
      const { data: br } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchId).maybeSingle();
      const branchClinicId = (br as any)?.clinic_id as string | undefined;
      const { data: appointments } = await supabase
        .from('appointments')
        .select('id, status, checked_in_at')
        .eq('clinic_id', branchClinicId ?? '00000000-0000-0000-0000-000000000000')
        .or(`branch_id.eq.${branchId},branch_id.is.null`)
        .gte('appointment_date', `${today}T00:00:00`)
        .lte('appointment_date', `${today}T23:59:59`)
        .is('deleted_at', null);

      const appts = appointments || [];
      const checkedIn = appts.filter(a => a.checked_in_at).length;
      const completed = appts.filter(a => ['completed', 'pay_pending'].includes(a.status)).length;
      const waiting = appts.filter(a => ['scheduled', 'confirmed'].includes(a.status)).length;

      const { count: labCount } = await supabase
        .from('lab_test_orders')
        .select('id', { count: 'exact', head: true })
        .eq('clinic_id', branchClinicId ?? '00000000-0000-0000-0000-000000000000')
        .or(`branch_id.eq.${branchId},branch_id.is.null`)
        .in('status', ['pending', 'collected', 'in_progress']);

      setStats({
        todayAppointments: appts.length,
        checkedIn,
        pendingLabOrders: labCount || 0,
        waitingQueue: waiting,
        completed,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  return (
    <div className="space-y-4">
      <MyRemindersCard />
      {/* Plain-language pending work for the receptionist */}
      <StaffTaskBoard
        quickLinks={[
          { label: 'Register a walk-in', description: 'Add a new patient in under a minute', to: '/staff/quick-register' },
          { label: 'Walk-in tracker', description: 'Follow every walk-in until they are booked', to: '/staff/walk-ins' },
          { label: 'Book an appointment', description: 'Open the clinic calendar', to: '/staff/calendar' },
          { label: 'Scan an old case sheet', description: 'Upload paper records', to: '/staff/casesheet-scan' },
          { label: 'Daily opening / closing list', description: 'Tick off your shift checks', to: '/staff/tasks' },
        ]}
      />

      {/* Compact Stat Bar */}
      <StaffCompactStatBar
        todayAppointments={stats.todayAppointments}
        checkedIn={stats.checkedIn}
        pendingLabOrders={stats.pendingLabOrders}
        waitingQueue={stats.waitingQueue}
        completed={stats.completed}
      />



      {/* Main Content Row */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          {staffProfile?.branch_id && (
            <TodayPatientQueue
              branchId={staffProfile.branch_id}
              staffRole={staffProfile.staff_role as any}
            />
          )}
        </div>
        <div className="space-y-4">
          {staffProfile?.branch_id && (
            <UpcomingAppointmentsWidget
              branchId={staffProfile.branch_id}
              onBook={() => setBookingOpen(true)}
            />
          )}
          {staffProfile?.branch_id && staffProfile?.clinic_id && (
            <StaffLabOrdersWidget branchId={staffProfile.branch_id} clinicId={staffProfile.clinic_id} />
          )}
        </div>
      </div>

      {/* Walk-in tracker */}
      {staffProfile?.clinic_id && (
        <WalkInTracker
          clinicId={staffProfile.clinic_id}
          branchId={staffProfile.branch_id ?? null}
          compact
          onBookingComplete={fetchStats}
        />
      )}

      {/* Patient List */}
      {staffProfile?.branch_id && (
        <BranchPatientList branchId={staffProfile.branch_id} />
      )}
      {staffProfile?.branch_id && staffProfile?.clinic_id && (
        <WalkInEnquiryDialog
          open={enquiryOpen}
          onOpenChange={setEnquiryOpen}
          branchId={staffProfile.branch_id}
          clinicId={staffProfile.clinic_id}
        />
      )}

      {/* Quick appointment booking — same booking sheet as the calendar */}
      <BookingSheet
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        selectedDate={new Date()}
        branchId={activeBranchId ?? undefined}
        clinicId={staffProfile?.clinic_id ?? undefined}
        onBookingComplete={() => {
          setBookingOpen(false);
          fetchStats();
          queryClient.invalidateQueries({ queryKey: ['staff-upcoming-appointments'] });
        }}
      />

    </div>
  );
};
