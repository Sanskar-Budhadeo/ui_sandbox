import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { appointmentRangeBounds, localAppointmentDay } from '@/lib/calendar/localAppointmentDay';
import { DateRange } from 'react-day-picker';
import { supabase } from '@/integrations/supabase/client';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CalendarRange, ChevronRight, X } from 'lucide-react';


interface RangeAppointment {
  id: string;
  appointment_date: string;
  status: string;
  appointment_type: string | null;
  patient_id: string | null;
  doctor_id: string | null;
}

interface MultiDateAppointmentSearchProps {
  clinicId?: string;
  branchId?: string;
  doctorId?: string;
  /** Called when a result is clicked so the calendar can jump to that day */
  onSelectDate: (date: Date) => void;
  /** Start expanded (clinic admin page keeps it always visible) */
  defaultOpen?: boolean;
  className?: string;
}

export const MultiDateAppointmentSearch: React.FC<MultiDateAppointmentSearchProps> = ({
  clinicId,
  branchId,
  doctorId,
  onSelectDate,
  defaultOpen = false,
  className,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [range, setRange] = useState<DateRange | undefined>();
  const [appts, setAppts] = useState<RangeAppointment[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!range?.from || !clinicId) {
      setAppts([]);
      setNames({});
      setLoading(false);
      return;
    }
    let cancelled = false;
    const { from, until } = appointmentRangeBounds(range.from, range.to);
    setAppts([]);
    setNames({});
    setLoading(true);

    (async () => {
      let q = supabase
        .from('appointments')
        .select('id, appointment_date, status, appointment_type, patient_id, doctor_id')
        .eq('clinic_id', clinicId)
        .gte('appointment_date', from)
        .lt('appointment_date', until)
        .order('appointment_date', { ascending: true })
        .limit(500);

      if (clinicId) q = q.eq('clinic_id', clinicId);
      if (doctorId) q = q.eq('doctor_id', doctorId);
      if (branchId && branchId !== 'all') q = q.eq('branch_id', branchId);

      const { data, error } = await q;
      if (cancelled) return;
      const rows = (!error && data ? data : []) as RangeAppointment[];
      setAppts(rows);

      const ids = Array.from(new Set(rows.map(r => r.patient_id).filter(Boolean))) as string[];
      if (ids.length) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', ids);
        if (!cancelled && profs) {
          setNames(Object.fromEntries(profs.map((p: any) => [p.id, p.full_name ?? ''])));
        }
      }
      if (!cancelled) setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [clinicId, branchId, doctorId, range]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return appts;
    return appts.filter(a =>
      (names[a.patient_id ?? ''] ?? '').toLowerCase().includes(q) ||
      (a.appointment_type ?? '').toLowerCase().includes(q) ||
      (a.status ?? '').toLowerCase().includes(q)
    );
  }, [appts, names, query]);

  const grouped = useMemo(() => {
    return filtered.reduce<Record<string, RangeAppointment[]>>((acc, a) => {
      const k = localAppointmentDay(a.appointment_date);
      (acc[k] = acc[k] || []).push(a);
      return acc;
    }, {});
  }, [filtered]);

  return (
    <Popover modal={false} open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          type="button"
          className={cn('h-9 gap-1.5', className)}
        >
          <CalendarRange className="h-4 w-4" />
          <span className="hidden sm:inline text-sm">Multi-date search</span>
          {range?.from && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
              {loading ? '…' : filtered.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,440px)] p-3 space-y-3 z-popup pointer-events-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Search across multiple dates</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker value={range} onChange={setRange} />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by patient, type or status"
            className="h-9 w-full"
          />
          {range?.from && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => { setRange(undefined); setQuery(''); }}
            >
              Clear
            </Button>
          )}
        </div>

        {range?.from && (
          <div className="max-h-[300px] overflow-auto space-y-3">
            {filtered.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground px-1">No appointments in this date range.</p>
            )}
            {Object.entries(grouped).map(([day, items]) => (
              <div key={day}>
                <div className="sticky top-0 bg-popover py-1 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b">
                  {format(parseISO(day), 'EEEE, MMM d, yyyy')} · {items.length}
                </div>
                <div className="space-y-1">
                  {items.map((a) => (
                    <Button
                      variant="outline"
                      key={a.id}
                      onClick={() => {
                        onSelectDate(new Date(a.appointment_date));
                        setRange(undefined);
                        setOpen(false);
                      }}
                      className="w-full flex items-center justify-between text-left px-3 py-2 rounded-md border hover:bg-accent hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-mono w-14 flex-shrink-0">
                          {format(new Date(a.appointment_date), 'h:mm a')}
                        </span>
                        <span className="text-sm truncate max-w-[8rem]">
                          {names[a.patient_id ?? ''] || 'Patient'}
                        </span>
                        <Badge variant="outline" className="text-[10px]">{a.status}</Badge>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default MultiDateAppointmentSearch;

