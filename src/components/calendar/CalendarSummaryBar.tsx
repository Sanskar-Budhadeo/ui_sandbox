import React, { useMemo } from 'react';
import {
  Users,
  CalendarCheck,
  Clock,
  IndianRupee,
  CheckCircle2,
  PlayCircle,
  CalendarClock,
  XCircle,
  UserX,
  Wallet,
  Gift,
  Award,
  Package,
  Banknote,
  CreditCard,
  Globe,
  AlertCircle,
  ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from './types';
import { useCalendarSummary } from './hooks/useCalendarSummary';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';

interface CalendarSummaryBarProps {
  appointments: SchedulerAppointment[];
  totalSlots: number;
  slotInterval?: number;
  selectedDate: Date;
  branchId?: string;
  clinicId?: string;
}

interface Tile {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color?: string;
  raw?: number;
}

export const CalendarSummaryBar: React.FC<CalendarSummaryBarProps> = ({
  appointments,
  totalSlots,
  slotInterval = 15,
  selectedDate,
  branchId,
  clinicId,
}) => {
  const summary = useCalendarSummary({ date: selectedDate, branchId, clinicId });

  const groups = useMemo(() => {
    const active = appointments.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'blocked'
    );

    const uniqueGuests = new Set(active.filter((a) => a.patientId).map((a) => a.patientId)).size;

    const countBy = (statuses: string[]) =>
      appointments.filter((a) => statuses.includes(a.status)).length;

    const completed = countBy(['completed']);
    const upcoming = countBy(['booked', 'scheduled']);
    const ongoing = countBy([
      'checked_in', 'ai_scan', 'scan_done', 'scan_completed',
      'in_progress', 'pay_pending', 'amended',
    ]);
    const noShow = countBy(['no_show']);
    const cancelled = countBy(['cancelled']);

    const occupiedSlots = appointments
      .filter((a) => a.status !== 'cancelled')
      .reduce((sum, a) => sum + Math.ceil((a.durationMinutes || slotInterval) / slotInterval), 0);
    const openSlots = Math.max(0, totalSlots - occupiedSlots);

    const membershipCount = active.filter((a) => a.hasActiveMembership).length;
    const packageCount = active.filter((a) => a.activePackage).length;

    const fmt = (n: number) => `₹${n.toLocaleString()}`;

    const bookings: Tile[] = [
      { icon: CalendarCheck, label: 'Total', value: active.length, raw: active.length, color: 'text-primary' },
      { icon: CheckCircle2, label: 'Completed', value: completed, raw: completed, color: 'text-scoring-excellent' },
      { icon: CalendarClock, label: 'Upcoming', value: upcoming, raw: upcoming, color: 'text-scoring-average' },
      { icon: PlayCircle, label: 'Ongoing', value: ongoing, raw: ongoing, color: 'text-category-cosmetic' },
      { icon: UserX, label: 'No-show', value: noShow, raw: noShow, color: 'text-scoring-poor' },
      { icon: XCircle, label: 'Cancelled', value: cancelled, raw: cancelled, color: 'text-muted-foreground' },
    ];

    const sales: Tile[] = [
      { icon: IndianRupee, label: 'Total Sales', value: fmt(summary.totalSales), raw: summary.totalSales, color: 'text-scoring-excellent' },
      { icon: IndianRupee, label: 'Services', value: fmt(summary.servicesAmount), raw: summary.servicesAmount, color: 'text-category-skin' },
      { icon: Package, label: 'Products', value: fmt(summary.productsAmount), raw: summary.productsAmount },
      { icon: Award, label: 'Memberships', value: membershipCount, raw: membershipCount, color: 'text-category-medicine' },
      { icon: Package, label: 'Packages', value: packageCount, raw: packageCount, color: 'text-category-hair' },
      { icon: Gift, label: 'Gift Cards', value: summary.giftCards, raw: summary.giftCards },
      { icon: Gift, label: 'Vouchers', value: summary.vouchers, raw: summary.vouchers },
    ];

    const payments: Tile[] = [
      { icon: Banknote, label: 'Cash', value: fmt(summary.cash), raw: summary.cash },
      { icon: CreditCard, label: 'Card', value: fmt(summary.card), raw: summary.card },
      { icon: Globe, label: 'Online', value: fmt(summary.online), raw: summary.online },
      { icon: Wallet, label: 'Wallet', value: fmt(summary.wallet), raw: summary.wallet },
      { icon: Banknote, label: 'Petty', value: fmt(summary.petty), raw: summary.petty },
      { icon: AlertCircle, label: 'Due', value: fmt(summary.due), raw: summary.due, color: 'text-scoring-poor' },
    ];

    const redemption: Tile[] = [
      { icon: Award, label: 'Loyalty', value: summary.loyaltyRedeemed, raw: summary.loyaltyRedeemed },
      { icon: Wallet, label: 'Wallet Debit', value: fmt(summary.walletDebited), raw: summary.walletDebited },
      { icon: Package, label: 'Pkg Sessions', value: summary.packageSessionsUsed, raw: summary.packageSessionsUsed },
      { icon: Award, label: 'Membership Use', value: summary.membershipUses, raw: summary.membershipUses },
    ];

    const other: Tile[] = [
      { icon: Users, label: 'Guests', value: uniqueGuests, raw: uniqueGuests, color: 'text-category-cosmetic' },
      { icon: Clock, label: 'Open Slots', value: openSlots, raw: openSlots, color: 'text-scoring-average' },
      { icon: IndianRupee, label: 'Expenses', value: fmt(summary.expenses), raw: summary.expenses },
    ];

    return { bookings, sales, payments, redemption, other };
  }, [appointments, totalSlots, slotInterval, summary]);

  const primaryBookings = groups.bookings.filter(
    (t) => ['Total', 'Completed', 'Upcoming', 'Ongoing'].includes(t.label) || (t.raw ?? 0) > 0
  );
  const primarySales = groups.sales.filter(
    (t) => ['Total Sales', 'Services'].includes(t.label) || (t.raw ?? 0) > 0
  );

  const renderTile = (tile: Tile, compact = false) => {
    const isZero = tile.raw === 0 || tile.value === 0 || tile.value === '₹0';
    return (
      <div
        key={tile.label}
        className={cn(
          'flex items-center gap-1.5 rounded-md bg-neutral-50 dark:bg-muted/40 border border-neutral-200/80 dark:border-transparent whitespace-nowrap',
          compact ? 'px-2 py-0.5' : 'px-2.5 py-1',
          isZero && 'opacity-55'
        )}
        title={`${tile.label}: ${tile.value}`}
      >
        <tile.icon className={cn('w-3.5 h-3.5 shrink-0', tile.color || 'text-[#5C665F] dark:text-muted-foreground')} />
        <span className="text-[11px] text-[#5C665F] dark:text-muted-foreground">{tile.label}:</span>
        <span className="text-xs font-semibold text-[#1A241E] dark:text-foreground tabular-nums">{tile.value}</span>
      </div>
    );
  };

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 md:px-4 py-2 bg-white dark:bg-card/70 border-t border-neutral-200 dark:border-border text-xs transition-opacity shrink-0',
        summary.loading && 'opacity-70'
      )}
    >
      {/* Bookings + Sales Summary (wraps cleanly, no forced horizontal scrollbar) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-0.5">
            Bookings
          </span>
          {primaryBookings.map((t) => renderTile(t, true))}
        </div>

        <div className="hidden xl:block w-px h-4 bg-neutral-200 dark:bg-border" />

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-0.5">
            Sales
          </span>
          {primarySales.map((t) => renderTile(t, true))}
        </div>
      </div>

      {/* Right: Full Breakdown Popover + Live Status */}
      <div className="flex items-center gap-2.5 ml-auto shrink-0">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" type="button" className="h-6 px-2 text-[11px] gap-1 rounded-full text-muted-foreground hover:text-foreground">
              <span>Breakdown</span>
              <ChevronUp className="w-3 h-3" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" side="top" className="w-[340px] sm:w-[440px] p-3 z-popup bg-popover space-y-3">
            {[
              { title: 'Bookings', tiles: groups.bookings },
              { title: 'Sales', tiles: groups.sales },
              { title: 'Payments', tiles: groups.payments },
              { title: 'Redemption', tiles: groups.redemption },
              { title: 'Other', tiles: groups.other },
            ].map((section) => (
              <div key={section.title} className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {section.title}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {section.tiles.map((t) => renderTile(t, false))}
                </div>
              </div>
            ))}
          </PopoverContent>
        </Popover>

        <div
          className="flex items-center gap-1.5 text-[11px]"
          title={summary.error || (summary.loading ? 'Loading summary…' : 'Live data')}
        >
          {summary.error ? (
            <>
              <div className="w-2 h-2 rounded-full bg-scoring-poor" />
              <span className="text-scoring-poor">Error</span>
            </>
          ) : summary.loading ? (
            <>
              <div className="w-2 h-2 rounded-full bg-scoring-average animate-pulse" />
              <span className="text-muted-foreground">Loading…</span>
            </>
          ) : (
            <>
              <div className="w-2 h-2 rounded-full bg-scoring-excellent animate-pulse" />
              <span className="text-muted-foreground">Live</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
