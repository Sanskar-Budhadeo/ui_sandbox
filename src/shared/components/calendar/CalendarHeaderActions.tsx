import React, { useState, useEffect } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar,
  Filter,
  Info,
  FileText,
  IndianRupee,
  RotateCcw,
  UserPlus,
  Receipt,
  Syringe,
  Package,
  LayoutGrid,
  Rows3,
  List,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  MonitorPlay,
  MessageCircle,
  MessageSquare,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays } from 'date-fns';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { DateRange } from 'react-day-picker';
import { ViewMode } from '@/components/calendar/types';
import { LayoutMode } from '@/components/calendar/views/types';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import { HeaderActionsContainer } from '@/shared/components/layout/HeaderActionsContainer';
import { CalendarPatientSearch } from '@/components/calendar/CalendarPatientSearch';
import { SchedulerAppointment } from '@/components/calendar/types';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { WaitlistManagementDialog } from '@/shared/components/calendar/WaitlistManagementDialog';
import { useCalendarAutoAdjust } from '@/components/calendar/useCalendarAutoAdjust';
import { LiveWhatsAppInquiries } from '@/components/whatsapp/LiveWhatsAppInquiries';

interface CalendarHeaderActionsProps {
  // View mode
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;

  // Layout (calendar orientation)
  layoutMode?: LayoutMode;
  onLayoutModeChange?: (mode: LayoutMode) => void;

  // Date navigation & selection
  selectedDate: Date;
  onPrevDay: () => void;
  onNextDay: () => void;
  onDateSelect?: (date: Date) => void;
  onDateChange?: (date: Date) => void;

  // Date range support
  dateRange?: DateRange;
  onDateRangeChange?: (range: DateRange | undefined) => void;

  // Filters
  filtersOpen: boolean;
  onFiltersToggle: () => void;
  filterCount?: number;

  // Legends
  legendsOpen: boolean;
  onLegendsToggle: () => void;

  // Search
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  appointments?: SchedulerAppointment[];
  onJumpToAppointment?: (apt: SchedulerAppointment) => void;

  // Quick Book
  onQuickBook: () => void;

  // Billing actions (optional)
  onCreateInvoice?: () => void;
  onCollectPayment?: () => void;
  onRefund?: () => void;
  onAddExpense?: () => void;
  onBookProcedure?: () => void;
  onSellPackage?: () => void;

  // Add Patient — when onAddPatient is provided we render a button that
  // delegates to the parent (so the parent can open a Sheet variant).
  // Legacy path: pass doctorId + onPatientAdded to embed the dialog directly.
  onAddPatient?: () => void;
  onPatientAdded?: () => void;
  doctorId?: string;

  /** Optional slot rendered next to Filters (e.g. multi-date search popover) */
  extraActions?: React.ReactNode;

  /** Page-level layout: calendar grid vs simple day list */
  pageView?: 'calendar' | 'list';
  onPageViewChange?: (view: 'calendar' | 'list') => void;

  /** Optional "+" quick-add menu entries */
  quickAddItems?: { label: string; description?: string; Icon: LucideIcon; onClick: () => void }[];
  /** Hide the inline patient search (when the page header already has one) */
  hideSearch?: boolean;
  /** Clinic used for the waitlist counter and waiting-room display */
  clinicId?: string | null;
  branchId?: string | null;
}

const LAYOUT_OPTIONS: { mode: LayoutMode; label: string; Icon: LucideIcon }[] = [
  { mode: 'vertical_day', label: 'Vertical Day', Icon: LayoutGrid },
  { mode: 'horizontal_day', label: 'Horizontal Day', Icon: Rows3 },
  { mode: 'list', label: 'List', Icon: List },
  { mode: 'vertical_week', label: 'Week (Vertical)', Icon: CalendarDays },
  { mode: 'horizontal_week', label: 'Week (Horizontal)', Icon: CalendarRange },
];

export const CalendarHeaderActions: React.FC<CalendarHeaderActionsProps> = ({
  viewMode,
  onViewModeChange,
  layoutMode,
  onLayoutModeChange,
  selectedDate,
  onPrevDay,
  onNextDay,
  onDateSelect,
  onDateChange,
  dateRange,
  onDateRangeChange,
  filtersOpen,
  onFiltersToggle,
  filterCount = 0,
  legendsOpen,
  onLegendsToggle,
  onSearchChange,
  appointments = [],
  onJumpToAppointment,
  onQuickBook,
  onCreateInvoice,
  onCollectPayment,
  onRefund,
  onAddExpense,
  onBookProcedure,
  onSellPackage,
  onAddPatient,
  onPatientAdded,
  doctorId,
  extraActions,
  pageView,
  onPageViewChange,
  quickAddItems,
  hideSearch,
  clinicId,
  branchId,
}) => {
  const { data: waitlistCount = 0 } = useQuery({
    queryKey: ['calendar-waitlist-count', clinicId, branchId],
    enabled: !!clinicId,
    refetchInterval: 60000,
    queryFn: async () => {
      let q = supabase
        .from('appointment_waitlist')
        .select('id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId as string)
        .in('status', ['waiting', 'offered']);
      if (branchId && branchId !== 'all') q = q.eq('branch_id', branchId);
      const { count } = await q;
      return count ?? 0;
    },
  });

  const isList = pageView === 'list';
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const { autoAdjust, toggleAutoAdjust } = useCalendarAutoAdjust();
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'single' | 'range'>(dateRange?.from ? 'range' : 'single');
  const [internalRange, setInternalRange] = useState<DateRange | undefined>(dateRange);

  useEffect(() => {
    setInternalRange(dateRange);
    if (dateRange?.from) {
      setPickerMode('range');
    }
  }, [dateRange]);

  const handleSelectDate = (date: Date) => {
    onDateSelect?.(date);
    onDateChange?.(date);
  };

  const clinicalCareActions = [
    { label: 'Procedure', Icon: Syringe, onClick: onBookProcedure },
    { label: 'Sell Package', Icon: Package, onClick: onSellPackage },
  ].filter((a): a is { label: string; Icon: LucideIcon; onClick: () => void } => Boolean(a.onClick));

  const billingActions = [
    { label: 'Invoice', Icon: FileText, onClick: onCreateInvoice },
    { label: 'Collect', Icon: IndianRupee, onClick: onCollectPayment },
    { label: 'Refund', Icon: RotateCcw, onClick: onRefund },
    { label: 'Expense', Icon: Receipt, onClick: onAddExpense },
  ].filter((a): a is { label: string; Icon: LucideIcon; onClick: () => void } => Boolean(a.onClick));

  const hasBillingMenu =
    clinicalCareActions.length > 0 || billingActions.length > 0 || (quickAddItems && quickAddItems.length > 0);

  return (
    <HeaderActionsContainer className="w-full flex-col items-stretch gap-1">
      {/* Single-Row Command Bar on desktop (wraps cleanly on tablet/mobile) */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full min-w-0">
        {/* Left Group: Search, Date Navigation, View Switchers, Filters */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {!isList && !hideSearch && (
            <CalendarPatientSearch
              appointments={appointments}
              onJumpToAppointment={onJumpToAppointment}
              onTermChange={onSearchChange}
              className="w-[190px] sm:w-[220px] shrink-0"
            />
          )}

          {/* Date Navigation */}
          {!isList && (
            <div className="flex items-center bg-[#FAF8F4] dark:bg-muted/60 rounded-lg p-0.5 shrink-0 border border-neutral-200 dark:border-border/40">
              <button
                onClick={onPrevDay}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-background text-neutral-800 dark:text-foreground transition-all duration-150"
                title="Previous day"
                type="button"
              >
                <ChevronLeft size={14} />
              </button>

              <Popover modal={false} open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'px-2.5 py-1 font-semibold text-xs flex items-center gap-1.5 rounded-md transition-all duration-150 cursor-pointer select-none',
                      datePopoverOpen
                        ? 'bg-neutral-950 text-white dark:bg-background dark:text-primary'
                        : 'hover:bg-neutral-200/70 text-neutral-900 dark:hover:bg-background/80 dark:text-foreground'
                    )}
                    title="Click to select date or date range"
                  >
                    <Calendar size={13} className={cn('shrink-0', datePopoverOpen ? 'text-white' : 'text-neutral-900 dark:text-primary')} />
                    <span className="truncate max-w-[125px] sm:max-w-none tracking-tight">
                      {dateRange?.from &&
                      dateRange?.to &&
                      format(dateRange.from, 'yyyy-MM-dd') !== format(dateRange.to, 'yyyy-MM-dd')
                        ? `${format(dateRange.from, 'dd MMM')} – ${format(dateRange.to, 'dd MMM')}`
                        : format(selectedDate, 'EEE, dd MMM')}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto p-0 z-popup bg-popover shadow-xl border rounded-xl overflow-hidden pointer-events-auto"
                  align="start"
                  sideOffset={8}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between p-2.5 bg-muted/40 border-b border-border/50 gap-2">
                    <div className="bg-muted p-0.5 rounded-lg flex text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setPickerMode('single')}
                        className={cn(
                          'px-2.5 py-1 rounded-md transition flex items-center gap-1 text-xs',
                          pickerMode === 'single'
                            ? 'bg-background text-foreground shadow-sm font-semibold'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <Calendar size={12} /> Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerMode('range')}
                        className={cn(
                          'px-2.5 py-1 rounded-md transition flex items-center gap-1 text-xs',
                          pickerMode === 'range'
                            ? 'bg-background text-foreground shadow-sm font-semibold'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <CalendarRange size={12} /> Date Range
                      </button>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-primary hover:text-primary font-medium"
                      onClick={() => {
                        const today = new Date();
                        handleSelectDate(today);
                        if (onDateRangeChange) onDateRangeChange(undefined);
                        setDatePopoverOpen(false);
                      }}
                    >
                      Today
                    </Button>
                  </div>

                  <div className="flex items-center gap-1 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar border-b border-border/30 bg-muted/20">
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date();
                        handleSelectDate(today);
                        if (pickerMode === 'range') {
                          setInternalRange({ from: today, to: today });
                          onDateRangeChange?.({ from: today, to: today });
                        }
                        setDatePopoverOpen(false);
                      }}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-background border hover:bg-accent transition text-muted-foreground hover:text-foreground shrink-0"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tmr = addDays(new Date(), 1);
                        handleSelectDate(tmr);
                        if (pickerMode === 'range') {
                          setInternalRange({ from: tmr, to: tmr });
                          onDateRangeChange?.({ from: tmr, to: tmr });
                        }
                        setDatePopoverOpen(false);
                      }}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-background border hover:bg-accent transition text-muted-foreground hover:text-foreground shrink-0"
                    >
                      Tomorrow
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const from = startOfWeek(new Date(), { weekStartsOn: 1 });
                        const to = endOfWeek(new Date(), { weekStartsOn: 1 });
                        setPickerMode('range');
                        setInternalRange({ from, to });
                        onDateRangeChange?.({ from, to });
                        handleSelectDate(from);
                        setDatePopoverOpen(false);
                      }}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-background border hover:bg-accent transition text-muted-foreground hover:text-foreground shrink-0"
                    >
                      This Week
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const from = new Date();
                        const to = addDays(new Date(), 6);
                        setPickerMode('range');
                        setInternalRange({ from, to });
                        onDateRangeChange?.({ from, to });
                        handleSelectDate(from);
                        setDatePopoverOpen(false);
                      }}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-background border hover:bg-accent transition text-muted-foreground hover:text-foreground shrink-0"
                    >
                      Next 7 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const from = startOfMonth(new Date());
                        const to = endOfMonth(new Date());
                        setPickerMode('range');
                        setInternalRange({ from, to });
                        onDateRangeChange?.({ from, to });
                        handleSelectDate(from);
                        setDatePopoverOpen(false);
                      }}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-background border hover:bg-accent transition text-muted-foreground hover:text-foreground shrink-0"
                    >
                      This Month
                    </button>
                  </div>

                  {pickerMode === 'single' ? (
                    <CalendarPicker
                      mode="single"
                      selected={selectedDate}
                      onSelect={(d) => {
                        if (d) {
                          handleSelectDate(d);
                          if (onDateRangeChange) onDateRangeChange(undefined);
                          setDatePopoverOpen(false);
                        }
                      }}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  ) : (
                    <div className="p-3 space-y-3">
                      <CalendarPicker
                        mode="range"
                        selected={internalRange}
                        onSelect={setInternalRange}
                        numberOfMonths={1}
                        initialFocus
                        className="pointer-events-auto"
                      />
                      <div className="flex items-center justify-between pt-2 border-t border-border/50">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setInternalRange(undefined);
                            onDateRangeChange?.(undefined);
                          }}
                        >
                          Clear Range
                        </Button>
                        <Button
                          size="sm"
                          className="h-8 text-xs font-medium bg-primary text-primary-foreground"
                          disabled={!internalRange?.from}
                          onClick={() => {
                            if (internalRange?.from) {
                              const effectiveRange = {
                                from: internalRange.from,
                                to: internalRange.to || internalRange.from,
                              };
                              onDateRangeChange?.(effectiveRange);
                              handleSelectDate(internalRange.from);
                              setDatePopoverOpen(false);
                            }
                          }}
                        >
                          Apply Range
                        </Button>
                      </div>
                    </div>
                  )}
                </PopoverContent>
              </Popover>

              <button
                onClick={onNextDay}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-background text-neutral-800 dark:text-foreground transition-all duration-150"
                title="Next day"
                type="button"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {/* Unified View Controls: Day / Week | Providers / Rooms | List / Calendar */}
          {!isList ? (
            <div
              className="bg-neutral-100 dark:bg-muted/60 p-0.5 rounded-lg flex items-center text-xs font-medium border border-neutral-200 dark:border-border/40 shrink-0"
              role="group"
              aria-label="Calendar view"
            >
              {layoutMode &&
                onLayoutModeChange &&
                [
                  {
                    key: 'day',
                    label: 'Day',
                    active: layoutMode === 'vertical_day' || layoutMode === 'horizontal_day',
                    on: () => onLayoutModeChange('vertical_day'),
                  },
                  {
                    key: 'week',
                    label: 'Week',
                    active: layoutMode === 'vertical_week' || layoutMode === 'horizontal_week',
                    on: () => onLayoutModeChange('vertical_week'),
                  },
                ].map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={o.on}
                    className={cn(
                      'px-2.5 py-1 rounded-md transition-all duration-150',
                      o.active
                        ? 'bg-neutral-950 text-white shadow-sm font-semibold hover:bg-neutral-800'
                        : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950 dark:text-muted-foreground dark:hover:text-foreground'
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              {layoutMode && onLayoutModeChange && <span className="w-px h-3.5 bg-neutral-300 dark:bg-border mx-0.5" />}
              {([
                ['by_provider', 'Providers'],
                ['by_room', 'Rooms'],
              ] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onViewModeChange(m as ViewMode)}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition-all duration-150',
                    viewMode === m
                      ? 'bg-neutral-950 text-white shadow-sm font-semibold hover:bg-neutral-800'
                      : 'text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950 dark:text-muted-foreground dark:hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              ))}
              {pageView && onPageViewChange && (
                <>
                  <span className="w-px h-3.5 bg-neutral-300 dark:bg-border mx-0.5" />
                  <button
                    type="button"
                    onClick={() => onPageViewChange('list')}
                    className="px-2.5 py-1 rounded-md transition-all duration-150 flex items-center gap-1 text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950 dark:text-muted-foreground dark:hover:text-foreground"
                    title="Switch to List view"
                  >
                    <List size={12} /> <span className="hidden sm:inline">List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPageViewChange('calendar')}
                    className="px-2.5 py-1 rounded-md transition-all duration-150 flex items-center gap-1 bg-neutral-950 text-white shadow-sm font-semibold hover:bg-neutral-800"
                    title="Calendar grid view"
                  >
                    <CalendarDays size={12} /> <span className="hidden sm:inline">Calendar</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            pageView &&
            onPageViewChange && (
              <div className="bg-neutral-100 dark:bg-muted/60 p-0.5 rounded-lg flex text-xs font-medium shrink-0 border border-neutral-200 dark:border-border/40">
                <button
                  type="button"
                  onClick={() => onPageViewChange('list')}
                  className="px-2.5 py-1 rounded-md transition-all duration-150 flex items-center gap-1 bg-neutral-950 text-white shadow-sm font-semibold hover:bg-neutral-800"
                >
                  <List size={12} /> List
                </button>
                <button
                  type="button"
                  onClick={() => onPageViewChange('calendar')}
                  className="px-2.5 py-1 rounded-md transition-all duration-150 flex items-center gap-1 text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950 dark:text-muted-foreground dark:hover:text-foreground"
                >
                  <CalendarDays size={12} /> Calendar
                </button>
              </div>
            )
          )}

          {/* Filters & Extra Search (clean ghost controls to reduce pill clutter) */}
          {!isList && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className={cn(
                'gap-1.5 h-8 px-2.5 rounded-lg text-xs text-neutral-900 hover:bg-neutral-100 hover:text-neutral-950 transition-all duration-150 dark:text-foreground',
                filtersOpen && 'bg-neutral-950 text-white hover:bg-neutral-800 hover:text-white font-semibold'
              )}
              onClick={onFiltersToggle}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
              {filterCount > 0 && (
                <Badge className="ml-0.5 h-4 min-w-[16px] px-1 justify-center text-[10px] bg-neutral-950 text-white">
                  {filterCount}
                </Badge>
              )}
            </Button>
          )}
          {!isList && extraActions}
        </div>

        {/* Right Group: Live Inquiries, Patients, Billing Menu, More Menu, Walk-in, Quick Book */}
        <div className="flex flex-wrap items-center gap-1 ml-auto shrink-0">
          {clinicId && !isList && (
            <div className="shrink-0">
              <LiveWhatsAppInquiries key={clinicId} clinicId={clinicId} />
            </div>
          )}

          {/* Patients */}
          {onAddPatient ? (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="gap-1.5 h-8 px-2.5 rounded-lg text-xs text-neutral-900 hover:bg-neutral-100 hover:text-neutral-950 transition-all duration-150 dark:text-foreground"
              onClick={onAddPatient}
            >
              <UserPlus className="w-3.5 h-3.5 text-neutral-900 dark:text-primary" />
              <span>Patients</span>
            </Button>
          ) : doctorId && onPatientAdded ? (
            <AddPatientDialog doctorId={doctorId} onPatientAdded={onPatientAdded} />
          ) : null}

          {/* Billing & Care Overflow Menu */}
          {hasBillingMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="gap-1 h-8 px-2.5 rounded-lg text-xs text-neutral-900 hover:bg-neutral-100 hover:text-neutral-950 transition-all duration-150 dark:text-foreground"
                >
                  <IndianRupee className="w-3.5 h-3.5 text-neutral-900 dark:text-primary" />
                  <span>Billing</span>
                  <ChevronDown className="w-3 h-3 text-neutral-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 z-popup bg-popover">
                {clinicalCareActions.length > 0 && (
                  <>
                    <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Clinical & Packages
                    </DropdownMenuLabel>
                    {clinicalCareActions.map(({ label, Icon, onClick }) => (
                      <DropdownMenuItem key={label} onClick={onClick} className="gap-2 cursor-pointer">
                        <Icon className="w-4 h-4 text-primary" />
                        <span>{label}</span>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {clinicalCareActions.length > 0 && billingActions.length > 0 && <DropdownMenuSeparator />}
                {billingActions.length > 0 && (
                  <>
                    <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Billing & Cash
                    </DropdownMenuLabel>
                    {billingActions.map(({ label, Icon, onClick }) => (
                      <DropdownMenuItem key={label} onClick={onClick} className="gap-2 cursor-pointer">
                        <Icon className="w-4 h-4 text-primary" />
                        <span>{label}</span>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                {quickAddItems && quickAddItems.length > 0 && (
                  <>
                    {(clinicalCareActions.length > 0 || billingActions.length > 0) && <DropdownMenuSeparator />}
                    <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Quick Add
                    </DropdownMenuLabel>
                    {quickAddItems.map(({ label, description, Icon, onClick }) => (
                      <DropdownMenuItem key={label} onClick={onClick} className="gap-2 items-start cursor-pointer">
                        <Icon className="w-4 h-4 mt-0.5 text-primary" />
                        <span className="flex flex-col">
                          <span>{label}</span>
                          {description && <span className="text-xs text-muted-foreground">{description}</span>}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Tools / Overflow Menu (WhatsApp Hub, Team Chat, Waitlist, Display, Layout, Auto Adjust) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                className="gap-1 h-8 px-2.5 rounded-lg text-xs text-neutral-900 hover:bg-neutral-100 hover:text-neutral-950 transition-all duration-150 dark:text-foreground"
                title="Communication, Waitlist, Display & Calendar Layout"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-700" />
                <span>More</span>
                {waitlistCount > 0 && (
                  <span className="min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-primary-foreground text-[10px] font-semibold inline-flex items-center justify-center">
                    {waitlistCount > 99 ? '99+' : waitlistCount}
                  </span>
                )}
                <ChevronDown className="w-3 h-3 text-neutral-500" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 z-popup bg-popover">
              <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Communication
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={() => window.open('/whatsapp-hub', '_blank')} className="gap-2 cursor-pointer">
                <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>WhatsApp Hub</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => window.open('/chat-hub', '_blank')} className="gap-2 cursor-pointer">
                <MessageSquare className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Team Chat</span>
              </DropdownMenuItem>

              {!isList && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Clinic Desk
                  </DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => setWaitlistOpen(true)} className="gap-2 cursor-pointer">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span className="flex-1">Waitlist</span>
                    <span className="text-xs font-medium text-muted-foreground">{waitlistCount}</span>
                  </DropdownMenuItem>
                  {clinicId && (
                    <DropdownMenuItem
                      onClick={() => window.open(`/clinic-admin/waiting-room?clinic=${clinicId}`, '_blank', 'noopener')}
                      className="gap-2 cursor-pointer"
                    >
                      <MonitorPlay className="w-4 h-4 text-primary" />
                      <span>Waiting Room Display</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={onLegendsToggle} className="gap-2 cursor-pointer">
                    <Info className="w-4 h-4 text-muted-foreground" />
                    <span className="flex-1">Status Legends</span>
                    {legendsOpen && <Check className="w-3.5 h-3.5 text-primary" />}
                  </DropdownMenuItem>
                </>
              )}

              {!isList && layoutMode && onLayoutModeChange && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Calendar Layout
                  </DropdownMenuLabel>
                  {LAYOUT_OPTIONS.map(({ mode, label, Icon }) => (
                    <DropdownMenuItem
                      key={mode}
                      onClick={() => onLayoutModeChange(mode)}
                      className="gap-2 cursor-pointer"
                    >
                      <Icon className="w-4 h-4" />
                      <span className="flex-1">{label}</span>
                      {mode === layoutMode && <Check className="w-3.5 h-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={(e) => {
                      e.preventDefault();
                      toggleAutoAdjust();
                    }}
                    className="gap-2 cursor-pointer"
                    title="Widen doctor columns automatically when bookings overlap"
                  >
                    <span className="flex-1">Auto Adjust columns</span>
                    <Switch checked={autoAdjust} className="pointer-events-none scale-75" />
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Walk-in */}
          <Button
            onClick={onQuickBook}
            size="sm"
            variant="outline"
            type="button"
            className="gap-1.5 h-8 px-2.5 rounded-lg text-xs border-neutral-300 text-neutral-900 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 font-medium ml-0.5"
          >
            <UserPlus size={13} /> Walk-in
          </Button>

          {/* Quick Book — Primary Action */}
          <Button
            onClick={onQuickBook}
            size="sm"
            type="button"
            className="gap-1.5 h-8 px-3.5 rounded-lg shadow-sm relative z-[60] pointer-events-auto text-xs font-semibold bg-neutral-950 hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-white"
          >
            <Plus size={14} /> Quick Book
          </Button>
        </div>
      </div>

      {/* Waitlist Management & Smart Dispatch Modal */}
      <WaitlistManagementDialog
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        clinicId={clinicId}
        branchId={branchId}
      />
    </HeaderActionsContainer>
  );
};

export default CalendarHeaderActions;
