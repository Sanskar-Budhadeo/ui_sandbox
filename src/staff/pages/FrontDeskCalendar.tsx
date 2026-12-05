import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DateRange } from 'react-day-picker';
import type { LayoutMode } from '@/components/calendar/views/types';
import { ResourceSchedulerGrid } from '@/components/calendar/ResourceSchedulerGrid';
import { BookingSheet } from '@/components/calendar/BookingSheet';

import { useStaffAuth } from '../hooks/useStaffAuth';
import { ViewMode } from '@/components/calendar/types';
import { BranchProvider, useBranchContext } from '@/contexts/BranchContext';
import { useStaffHeaderActions } from '../components/StaffLayout';
import { MultiDateAppointmentSearch } from '@/components/calendar/MultiDateAppointmentSearch';
import { CalendarHeaderActions } from '@/shared/components/calendar/CalendarHeaderActions';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { QuickRefundSheet } from '@/components/billing/QuickRefundSheet';
import { AddExpenseDialog } from '@/components/expenses/AddExpenseDialog';
import { AddPatientDialog } from '@/shared/components/patients/AddPatientDialog';
import { AppointmentDayList } from '@/components/appointments/AppointmentDayList';
import { useClinicAppointmentsByDate, ClinicAppointmentActivity } from '@/hooks/useClinicAppointmentsByDate';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CalendarProcedureBooking } from '@/components/appointments/CalendarProcedureBooking';
import { SellPackageDialog } from '@/shared/components/packages/SellPackageDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { WalkInCalendarStrip } from '../components/walkins/WalkInCalendarStrip';
import { useClinic } from '@/hooks/useClinic';
import { CommercialInvoicePreview } from '@/components/billing/CommercialInvoicePreview';
import { useFitToViewport } from '@/hooks/useFitToViewport';
import { MyRemindersCard } from '@/components/team/MyRemindersCard';

const VIEW_MODE_KEY = 'staffCalendarViewMode';
const PAGE_VIEW_KEY = 'staffAppointmentsPageView';

const FrontDeskCalendarInner = () => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();
  const { setTitle, setActions, clearActions } = useStaffHeaderActions();
  // KAN-106: a large minimum height pushed the sideways scrollbar below short laptop screens.
  const fit = useFitToViewport<HTMLDivElement>(12, 260);
  const { selectedBranchId, setSelectedBranchId } = useBranchContext();
  // Branch list for the header picker (KAN-117) so reception can switch branch like the doctor portal.
  const { data: branches = [] } = useQuery({
    queryKey: ['staff-calendar-branches', staffProfile?.clinic_id],
    enabled: !!staffProfile?.clinic_id,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', staffProfile!.clinic_id!)
        .eq('is_active', true)
        .order('branch_name');
      return (data || []) as { id: string; branch_name: string }[];
    },
  });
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
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingTime, setBookingTime] = useState<string | undefined>(undefined);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [legendsOpen, setLegendsOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [invoiceSheetOpen, setInvoiceSheetOpen] = useState(false);
  const [collectSheetOpen, setCollectSheetOpen] = useState(false);
  const [refundSheetOpen, setRefundSheetOpen] = useState(false);
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [addPatientSheetOpen, setAddPatientSheetOpen] = useState(false);
  const [procedureBookingOpen, setProcedureBookingOpen] = useState(false);
  const [sellPackageOpen, setSellPackageOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageView, setPageViewState] = useState<'calendar' | 'list'>(() => {
    try {
      const saved = localStorage.getItem(PAGE_VIEW_KEY);
      return saved === 'list' ? 'list' : 'calendar';
    } catch { return 'calendar'; }
  });
  const setPageView = useCallback((v: 'calendar' | 'list') => {
    setPageViewState(v);
    try { localStorage.setItem(PAGE_VIEW_KEY, v); } catch {}
  }, []);
  const [billingPatientId, setBillingPatientId] = useState<string | undefined>(undefined);
  const [billingPatientName, setBillingPatientName] = useState<string | undefined>(undefined);
  const [billingAppointmentId, setBillingAppointmentId] = useState<string | undefined>(undefined);
  const [billingProcedureId, setBillingProcedureId] = useState<string | undefined>(undefined);
  const [billingSessionId, setBillingSessionId] = useState<string | undefined>(undefined);
  const [viewInvoice, setViewInvoice] = useState<any | null>(null);

  const { clinic } = useClinic();

  const handleViewInvoiceForActivity = async (a: ClinicAppointmentActivity) => {
    try {
      const invoiceSelect = '*, invoice_items(*), payments(*), patient:profiles!invoices_patient_id_fkey(full_name, phone)';
      let inv: any = null;

      if (a.invoiceId) {
        const { data } = await supabase.from('invoices').select(invoiceSelect).eq('id', a.invoiceId).maybeSingle();
        if (data) inv = data;
      }

      if (!inv && a.id) {
        const { data: pb } = await (supabase as any)
          .from('procedure_bookings')
          .select('invoice_id')
          .or(`id.eq.${a.id},appointment_id.eq.${a.id}`)
          .not('invoice_id', 'is', null)
          .limit(1)
          .maybeSingle();
        if (pb?.invoice_id) {
          const { data } = await supabase.from('invoices').select(invoiceSelect).eq('id', pb.invoice_id).maybeSingle();
          if (data) inv = data;
        }
      }

      if (!inv && a.id) {
        const { data } = await supabase.from('invoices').select(invoiceSelect).eq('token_id', a.id).maybeSingle();
        if (data) inv = data;
      }

      if (inv) {
        setViewInvoice(inv);
      } else {
        setBillingPatientId(a.patientId);
        setBillingAppointmentId(a.id);
        setInvoiceSheetOpen(true);
      }
    } catch (err) {
      console.error('Error opening invoice:', err);
    }
  };

  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const listQuery = useClinicAppointmentsByDate(
    staffProfile?.clinic_id || undefined,
    selectedBranchId || 'all',
    dateRange?.from ? dateRange : selectedDate,
    debouncedSearch,
  );

  const handleBookingComplete = useCallback(() => {
    setRefreshKey(prev => prev + 1);
    void listQuery.refetch();
  }, [listQuery]);

  // Realtime subscription: silently refresh scheduler when appointments are inserted or updated
  useEffect(() => {
    if (!staffProfile?.clinic_id) return;
    const channel = supabase
      .channel(`frontdesk-calendar-appointments-${staffProfile.clinic_id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
          filter: `clinic_id=eq.${staffProfile.clinic_id}`,
        },
        () => {
          setRefreshKey(k => k + 1);
          void listQuery.refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [staffProfile?.clinic_id, listQuery]);

  const handlePrevDay = useCallback(() => {
    setSelectedDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() - 1);
      return newDate;
    });
  }, []);

  const handleNextDay = useCallback(() => {
    setSelectedDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() + 1);
      return newDate;
    });
  }, []);

  useEffect(() => {
    setTitle(pageView === 'list' ? 'Appointments' : 'Appointment Calendar');
  }, [setTitle, pageView]);

  const handleCreateInvoice = useCallback(() => {
    setBillingPatientId(undefined);
    setBillingPatientName(undefined);
    setBillingAppointmentId(undefined);
    setBillingProcedureId(undefined);
    setBillingSessionId(undefined);
    setInvoiceSheetOpen(true);
  }, []);
  const handleCollectPayment = useCallback(() => { setBillingPatientId(undefined); setCollectSheetOpen(true); }, []);
  const handleRefund = useCallback(() => setRefundSheetOpen(true), []);
  const handleAddExpense = useCallback(() => setExpenseSheetOpen(true), []);
  const handleAddPatient = useCallback(() => setAddPatientSheetOpen(true), []);
  const handleBookProcedure = useCallback(() => setProcedureBookingOpen(true), []);
  const handleSellPackage = useCallback(() => setSellPackageOpen(true), []);

  useEffect(() => {
    if (!staffProfile) return;
    setActions(
      <CalendarHeaderActions
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        clinicId={staffProfile.clinic_id}
        branchId={selectedBranchId}
        selectedDate={selectedDate}
        onPrevDay={handlePrevDay}
        onNextDay={handleNextDay}
        onDateSelect={setSelectedDate}
        onDateChange={setSelectedDate}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        filtersOpen={filtersOpen}
        onFiltersToggle={() => setFiltersOpen(prev => !prev)}
        legendsOpen={legendsOpen}
        onLegendsToggle={() => setLegendsOpen(prev => !prev)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onQuickBook={() => setBookingOpen(true)}
        onCreateInvoice={handleCreateInvoice}
        onCollectPayment={handleCollectPayment}
        onRefund={handleRefund}
        onAddExpense={handleAddExpense}
        onAddPatient={handleAddPatient}
        onBookProcedure={handleBookProcedure}
        onSellPackage={handleSellPackage}
        pageView={pageView}
        onPageViewChange={setPageView}
        extraActions={
          <>
          {branches.length > 1 && (
            <Select value={selectedBranchId || 'all'} onValueChange={setSelectedBranchId}>
              <SelectTrigger className="h-8 w-[170px] rounded-full text-xs" aria-label="Branch">
                <SelectValue placeholder="Branch" />
              </SelectTrigger>
              <SelectContent className="z-popup">
                <SelectItem value="all">All branches</SelectItem>
                {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <MultiDateAppointmentSearch
            clinicId={staffProfile.clinic_id || undefined}
            branchId={selectedBranchId !== 'all' ? selectedBranchId : undefined}
            onSelectDate={setSelectedDate}
            className="h-8 px-2 rounded-full"
          />
          </>
        }
      />

    );

    return () => clearActions();
  }, [viewMode, layoutMode, pageView, setPageView, selectedDate, dateRange, filtersOpen, legendsOpen, searchQuery, setActions, clearActions, staffProfile, branches, selectedBranchId, setSelectedBranchId, handleBookingComplete, handlePrevDay, handleNextDay, handleCreateInvoice, handleCollectPayment, handleRefund, handleAddExpense, handleAddPatient, handleBookProcedure, handleSellPackage]);

  if (!staffProfile) return null;


  return (
    // KAN-106: in calendar view the page is measured to end at the screen bottom,
    // so the sideways scrollbar under the staff columns stays visible without scrolling down.
    <div
      ref={fit.ref}
      style={pageView === 'list' ? undefined : { height: fit.height }}
      className={pageView === 'list' ? 'h-full min-h-0 overflow-y-auto space-y-4 pb-6' : 'flex flex-col gap-4 overflow-hidden'}
    >
      <div className="shrink-0">
      <MyRemindersCard compact />
      <WalkInCalendarStrip
        clinicId={staffProfile.clinic_id}
        branchId={selectedBranchId}
      />
      </div>

      {pageView === 'list' ? (
        <AppointmentDayList
          clinicId={staffProfile.clinic_id || undefined}
          activities={listQuery.data || []}
          isLoading={listQuery.isLoading}
          isFetching={listQuery.isFetching}
          date={selectedDate}
          onDateChange={setSelectedDate}
          onRefresh={() => listQuery.refetch()}
          showDoctorColumn
          patientBasePath="/staff"
          onCreateInvoice={(a: ClinicAppointmentActivity) => {
            setBillingPatientId(a.patientId);
            setBillingPatientName(a.patientName);
            setBillingAppointmentId(a.type === 'session' ? a.scanReport?.appointmentId : a.id);
            setBillingProcedureId(a.procedureId);
            setBillingSessionId(a.type === 'session' ? a.id : undefined);
            setInvoiceSheetOpen(true);
          }}
          onViewInvoice={handleViewInvoiceForActivity}
          onCollectPayment={(a: ClinicAppointmentActivity) => { setBillingPatientId(a.patientId); setBillingAppointmentId(a.id); setCollectSheetOpen(true); }}
          onJumpToCalendar={(a: ClinicAppointmentActivity) => { setSelectedDate(new Date(a.time)); setPageView('calendar'); }}
        />
      ) : (
      // Bounded height + min-w-0 so the staff columns scroll sideways like the admin calendar (KAN-106).
      <div className="flex flex-col min-w-0 flex-1 min-h-0">
      <ResourceSchedulerGrid

        initialDate={selectedDate}
        branchId={selectedBranchId}
        clinicId={staffProfile.clinic_id || undefined}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layoutMode={layoutMode}
        onDateChange={setSelectedDate}
        onQuickBook={() => setBookingOpen(true)}
        hideHeader={true}
        filtersOpen={filtersOpen}
        onFiltersToggle={() => setFiltersOpen(prev => !prev)}
        legendsOpen={legendsOpen}
        onLegendsToggle={() => setLegendsOpen(prev => !prev)}
        refreshKey={refreshKey}
        searchQuery={searchQuery}
      />
      </div>
      )}

      <BookingSheet
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        selectedDate={selectedDate}
        selectedTime={bookingTime}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : staffProfile.branch_id}
        clinicId={staffProfile.clinic_id || undefined}
        doctorId={staffProfile.doctor_id || undefined}
        onBookingComplete={handleBookingComplete}
      />

      <QuickInvoiceSheet
        open={invoiceSheetOpen}
        onOpenChange={(o) => {
          setInvoiceSheetOpen(o);
          if (!o) {
            setBillingPatientId(undefined);
            setBillingPatientName(undefined);
            setBillingAppointmentId(undefined);
            setBillingProcedureId(undefined);
            setBillingSessionId(undefined);
          }
        }}
        clinicId={staffProfile.clinic_id || ''}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : staffProfile.branch_id}
        showAttribution={false}
        patientId={billingPatientId}
        patientName={billingPatientName}
        appointmentId={billingAppointmentId}
        defaultProcedureId={billingProcedureId}
        sessionId={billingSessionId}
        onInvoiceCreated={() => {
          setInvoiceSheetOpen(false);
          setBillingPatientId(undefined);
          setBillingPatientName(undefined);
          setBillingAppointmentId(undefined);
          setBillingProcedureId(undefined);
          setBillingSessionId(undefined);
          handleBookingComplete();
          listQuery.refetch();
        }}
      />

      <QuickCollectSheet
        open={collectSheetOpen}
        clinicId={staffProfile.clinic_id || undefined}
        onOpenChange={(o) => { setCollectSheetOpen(o); if (!o) setBillingPatientId(undefined); }}
        patientId={billingPatientId}
        onCollected={handleBookingComplete}
        openBillingHubHref="/staff/billing"
      />


      <QuickRefundSheet
        open={refundSheetOpen}
        onOpenChange={setRefundSheetOpen}
        openRefundsHref="/staff/refunds"
      />

      <AddExpenseDialog
        open={expenseSheetOpen}
        onOpenChange={setExpenseSheetOpen}
        branchId={selectedBranchId !== 'all' ? selectedBranchId : staffProfile.branch_id}
        variant="sheet"
      />

      <AddPatientDialog
        doctorId={staffProfile.doctor_id || ''}
        clinicId={staffProfile.clinic_id || undefined}
        allowDoctorSelection
        onPatientAdded={handleBookingComplete}
        variant="sheet"
        open={addPatientSheetOpen}
        onOpenChange={setAddPatientSheetOpen}
      />

      <Dialog open={procedureBookingOpen} onOpenChange={setProcedureBookingOpen}>
        <DialogContent className="max-w-6xl w-[95vw] h-[88vh] p-0 flex flex-col gap-0">
          <DialogHeader className="px-4 py-3 border-b">
            <DialogTitle className="text-base">Book Procedure</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-hidden">
            <CalendarProcedureBooking
              selectedDate={selectedDate}
              branchId={selectedBranchId !== 'all' ? selectedBranchId : staffProfile.branch_id}
              doctorId={staffProfile.doctor_id || undefined}
              clinicId={staffProfile.clinic_id || undefined}
              onCancel={() => setProcedureBookingOpen(false)}
              onDone={() => {
                setProcedureBookingOpen(false);
                handleBookingComplete();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {staffProfile.clinic_id && (
        <SellPackageDialog
          open={sellPackageOpen}
          onOpenChange={setSellPackageOpen}
          clinicId={staffProfile.clinic_id}
          doctorId={staffProfile.doctor_id || ''}
          onSuccess={() => {
            setSellPackageOpen(false);
            handleBookingComplete();
          }}
        />
      )}

      <Dialog open={!!viewInvoice} onOpenChange={(o) => { if (!o) setViewInvoice(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle>Invoice Details</DialogTitle>
          </DialogHeader>
          {viewInvoice && (
            <CommercialInvoicePreview
              invoice={viewInvoice}
              clinicName={clinic?.clinic_name || 'Clinic'}
              clinicGstin={clinic?.gstin}
              clinicAddress={clinic?.address}
              clinicState={clinic?.state_code}
              clinicLogoUrl={clinic?.clinic_logo_url}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export const FrontDeskCalendar = () => {
  const { staffProfile } = useStaffAuth();
  if (!staffProfile) return null;

  const isFrontDesk = staffProfile.staff_role === 'front_desk';
  const initialBranch = isFrontDesk ? staffProfile.branch_id : 'all';

  return (
    <BranchProvider initialBranchId={initialBranch}>
      <FrontDeskCalendarInner />
    </BranchProvider>
  );
};
