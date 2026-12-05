import React, { useState, useEffect } from 'react';
import { Plus, ChevronLeft, ChevronRight, Calendar, Filter, Info, FileText, IndianRupee, RotateCcw, UserPlus, Receipt, Syringe, Package, LayoutGrid, Rows3, List, CalendarDays, CalendarRange, Check, Clock, MonitorPlay, MessageCircle, MessageSquare, type LucideIcon } from 'lucide-react';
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
import { LanguageSelector } from '@/components/translation/LanguageSelector';
import { HeaderActionsContainer } from '@/shared/components/layout/HeaderActionsContainer';
import { CalendarPatientSearch } from '@/components/calendar/CalendarPatientSearch';
import { SchedulerAppointment } from '@/components/calendar/types';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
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
  searchQuery = '',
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
      let q = supabase.from('appointment_waitlist').select('id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId as string).in('status', ['waiting', 'offered']);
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

  return (
    <HeaderActionsContainer className="w-full flex-wrap gap-2">
      {/* Global patient search — also live-filters the grid via onTermChange */}
      {!isList && !hideSearch && (
        <CalendarPatientSearch
          appointments={appointments}
          onJumpToAppointment={onJumpToAppointment}
          onTermChange={onSearchChange}
          className="order-1 w-[220px] md:w-[280px] shrink-0"
        />
      )}


      <div className="flex flex-wrap items-center gap-2 min-w-0 w-full">
      {clinicId && <div className="order-4"><LiveWhatsAppInquiries key={clinicId} clinicId={clinicId} /></div>}
      {/* Page view switcher — List vs Calendar (placed at Row 3 left in calendar mode so Row 2 layout stays intact) */}
      {pageView && onPageViewChange && (
        <>
          <div className={cn(isList ? 'order-2' : 'order-[7]', 'bg-muted/60 backdrop-blur-sm p-0.5 rounded-full flex text-xs font-medium shrink-0')}>
            <button
              type="button"
              onClick={() => onPageViewChange('list')}
              className={cn(
                'px-2.5 py-1 rounded-full transition-all duration-200 flex items-center gap-1',
                isList ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <List size={12} /> List
            </button>
            <button
              type="button"
              onClick={() => onPageViewChange('calendar')}
              className={cn(
                'px-2.5 py-1 rounded-full transition-all duration-200 flex items-center gap-1',
                !isList ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <CalendarDays size={12} /> Calendar
            </button>
          </div>
          {isList && <div className="order-2 h-5 w-px bg-border shrink-0" />}
        </>
      )}

        {/* Date + filters group (Providers/Rooms view switcher moved to the end) */}
        {!isList && (
          <div className="order-2 flex items-center gap-2 shrink-0">
            {/* Date Navigation — Glass pill */}
            <div className="flex items-center bg-muted/60 backdrop-blur-sm rounded-full p-0.5 shrink-0">
              <button
                onClick={onPrevDay}
                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-background transition"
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
                      "px-2.5 py-1 font-medium text-xs flex items-center gap-1.5 rounded-full transition cursor-pointer select-none",
                      datePopoverOpen ? "bg-background text-primary shadow-sm" : "hover:bg-background/80 text-foreground"
                    )}
                    title="Click to select date or date range"
                  >
                    <Calendar size={12} className="text-primary shrink-0" />
                    <span className="truncate max-w-[130px] sm:max-w-none">
                      {dateRange?.from && dateRange?.to && format(dateRange.from, 'yyyy-MM-dd') !== format(dateRange.to, 'yyyy-MM-dd')
                        ? `${format(dateRange.from, 'dd MMM')} – ${format(dateRange.to, 'dd MMM')}`
                        : format(selectedDate, 'EEE, dd MMM')}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto p-0 z-popup bg-popover shadow-xl border rounded-xl overflow-hidden pointer-events-auto"
                  align="center"
                  sideOffset={8}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header with Day vs Range mode toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-muted/40 border-b border-border/50 gap-2">
                    <div className="bg-muted p-0.5 rounded-lg flex text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setPickerMode('single')}
                        className={cn(
                          "px-2.5 py-1 rounded-md transition flex items-center gap-1 text-xs",
                          pickerMode === 'single' ? "bg-background text-foreground shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Calendar size={12} /> Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerMode('range')}
                        className={cn(
                          "px-2.5 py-1 rounded-md transition flex items-center gap-1 text-xs",
                          pickerMode === 'range' ? "bg-background text-foreground shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <CalendarRange size={12} /> Date Range
                      </button>
                    </div>

                    {/* Quick Jump Today button */}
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

                  {/* Presets chips */}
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

                  {/* Calendar Body */}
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
                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-background transition"
                title="Next day"
                type="button"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Cluster 3 — Waitlist, Filters and Legend badges */}
        {!isList && (
          <div className="order-4 ml-auto flex items-center gap-1 shrink-0 bg-muted/40 rounded-full p-0.5">
            {/* Smart Waitlist Dispatch Daemon */}
            <Button
              variant="outline"
              size="sm"
              type="button"
              className="gap-1.5 h-8 px-2.5 rounded-full border-transparent bg-transparent text-foreground hover:bg-background relative pointer-events-auto"
              onClick={() => setWaitlistOpen(true)}
              title="Smart Waitlist Dispatch Daemon (SMS / WhatsApp Instant Rebooking)"
            >
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden lg:inline font-medium">Waitlist</span>
              {waitlistCount > 0 ? (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-primary-foreground text-[10px] font-semibold inline-flex items-center justify-center">
                  {waitlistCount > 99 ? '99+' : waitlistCount}
                </span>
              ) : (
                <span className="text-[10px] text-muted-foreground">0</span>
              )}
            </Button>
            {clinicId && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                className="gap-1.5 h-8 px-2.5 rounded-full hover:bg-background"
                onClick={() => window.open(`/clinic-admin/waiting-room?clinic=${clinicId}`, '_blank', 'noopener')}
                title="Open waiting-room display (TV screen) in a new tab"
              >
                <MonitorPlay className="w-3.5 h-3.5 text-primary" />
                <span className="hidden xl:inline font-medium">Display</span>
              </Button>
            )}
            {extraActions}
          </div>
        )}

        {/* Cluster 2 — Day / Week / Providers / Rooms */}
        {!isList && (
          <div className="order-3 flex items-center gap-1 shrink-0">
            <div className="bg-muted/60 p-0.5 rounded-full flex text-xs font-medium" role="group" aria-label="Calendar view">
              {layoutMode && onLayoutModeChange && ([
                { key: 'day', label: 'Day', active: layoutMode === 'vertical_day' || layoutMode === 'horizontal_day', on: () => onLayoutModeChange('vertical_day') },
                { key: 'week', label: 'Week', active: layoutMode === 'vertical_week' || layoutMode === 'horizontal_week', on: () => onLayoutModeChange('vertical_week') },
              ]).map(o => (
                <button key={o.key} type="button" onClick={o.on}
                  className={cn('px-2.5 py-1 rounded-full transition', o.active ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                  {o.label}
                </button>
              ))}
              {layoutMode && onLayoutModeChange && <span className="w-px my-1 bg-border mx-0.5" />}
              {([['by_provider', 'Providers'], ['by_room', 'Rooms']] as const).map(([m, label]) => (
                <button key={m} type="button" onClick={() => onViewModeChange(m as ViewMode)}
                  className={cn('px-2.5 py-1 rounded-full transition', viewMode === m ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                  {label}
                </button>
              ))}
            </div>
            {/* Layout Mode Dropdown */}
            {layoutMode && onLayoutModeChange && (() => {
              const LAYOUT_OPTIONS: { mode: LayoutMode; label: string; Icon: LucideIcon }[] = [
                { mode: 'vertical_day', label: 'Vertical Day', Icon: LayoutGrid },
                { mode: 'horizontal_day', label: 'Horizontal Day', Icon: Rows3 },
                { mode: 'list', label: 'List', Icon: List },
                { mode: 'vertical_week', label: 'Week (Vertical)', Icon: CalendarDays },
                { mode: 'horizontal_week', label: 'Week (Horizontal)', Icon: CalendarRange },
              ];
              const current = LAYOUT_OPTIONS.find(o => o.mode === layoutMode) ?? LAYOUT_OPTIONS[0];
              const CurrentIcon = current.Icon;
              return (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-1.5 h-8 px-2 rounded-full" title="More layouts">
                      <CurrentIcon className="w-3.5 h-3.5" />
                      <span className="sr-only">{current.label}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 z-popup bg-popover">
                    <DropdownMenuLabel>Calendar Layout</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {LAYOUT_OPTIONS.map(({ mode, label, Icon }) => (
                      <DropdownMenuItem key={mode} onClick={() => onLayoutModeChange(mode)} className="gap-2">
                        <Icon className="w-4 h-4" />
                        <span className="flex-1">{label}</span>
                        {mode === layoutMode && <Check className="w-3.5 h-3.5 text-primary" />}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={(e) => { e.preventDefault(); toggleAutoAdjust(); }}
                      className="gap-2"
                      title="Widen doctor columns automatically when bookings overlap"
                    >
                      <span className="flex-1">Auto Adjust columns</span>
                      <Switch checked={autoAdjust} className="pointer-events-none scale-75" />
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })()}
            <Button
              type="button"
              variant={autoAdjust ? 'default' : 'outline'}
              size="sm"
              className="h-8 text-xs rounded-full px-3"
              onClick={toggleAutoAdjust}
              title="Widen doctor columns automatically when bookings overlap"
            >
              Auto Adjust: {autoAdjust ? 'ON' : 'OFF'}
            </Button>
          </div>
        )}

        {/* Action order (per portal rights): Quick Book → Waitlist → Patients →
          Procedures → Sell Package → Invoice → Collect → Refund → Expense */}
        <div className="order-first basis-full flex flex-wrap items-center gap-2 min-w-0">

          {/* Quick Book */}
          <Button
            onClick={onQuickBook}
            size="sm"
            type="button"
            className="gap-1.5 h-8 rounded-full shadow-md relative z-[60] pointer-events-auto"
          >
            <Plus size={14} /> Quick Book
          </Button>

          {/* Walk-in (KAN-54): book a patient who is at the clinic now */}
          <Button
            onClick={onQuickBook}
            size="sm"
            variant="outline"
            type="button"
            className="gap-1.5 h-8 rounded-full"
          >
            <UserPlus size={14} /> Walk-in
          </Button>

          {/* WhatsApp Live Hub - opens communication hub in new tab */}
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => window.open('/whatsapp-hub', '_blank')}
            className="gap-1.5 h-8 px-2.5 rounded-full text-emerald-600 dark:text-emerald-400 border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 font-medium shadow-sm transition-all"
            title="Open WhatsApp Live Chat Hub in a new tab"
          >
            <MessageCircle className="w-3.5 h-3.5 fill-emerald-600/20 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">WhatsApp Hub</span>
            <span className="sm:hidden">WhatsApp</span>
          </Button>

          {/* Medikno Team Chat Hub - opens internal team chat & reminders in new tab */}
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => window.open('/chat-hub', '_blank')}
            className="gap-1.5 h-8 px-2.5 rounded-full text-teal-700 dark:text-teal-300 border-teal-500/40 hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:text-teal-800 font-medium shadow-sm transition-all"
            title="Open Medikno Team Chat & Reminders Hub in a new tab"
          >
            <MessageSquare className="w-3.5 h-3.5 fill-teal-600/20 text-teal-600 dark:text-teal-400" />
            <span className="hidden sm:inline">Team Chat</span>
            <span className="sm:hidden">Chat</span>
          </Button>


          {/* Patients */}
          {onAddPatient ? (
            <Button variant="ghost" size="sm" className="gap-1.5 h-8 px-2 rounded-full" onClick={onAddPatient}>
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Patients</span>
            </Button>
          ) : doctorId && onPatientAdded ? (
            <AddPatientDialog doctorId={doctorId} onPatientAdded={onPatientAdded} />
          ) : null}

          {[
            { label: 'Procedure', Icon: Syringe, onClick: onBookProcedure },
            { label: 'Sell Package', Icon: Package, onClick: onSellPackage },
            { label: 'Invoice', Icon: FileText, onClick: onCreateInvoice },
            { label: 'Collect', Icon: IndianRupee, onClick: onCollectPayment },
            { label: 'Refund', Icon: RotateCcw, onClick: onRefund },
            { label: 'Expense', Icon: Receipt, onClick: onAddExpense },
          ].filter(action => action.onClick).map(({ label, Icon, onClick }) => (
            <Button key={label} variant="outline" size="sm" type="button" className="gap-1.5 h-8 px-2.5" onClick={onClick}>
              <Icon className="w-3.5 h-3.5 text-primary" /> {label}
            </Button>
          ))}

          {!isList && (
            <Button
              variant={filtersOpen ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5 h-8 px-2 rounded-full"
              onClick={onFiltersToggle}
            >
              <Filter className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Filters</span>
              {filterCount > 0 && (
                <Badge variant="secondary" className="ml-0.5 h-4 w-4 p-0 justify-center text-[10px]">
                  {filterCount}
                </Badge>
              )}
            </Button>
          )}

          {/* "+" quick-add menu — opens real portal screens */}
          {quickAddItems && quickAddItems.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1 h-8 px-2 rounded-full" title="Quick add">
                  <Plus className="w-4 h-4" />
                  <span className="hidden lg:inline">New</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 z-popup bg-popover">
                <DropdownMenuLabel>Quick add</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {quickAddItems.map(({ label, description, Icon, onClick }) => (
                  <DropdownMenuItem key={label} onClick={onClick} className="gap-2 items-start">
                    <Icon className="w-4 h-4 mt-0.5 text-primary" />
                    <span className="flex flex-col">
                      <span>{label}</span>
                      {description && <span className="text-xs text-muted-foreground">{description}</span>}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Status filter pills are portaled here by the calendar grid */}
        {!isList && <div id="calendar-status-slot" className="order-[8] ml-auto flex flex-wrap items-center gap-1.5 min-w-0" />}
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
