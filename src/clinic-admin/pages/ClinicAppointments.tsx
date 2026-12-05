import { AppointmentsExportButtons } from '@/components/appointments/AppointmentsExportButtons';
import { AppointmentDayList } from '@/components/appointments/AppointmentDayList';
import { useClinicAppointmentsByDate, ClinicAppointmentActivity } from '@/hooks/useClinicAppointmentsByDate';
import { MultiDateAppointmentSearch } from '@/components/calendar/MultiDateAppointmentSearch';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { addDays } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { DateRange } from 'react-day-picker';
import { UserPlus, CalendarPlus, FileText, IndianRupee, Receipt, Package, Users, Syringe, UserCheck } from 'lucide-react';
import { AddPatientDialog } from '@/shared/components/patients/AddPatientDialog';
import { ResourceSchedulerGrid } from '@/components/calendar/ResourceSchedulerGrid';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import { WaitlistManagementDialog } from '@/shared/components/calendar/WaitlistManagementDialog';
import { ViewMode } from '@/components/calendar/types';
import type { LayoutMode } from '@/components/calendar/views/types';
import { CalendarHeaderActions } from '@/shared/components/calendar/CalendarHeaderActions';
import { BranchProvider } from '@/contexts/BranchContext';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useFitToViewport } from '@/hooks/useFitToViewport';
import { FollowUpCalendar } from '@/components/clinical/FollowUpCalendar';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const VIEW_MODE_KEY = 'clinicAdminCalendarViewMode';
const PAGE_VIEW_KEY = 'clinicAdminAppointmentsPageView';

const ClinicAppointmentsInner: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  // The top-bar picker belongs to ClinicAdminLayout's BranchFilterProvider.
  // Use that same value here; the nested BranchProvider only satisfies shared
  // scheduler children that also run in the doctor/staff portals.
  const { selectedBranchId: selectedClinicBranchId } = useBranchFilter();
  const selectedBranchId = selectedClinicBranchId ?? 'all';
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const fit = useFitToViewport<HTMLDivElement>(24, 260);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [viewMode, setViewModeState] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY) as ViewMode | null;
      return saved === 'by_provider' || saved === 'by_room' ? saved : 'by_provider';
    } catch { return 'by_provider'; }
  });
  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    try { localStorage.setItem(VIEW_MODE_KEY, mode); } catch {}
  }, []);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('vertical_day');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendsOpen, setLegendsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [addPatientOpen, setAddPatientOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showFollowUps, setShowFollowUps] = useState(false);
  const [pageView, setPageViewState] = useState<'calendar' | 'list'>(() => {
    try { return localStorage.getItem(PAGE_VIEW_KEY) === 'list' ? 'list' : 'calendar'; } catch { return 'calendar'; }
  });
  const setPageView = useCallback((v: 'calendar' | 'list') => {
    setPageViewState(v);
    try { localStorage.setItem(PAGE_VIEW_KEY, v); } catch {}
  }, []);
  const listQuery = useClinicAppointmentsByDate(
    pageView === 'list' ? clinicId || undefined : undefined,
    selectedBranchId || 'all',
    dateRange?.from ? dateRange : selectedDate,
  );
  const navigate = useNavigate();

  const handleBookingComplete = useCallback(() => {
    setRefreshKey(prev => prev + 1);
    void listQuery.refetch();
  }, [listQuery]);

  const handlePatientAdded = useCallback((patientId: string) => {
    setAddPatientOpen(false);
    setRefreshKey(prev => prev + 1);
    if (patientId) navigate(`/clinic-admin/patient-profile/${patientId}`);
  }, [navigate]);

  const openBooking = useCallback(() => {
    if (!clinicId) {
      toast.error('No clinic selected. Please select or configure a clinic before booking.');
      return;
    }
    setBookingOpen(true);
  }, [clinicId]);

  const quickAddItems = useMemo(() => ([
    { label: 'Walk-in patient', description: 'Book a patient who is here now', Icon: UserCheck, onClick: openBooking },
    { label: 'New appointment', description: 'Book a slot on the calendar', Icon: CalendarPlus, onClick: openBooking },
    { label: 'New patient', description: 'Register a patient now', Icon: UserPlus, onClick: () => setAddPatientOpen(true) },
    { label: 'Walk-in enquiry', description: 'Log a walk-in visitor', Icon: Users, onClick: () => navigate('/clinic-admin/walk-in-enquiries') },
    { label: 'Invoice', description: 'Create a new bill', Icon: FileText, onClick: () => navigate('/clinic-admin/billing-hub') },
    { label: 'Collect payment', description: 'Record a payment', Icon: IndianRupee, onClick: () => navigate('/clinic-admin/billing-hub') },
    { label: 'Sell package', description: 'Packages & memberships', Icon: Package, onClick: () => navigate('/clinic-admin/packages') },
    { label: 'Procedure', description: 'Procedure catalogue & pricing', Icon: Syringe, onClick: () => navigate('/clinic-admin/master/pricing-catalog') },
    { label: 'Smart waitlist', description: 'Auto-fill cancelled slots', Icon: UserCheck, onClick: () => setWaitlistOpen(true) },
    { label: 'Record expense', description: 'Add a clinic expense', Icon: Receipt, onClick: () => navigate('/clinic-admin/expenses') },
  ]), [navigate]);

  // Single unified header — the scheduler's own header bar is hidden
  useEffect(() => {
    setActions(
      <CalendarHeaderActions
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        pageView={pageView}
        onPageViewChange={setPageView}
        clinicId={clinicId}
        branchId={selectedBranchId}
        selectedDate={selectedDate}
        onPrevDay={() => setSelectedDate(d => addDays(d, -1))}
        onNextDay={() => setSelectedDate(d => addDays(d, 1))}
        onDateSelect={setSelectedDate}
        onDateChange={setSelectedDate}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        filtersOpen={filtersOpen}
        onFiltersToggle={() => setFiltersOpen(o => !o)}
        legendsOpen={legendsOpen}
        onLegendsToggle={() => setLegendsOpen(o => !o)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onQuickBook={openBooking}
        onAddPatient={() => {
          if (!clinicId) {
            toast.error('No clinic selected. Please select or configure a clinic first.');
            return;
          }
          setAddPatientOpen(true);
        }}
        quickAddItems={quickAddItems}
        extraActions={
          <>
          <Button size="sm" variant={showFollowUps ? 'default' : 'outline'} className="h-8 rounded-full" onClick={() => setShowFollowUps(v => !v)}>
            {showFollowUps ? 'Back to calendar' : 'Follow-ups'}
          </Button>
          <AppointmentsExportButtons
            clinicId={clinicId}
            branchId={selectedBranchId}
            from={dateRange?.from || selectedDate}
            to={dateRange?.to}
          />
          <MultiDateAppointmentSearch
            clinicId={clinicId || undefined}
            branchId={selectedBranchId && selectedBranchId !== 'all' ? selectedBranchId : undefined}
            onSelectDate={setSelectedDate}
            className="h-8 px-2 rounded-full"
          />
          </>
        }
      />
    );
    return () => clearActions();
  }, [setActions, clearActions, clinicId, selectedBranchId, viewMode, setViewMode, layoutMode, pageView, setPageView, selectedDate, dateRange, filtersOpen, legendsOpen, searchQuery, quickAddItems, showFollowUps]);

  if (!clinicId) {
    return (
      <div ref={fit.ref} className="flex items-center justify-center min-h-[300px] text-sm text-muted-foreground">
        Select or configure a clinic to view appointments and book patients.
      </div>
    );
  }

  return (
    // KAN-106: calendar ends at the screen bottom so its sideways scrollbar stays visible.
    <div ref={fit.ref} style={{ height: fit.height }} className="flex flex-col min-h-0 overflow-hidden">
      {showFollowUps ? (
        <div className="flex-1 min-h-0 overflow-auto p-2"><FollowUpCalendar clinicId={clinicId} /></div>
      ) : pageView === 'list' ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-2 pb-6">
          <AppointmentDayList
            clinicId={clinicId}
            activities={listQuery.data || []}
            isLoading={listQuery.isLoading}
            isFetching={listQuery.isFetching}
            date={selectedDate}
            onDateChange={setSelectedDate}
            onRefresh={() => listQuery.refetch()}
            showDoctorColumn
            patientBasePath="/clinic-admin"
            onCreateInvoice={() => navigate('/clinic-admin/billing-hub')}
            onCollectPayment={() => navigate('/clinic-admin/billing-hub')}
            onJumpToCalendar={(a: ClinicAppointmentActivity) => { setSelectedDate(new Date(a.time)); setPageView('calendar'); }}
          />
        </div>
      ) : (
      <ResourceSchedulerGrid
        initialDate={selectedDate}
        branchId={selectedBranchId}
        clinicId={clinicId}
        hideHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        filtersOpen={filtersOpen}
        onFiltersToggle={() => setFiltersOpen(o => !o)}
        legendsOpen={legendsOpen}
        onLegendsToggle={() => setLegendsOpen(o => !o)}
        searchQuery={searchQuery}
        onDateChange={setSelectedDate}
        onQuickBook={() => setBookingOpen(true)}
        refreshKey={refreshKey}
      />
      )}

      <BookingSheet
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        selectedDate={selectedDate}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
        clinicId={clinicId}
        onBookingComplete={handleBookingComplete}
      />

      <AddPatientDialog
        doctorId=""
        clinicId={clinicId}
        allowDoctorSelection
        variant="sheet"
        open={addPatientOpen}
        onOpenChange={setAddPatientOpen}
        onPatientAdded={handlePatientAdded}
      />

      <WaitlistManagementDialog
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        clinicId={clinicId}
        branchId={selectedBranchId}
        branchName={selectedBranchId !== 'all' ? 'Branch' : 'All Branches'}
      />
    </div>
  );
};

export default function ClinicAppointments() {
  return (
    <BranchProvider initialBranchId="all">
      <ClinicAppointmentsInner />
    </BranchProvider>
  );
}
