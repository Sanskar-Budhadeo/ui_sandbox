import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Download, Flame, Clock, Users, AlertTriangle, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';
import { format, subDays, startOfMonth, endOfMonth, getDay, getHours, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';

type DateRange = 'week' | 'month' | 'quarter';
type ViewMode = 'appointments' | 'waitTime' | 'noShows';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 10 }, (_, i) => i + 9); // 9 AM to 6 PM

interface HeatmapCell {
  day: number;
  hour: number;
  value: number;
  count: number;
}

export default function PeakHoursHeatmap() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [dateRange, setDateRange] = useState<DateRange>('month');
  const [viewMode, setViewMode] = useState<ViewMode>('appointments');

  const getDateRange = () => {
    const now = new Date();
    switch (dateRange) {
      case 'week':
        return { start: subDays(now, 7), end: now };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'quarter':
        return { start: subDays(now, 90), end: now };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const { data: appointmentData, isLoading } = useQuery({
    queryKey: ['peak-hours-heatmap', clinic?.id, dateRange],
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { start, end } = getDateRange();

      const { data: appointments } = await supabase
        .from('appointments')
        .select('appointment_date, status, checked_in_at, service_started_at')
        .eq('clinic_id', clinic.id)
        .gte('appointment_date', start.toISOString())
        .lte('appointment_date', end.toISOString());

      const { data: tokens } = await supabase
        .from('clinic_tokens')
        .select('created_at, called_at, consultation_started_at, status, token_date')
        .eq('clinic_id', clinic.id)
        .gte('token_date', format(start, 'yyyy-MM-dd'))
        .lte('token_date', format(end, 'yyyy-MM-dd'));

      return { appointments: appointments || [], tokens: tokens || [] };
    },
    enabled: !!clinic?.id
  });

  const heatmapData = useMemo(() => {
    if (!appointmentData || Array.isArray(appointmentData)) return [];

    const matrix: HeatmapCell[][] = DAYS.map((_, dayIndex) => 
      HOURS.map(hour => ({ day: dayIndex, hour, value: 0, count: 0 }))
    );

    if (viewMode === 'appointments') {
      appointmentData.appointments?.forEach(apt => {
        const date = parseISO(apt.appointment_date);
        const day = getDay(date);
        const hour = getHours(date);
        if (hour >= 9 && hour < 19) {
          const hourIndex = hour - 9;
          matrix[day][hourIndex].count++;
          matrix[day][hourIndex].value = matrix[day][hourIndex].count;
        }
      });

      appointmentData.tokens?.forEach(token => {
        const date = parseISO(token.created_at);
        const day = getDay(date);
        const hour = getHours(date);
        if (hour >= 9 && hour < 19) {
          const hourIndex = hour - 9;
          matrix[day][hourIndex].count++;
          matrix[day][hourIndex].value = matrix[day][hourIndex].count;
        }
      });
    } else if (viewMode === 'waitTime') {
      appointmentData.tokens?.forEach(token => {
        if (token.created_at && token.consultation_started_at) {
          const date = parseISO(token.created_at);
          const day = getDay(date);
          const hour = getHours(date);
          if (hour >= 9 && hour < 19) {
            const hourIndex = hour - 9;
            const waitTime = (new Date(token.consultation_started_at).getTime() - 
                            new Date(token.created_at).getTime()) / 60000;
            matrix[day][hourIndex].count++;
            matrix[day][hourIndex].value = 
              (matrix[day][hourIndex].value * (matrix[day][hourIndex].count - 1) + waitTime) / 
              matrix[day][hourIndex].count;
          }
        }
      });
    } else if (viewMode === 'noShows') {
      appointmentData.appointments?.forEach(apt => {
        if (apt.status === 'no_show' || apt.status === 'cancelled') {
          const date = parseISO(apt.appointment_date);
          const day = getDay(date);
          const hour = getHours(date);
          if (hour >= 9 && hour < 19) {
            const hourIndex = hour - 9;
            matrix[day][hourIndex].count++;
            matrix[day][hourIndex].value = matrix[day][hourIndex].count;
          }
        }
      });
    }

    return matrix;
  }, [appointmentData, viewMode]);

  const getMaxValue = () => {
    let max = 0;
    heatmapData.forEach(row => {
      row.forEach(cell => {
        if (cell.value > max) max = cell.value;
      });
    });
    return max || 1;
  };

  const getCellColor = (value: number, maxValue: number) => {
    const intensity = value / maxValue;
    if (intensity === 0) return 'bg-muted';
    if (intensity <= 0.25) return 'bg-green-200 dark:bg-green-900';
    if (intensity <= 0.5) return 'bg-yellow-300 dark:bg-yellow-800';
    if (intensity <= 0.75) return 'bg-orange-400 dark:bg-orange-700';
    return 'bg-red-500 dark:bg-red-600';
  };

  const getCellLabel = (value: number) => {
    if (viewMode === 'waitTime') return `${value.toFixed(0)} min`;
    return value.toString();
  };

  const maxValue = getMaxValue();
  const peakSlots = heatmapData.flatMap((row, dayIndex) =>
    row.filter(cell => cell.value >= maxValue * 0.75)
      .map(cell => ({ day: DAYS[dayIndex], hour: cell.hour, value: cell.value }))
  ).slice(0, 5);

  const exportToCSV = async () => {
    const XLSX = await import('xlsx');
    const headers = ['Day', ...HOURS.map(h => `${h}:00`)];
    const rows = DAYS.map((day, dayIndex) => [
      day,
      ...(heatmapData[dayIndex]?.map(cell => Number(cell.value.toFixed(viewMode === 'waitTime' ? 1 : 0))) || [])
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, viewMode === 'noShows' ? 'No-Shows' : viewMode === 'waitTime' ? 'Wait Time' : 'Appointments');
    XLSX.writeFile(wb, `peak-hours-${viewMode}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-3">
        <Select value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="appointments">Appointments</SelectItem>
            <SelectItem value="waitTime">Wait Time</SelectItem>
            <SelectItem value="noShows">No-Shows</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="quarter">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={exportToCSV} variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Export Excel
        </Button>
      </div>
    );
    return () => clearActions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setActions, clearActions, viewMode, dateRange, heatmapData]);

  return (
    <div className="space-y-6">

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total Appointments', value: heatmapData.flat().reduce((s, c) => s + c.count, 0), sub: 'In selected period', icon: Users, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Peak Hour', value: peakSlots[0] ? `${peakSlots[0].day} ${peakSlots[0].hour}:00` : 'N/A', sub: 'Busiest time slot', icon: Flame, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
          { label: 'Peak Slots', value: peakSlots.length, sub: 'Above 75% capacity', icon: Calendar, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Legend */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">Intensity:</span>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-muted" />
                <span className="text-xs">Low</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-green-200 dark:bg-green-900" />
                <span className="text-xs">25%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-yellow-300 dark:bg-yellow-800" />
                <span className="text-xs">50%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-orange-400 dark:bg-orange-700" />
                <span className="text-xs">75%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-red-500 dark:bg-red-600" />
                <span className="text-xs">Peak</span>
              </div>
            </div>
            <Badge variant="secondary">
              {viewMode === 'appointments' && 'Patient Count'}
              {viewMode === 'waitTime' && 'Avg Wait (min)'}
              {viewMode === 'noShows' && 'No-Show Count'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            Weekly Heatmap
          </CardTitle>
          <CardDescription>
            Click on a cell to see detailed information
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              Loading heatmap data...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[800px]">
                {/* Hours Header */}
                <div className="flex gap-1 mb-2">
                  <div className="w-12" />
                  {HOURS.map(hour => (
                    <div key={hour} className="flex-1 text-center text-xs text-muted-foreground">
                      {hour}:00
                    </div>
                  ))}
                </div>

                {/* Heatmap Grid */}
                {DAYS.map((day, dayIndex) => (
                  <div key={day} className="flex gap-1 mb-1">
                    <div className="w-12 flex items-center text-sm font-medium text-muted-foreground">
                      {day}
                    </div>
                    {heatmapData[dayIndex]?.map((cell, hourIndex) => (
                      <div
                        key={`${dayIndex}-${hourIndex}`}
                        className={cn(
                          "flex-1 h-12 rounded flex items-center justify-center text-xs font-medium transition-all hover:ring-2 hover:ring-primary cursor-pointer",
                          getCellColor(cell.value, maxValue),
                          cell.value > maxValue * 0.5 ? 'text-white' : 'text-foreground'
                        )}
                        title={`${day} ${HOURS[hourIndex]}:00 - ${getCellLabel(cell.value)}`}
                      >
                        {cell.value > 0 ? getCellLabel(cell.value) : ''}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Peak Slots
            </CardTitle>
            <CardDescription>Busiest time slots that may need additional staff</CardDescription>
          </CardHeader>
          <CardContent>
            {peakSlots.length === 0 ? (
              <p className="text-muted-foreground">No significant peak times identified</p>
            ) : (
              <div className="space-y-3">
                {peakSlots.map((slot, index) => (
                  <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-red-500 flex items-center justify-center text-white text-sm font-bold">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-medium">{slot.day} at {slot.hour}:00</p>
                        <p className="text-sm text-muted-foreground">
                          {viewMode === 'appointments' && `${slot.value} patients`}
                          {viewMode === 'waitTime' && `${slot.value.toFixed(0)} min avg wait`}
                          {viewMode === 'noShows' && `${slot.value} no-shows`}
                        </p>
                      </div>
                    </div>
                    <Badge variant="destructive">Peak</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-info" />
              Recommendations
            </CardTitle>
            <CardDescription>Suggestions based on traffic patterns</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {peakSlots.length > 0 && (
              <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
                <p className="text-sm">
                  <span className="font-medium">⚠️ High Traffic:</span> Consider adding 
                  additional staff during {peakSlots[0]?.day} {peakSlots[0]?.hour}:00 slots.
                </p>
              </div>
            )}
            <div className="p-3 rounded-lg bg-muted">
              <p className="text-sm">
                <span className="font-medium">💡 Tip:</span> Schedule complex procedures 
                during low-traffic periods (green cells) to reduce wait times.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted">
              <p className="text-sm">
                <span className="font-medium">📊 Analysis:</span> Use the "Wait Time" 
                view to identify bottlenecks and the "No-Shows" view to optimize overbooking.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
