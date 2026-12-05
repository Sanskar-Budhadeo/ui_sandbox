import React, { useMemo, useState } from 'react';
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
  ChevronDown,
  ChevronRight,
  Wallet,
  Gift,
  Award,
  Package,
  Banknote,
  CreditCard,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from './types';
import { useCalendarSummary } from './hooks/useCalendarSummary';

interface CalendarSummaryBarProps {
  appointments: SchedulerAppointment[];
  totalSlots: number;
  slotInterval?: number;
  selectedDate: Date;
  branchId?: string;
  clinicId?: string;
}

type GroupKey = 'bookings' | 'sales' | 'payments' | 'redemption' | 'other';

const COLLAPSED_KEY = 'calendar.summary.collapsed';

const loadCollapsed = (): Record<GroupKey, boolean> => {
  try {
    const raw = localStorage.getItem(COLLAPSED_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* noop */ }
  return { bookings: false, sales: false, payments: true, redemption: true, other: false };
};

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
  const [collapsed, setCollapsed] = useState<Record<GroupKey, boolean>>(loadCollapsed);
  const summary = useCalendarSummary({ date: selectedDate, branchId, clinicId });

  const toggle = (key: GroupKey) => {
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next)); } catch { /* noop */ }
      return next;
    });
  };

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

    const totalSales = active.reduce((s, a) => s + (a.totalServicePrice || 0), 0);

    const membershipCount = active.filter((a) => a.hasActiveMembership).length;
    const packageCount = active.filter((a) => a.activePackage).length;

    const fmt = (n: number) => `₹${n.toLocaleString()}`;

    const bookings: Tile[] = [
      { icon: CalendarCheck, label: 'Total', value: active.length, color: 'text-primary' },
      { icon: CheckCircle2, label: 'Completed', value: completed, color: 'text-scoring-excellent' },
      { icon: CalendarClock, label: 'Upcoming', value: upcoming, color: 'text-scoring-average' },
      { icon: PlayCircle, label: 'Ongoing', value: ongoing, color: 'text-category-cosmetic' },
      { icon: UserX, label: 'No-show', value: noShow, color: 'text-scoring-poor' },
      { icon: XCircle, label: 'Cancelled', value: cancelled, color: 'text-muted-foreground' },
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
      { icon: Users, label: 'Guests', value: uniqueGuests, color: 'text-category-cosmetic' },
      { icon: Clock, label: 'Open Slots', value: openSlots, color: 'text-scoring-average' },
      { icon: IndianRupee, label: 'Expenses', value: fmt(summary.expenses), raw: summary.expenses },
    ];

    return { bookings, sales, payments, redemption, other };
  }, [appointments, totalSlots, slotInterval, summary]);

  const renderGroup = (key: GroupKey, label: string, tiles: Tile[]) => {
    const isCollapsed = collapsed[key];
    return (
      <div key={key} className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => toggle(key)}
          className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground transition-colors"
        >
          {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {label}
        </button>
        {!isCollapsed && (
          <div className="flex items-center gap-3">
            {tiles.map((tile) => {
              const isZero = tile.raw === 0 || tile.value === 0 || tile.value === '₹0';
              return (
                <div
                  key={tile.label}
                  className={cn(
                    'flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/40',
                    isZero && 'opacity-50'
                  )}
                  title={`${tile.label}: ${tile.value}`}
                >
                  <tile.icon className={cn('w-3.5 h-3.5', tile.color || 'text-muted-foreground')} />
                  <span className="text-xs text-muted-foreground">{tile.label}:</span>
                  <span className="text-xs font-semibold text-foreground">{tile.value}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="w-px h-6 bg-border ml-1" />
      </div>
    );
  };

  return (
    <div className={cn(
      'flex items-center gap-3 px-4 py-2 bg-card/50 border-t border-border overflow-x-auto transition-opacity',
      summary.loading && 'opacity-70'
    )}>
      {renderGroup('bookings', 'Bookings', groups.bookings)}
      {renderGroup('sales', 'Sales', groups.sales)}
      {renderGroup('payments', 'Payments', groups.payments)}
      {renderGroup('redemption', 'Redemption', groups.redemption)}
      {renderGroup('other', 'Other', groups.other)}

      <div
        className="flex items-center gap-2 text-xs ml-auto shrink-0"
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
  );
};
