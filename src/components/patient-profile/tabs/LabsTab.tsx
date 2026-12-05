import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FlaskConical, FileText, Plus, Clock, Loader2, CheckCircle2, XCircle, FlaskRound, AlertTriangle, Search, X, Upload } from 'lucide-react';
import { format, differenceInCalendarDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { useClinic } from '@/hooks/useClinic';

type StatusFilter = 'all' | 'pending' | 'collected' | 'in_progress' | 'completed' | 'abnormal' | 'cancelled';

type LabStatus = 'pending' | 'collected' | 'in_progress' | 'completed' | 'cancelled';

const STATUS_META: Record<string, { label: string; icon: any; iconClass: string; badgeClass: string; pendingMsg: string; pendingPillClass: string }> = {
  pending: {
    label: 'Pending',
    icon: Clock,
    iconClass: 'text-muted-foreground',
    badgeClass: 'bg-muted text-muted-foreground border-border',
    pendingMsg: 'Awaiting sample collection',
    pendingPillClass: 'bg-muted text-muted-foreground border-border',
  },
  collected: {
    label: 'Collected',
    icon: FlaskRound,
    iconClass: 'text-category-cosmetic',
    badgeClass: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/20',
    pendingMsg: 'Sample collected · awaiting lab',
    pendingPillClass: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/20',
  },
  in_progress: {
    label: 'In Progress',
    icon: Loader2,
    iconClass: 'text-scoring-average animate-spin',
    badgeClass: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
    pendingMsg: 'Sample being processed at lab',
    pendingPillClass: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  },
  completed: {
    label: 'Completed',
    icon: CheckCircle2,
    iconClass: 'text-scoring-excellent',
    badgeClass: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20',
    pendingMsg: 'Result entry pending — awaiting technician',
    pendingPillClass: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  },
  cancelled: {
    label: 'Cancelled',
    icon: XCircle,
    iconClass: 'text-muted-foreground',
    badgeClass: 'bg-muted text-muted-foreground border-border',
    pendingMsg: 'Order cancelled',
    pendingPillClass: 'bg-muted text-muted-foreground border-border',
  },
};

const getMeta = (status?: string) => STATUS_META[status || 'pending'] || STATUS_META.pending;
import EntityDetailSheet from '../EntityDetailSheet';
import { LabOrderDialog } from '@/doctor/components/lab/LabOrderDialog';
import { LabOrderDetailDialog } from '@/clinic-admin/components/LabOrderDetailDialog';

interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const LabsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [resultOrder, setResultOrder] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const queryClient = useQueryClient();

  const { data: orders, isLoading, error } = useQuery({
    queryKey: ['patient-lab-orders', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: ordersData, error: ordersError } = await supabase
        .from('lab_test_orders')
        .select('id, clinic_id, patient_id, created_at, order_number, test_name, status, ordered_at, completed_at, priority, test_category, clinical_notes')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .order('ordered_at', { ascending: false });
      if (ordersError) throw ordersError;
      const list = (ordersData as any[]) || [];
      const completedIds = list.filter(o => o.status === 'completed').map(o => o.id);
      let resultsById: Record<string, any> = {};
      if (completedIds.length > 0) {
        const { data: results } = await supabase
          .from('lab_test_results')
          .select('order_id, result_value, result_numeric, unit, normal_range, is_abnormal, interpretation, attachment_urls')
          .in('order_id', completedIds);
        (results || []).forEach((r: any) => { resultsById[r.order_id] = r; });
      }
      return list.map(o => ({ ...o, status: o.status === 'sample_collected' ? 'collected' : o.status, result: resultsById[o.id] }));
    },
  });

  const { data: ctx } = useQuery({
    queryKey: ['lab-order-context', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const { data: { user } } = await supabase.auth.getUser();
      const { data: patient } = await supabase
        .from('clinic_patient_relationships')
        .select('clinic_id, branch_id')
        .eq('clinic_id', clinicId)
        .eq('patient_id', patientId)
        .is('deleted_at', null)
        .maybeSingle();
      return {
        doctorId: user?.id ?? '',
        clinicId: (patient as any)?.clinic_id ?? undefined,
        branchId: (patient as any)?.branch_id ?? undefined,
      };
    },
  });

  const canOrder = !!ctx?.doctorId && !!ctx?.clinicId;

  useEffect(() => {
    if (!patientId || !clinicId) return;
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['patient-lab-orders', patientId] });
    const channel = supabase
      .channel(`labs:${clinicId}:${patientId}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'lab_test_orders', filter: `patient_id=eq.${patientId}` }, invalidate)
      .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'lab_test_results' }, invalidate)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [patientId, clinicId, queryClient]);


  const isAbnormal = (o: any) => o.status === 'completed' && o.result?.is_abnormal === true;

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: 0, pending: 0, collected: 0, in_progress: 0, completed: 0, abnormal: 0, cancelled: 0 };
    (orders || []).forEach((o: any) => {
      c.all += 1;
      const k = (o.status || 'pending') as StatusFilter;
      if (k in c) c[k] += 1;
      if (isAbnormal(o)) c.abnormal += 1;
    });
    return c;
  }, [orders]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (orders || []).forEach((o: any) => { if (o.test_category) set.add(o.test_category); });
    return Array.from(set).sort();
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (orders || []).filter((o: any) => {
      if (statusFilter === 'abnormal' && !isAbnormal(o)) return false;
      if (statusFilter !== 'all' && statusFilter !== 'abnormal' && (o.status || 'pending') !== statusFilter) return false;
      if (categoryFilter !== 'all' && o.test_category !== categoryFilter) return false;
      if (q) {
        const hay = [o.test_name, o.order_number, o.test_category, o.result?.interpretation].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, categoryFilter]);

  const filtersActive = !!search || statusFilter !== 'all' || categoryFilter !== 'all';
  const clearFilters = () => { setSearch(''); setStatusFilter('all'); setCategoryFilter('all'); };

  const STATUS_CHIPS: { key: StatusFilter; label: string; activeClass: string }[] = [
    { key: 'all', label: 'All', activeClass: 'bg-foreground text-background border-foreground' },
    { key: 'pending', label: 'Pending', activeClass: 'bg-muted text-foreground border-border' },
    { key: 'collected', label: 'Collected', activeClass: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/30' },
    { key: 'in_progress', label: 'In Progress', activeClass: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30' },
    { key: 'completed', label: 'Completed', activeClass: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' },
    { key: 'abnormal', label: 'Abnormal', activeClass: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30' },
    { key: 'cancelled', label: 'Cancelled', activeClass: 'bg-muted text-muted-foreground border-border' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-category-cosmetic" /> Labs
        </h3>
        <Button size="sm" onClick={() => setOrderOpen(true)} disabled={!canOrder}>
          <Plus className="h-4 w-4 mr-1.5" />
          New Lab Order
        </Button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { l: 'Total orders', v: counts.all, cls: '' , f: 'all' },
          { l: 'Awaiting results', v: counts.pending + counts.collected + counts.in_progress, cls: '', f: 'pending' },
          { l: 'Completed', v: counts.completed, cls: '', f: 'completed' },
          { l: 'Abnormal', v: counts.abnormal, cls: counts.abnormal > 0 ? 'text-destructive' : '', f: 'abnormal' },
        ].map((m) => (
          <button key={m.l} type="button" onClick={() => setStatusFilter(m.f as StatusFilter)}
            className={cn('rounded-2xl border bg-card p-4 text-left transition-colors hover:bg-muted/40', m.f === 'abnormal' && counts.abnormal > 0 ? 'border-destructive/40' : 'border-border')}>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              {m.f === 'abnormal' && counts.abnormal > 0 && <AlertTriangle className="h-3 w-3 text-destructive" />}{m.l}
            </p>
            <p className={cn('text-xl font-bold', m.cls)}>{m.v}</p>
          </button>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Lab Orders & Results</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Loading…</p>
          ) : error ? (
            <p className="text-sm text-scoring-poor py-4 text-center">Failed to load lab orders: {(error as any)?.message || 'Unknown error'}</p>
          ) : !orders || orders.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground mt-2">No lab orders yet</p>
              <p className="text-xs text-muted-foreground/70">Order tests to track results here.</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-4"
                onClick={() => setOrderOpen(true)}
                disabled={!canOrder}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Create First Lab Order
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search test, order #, category…"
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  {categories.length > 1 && (
                    <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                      <SelectTrigger className="h-8 w-[160px] text-xs">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All categories</SelectItem>
                        {categories.map(c => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {STATUS_CHIPS.filter(c => c.key === 'all' || counts[c.key] > 0).map(chip => {
                    const active = statusFilter === chip.key;
                    return (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setStatusFilter(chip.key)}
                        className={cn(
                          'inline-flex items-center gap-1 text-[10px] font-medium border rounded-full px-2 py-0.5 transition-colors',
                          active ? chip.activeClass : 'bg-background text-muted-foreground border-border hover:bg-muted/50'
                        )}
                      >
                        {chip.label}
                        <span className={cn('text-[10px]', active ? 'opacity-80' : 'opacity-60')}>{counts[chip.key]}</span>
                      </button>
                    );
                  })}
                  {filtersActive && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground ml-1"
                    >
                      <X className="h-3 w-3" /> Clear
                    </button>
                  )}
                </div>
              </div>
              {visibleOrders.length === 0 ? (
                <div className="py-8 text-center">
                  <FileText className="h-8 w-8 mx-auto text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground mt-2">No lab orders match your filters</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={clearFilters}>
                    Clear filters
                  </Button>
                </div>
              ) : (
              <div className="space-y-2">
                {visibleOrders.map((o: any) => {
                  const meta = getMeta(o.status);
                  const StatusIcon = meta.icon;
                  const hasResult = !!o.result && (o.result.result_value != null || o.result.result_numeric != null || o.result.attachment_urls?.length > 0);
                  const ageDays = o.ordered_at ? differenceInCalendarDays(new Date(), new Date(o.ordered_at)) : 0;
                  const showAge = o.status !== 'completed' && o.status !== 'cancelled' && ageDays >= 1;
                  const isCancelled = o.status === 'cancelled';
                  return (
                    <div
                      key={o.id}
                      onClick={() => setDetail(o)}
                      className="flex items-start justify-between gap-3 py-2.5 border-b border-border last:border-0 cursor-pointer hover:bg-muted/30 -mx-2 px-2 rounded"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <StatusIcon className={cn('h-4 w-4 mt-0.5 shrink-0', meta.iconClass)} />
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-sm font-medium truncate', isCancelled && 'line-through text-muted-foreground')}>
                            {o.test_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {o.order_number ? `${o.order_number} · ` : ''}
                            Ordered {o.ordered_at ? format(new Date(o.ordered_at), 'dd MMM yyyy') : '—'}
                            {o.completed_at && ` · Completed ${format(new Date(o.completed_at), 'dd MMM yyyy')}`}
                            {o.test_category && ` · ${o.test_category}`}
                            {showAge && ` · ${ageDays} day${ageDays === 1 ? '' : 's'} since order`}
                          </p>
                          {hasResult ? (
                            <p className="text-[11px] mt-1 flex items-center gap-1.5 flex-wrap">
                              <span className={cn('font-medium', o.result.is_abnormal ? 'text-scoring-poor' : 'text-scoring-excellent')}>
                                {o.result.result_value ?? o.result.result_numeric ?? `${o.result.attachment_urls.length} report file(s)`}{o.result.unit ? ` ${o.result.unit}` : ''}
                              </span>
                              {o.result.normal_range && <span className="text-muted-foreground">· Ref: {o.result.normal_range}</span>}
                              {o.result.is_abnormal && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-scoring-poor bg-scoring-poor/10 border border-scoring-poor/20 rounded px-1.5 py-0.5">
                                  <AlertTriangle className="h-2.5 w-2.5" /> Abnormal
                                </span>
                              )}
                            </p>
                          ) : (
                            <span className={cn('inline-flex items-center gap-1 mt-1 text-[10px] font-medium border rounded-full px-2 py-0.5', meta.pendingPillClass)}>
                              <StatusIcon className={cn('h-3 w-3', o.status === 'in_progress' && 'animate-spin')} />
                              {meta.pendingMsg}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isCancelled && <Button variant="outline" size="icon-sm" aria-label={`Enter or upload results for ${o.test_name}`} title="Enter / upload results" onClick={(event) => {
                          event.stopPropagation();
                          setResultOrder({ ...o, status: o.status === 'collected' ? 'sample_collected' : o.status });
                        }}><Upload className="h-3.5 w-3.5" /></Button>}
                        {o.priority && o.priority !== 'routine' && o.priority !== 'normal' && (
                          <Badge className="text-[10px] capitalize bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20">
                            {o.priority}
                          </Badge>
                        )}
                        <Badge variant="outline" className={cn('text-[10px] capitalize', meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {resultOrder && <LabOrderDetailDialog
        key={resultOrder.id}
        order={resultOrder}
        open
        onOpenChange={(open) => { if (!open) setResultOrder(null); }}
        onUpdated={() => {
          queryClient.invalidateQueries({ queryKey: ['patient-lab-orders', patientId] });
          queryClient.invalidateQueries({ queryKey: ['lab-result', resultOrder.id] });
        }}
      />}

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.test_name || 'Lab Order'}
        subtitle={detail?.ordered_at ? format(new Date(detail.ordered_at), 'dd MMM yyyy') : ''}
        entity={detail}
        type="lab"
      />

      {ctx && canOrder && (
        <LabOrderDialog
          open={orderOpen}
          onOpenChange={setOrderOpen}
          patientId={patientId}
          doctorId={ctx.doctorId}
          clinicId={ctx.clinicId}
          branchId={ctx.branchId}
          onOrderCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['patient-lab-orders', patientId] });
            setOrderOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default LabsTab;
