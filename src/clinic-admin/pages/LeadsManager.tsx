import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format, isToday } from 'date-fns';
import {
  Phone,
  MessageSquare,
  Plug,
  Search,
  UserPlus,
  Inbox,
  CalendarPlus,
  Clock,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Info,
} from 'lucide-react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { leadChannel, LEAD_CHANNELS } from '@/lib/leads/leadChannel';
import { cn } from '@/lib/utils';

const STAGES = [
  {
    key: 'new',
    label: 'New',
    dotClass: 'bg-sky-500',
    emptyTitle: 'No new leads yet',
    emptyHint: 'Connect a lead source or share an enquiry form to capture incoming enquiries.',
  },
  {
    key: 'contacted',
    label: 'Contacted',
    dotClass: 'bg-amber-500',
    emptyTitle: 'No contacted leads',
    emptyHint: 'Move a lead here once staff have called or messaged them.',
  },
  {
    key: 'converted',
    label: 'Converted',
    dotClass: 'bg-[#1B4332]',
    emptyTitle: 'No converted leads',
    emptyHint: 'Use Convert in Enquiry forms → Enquiries to register a lead as a patient.',
  },
  {
    key: 'closed',
    label: 'Closed / Lost',
    dotClass: 'bg-slate-400',
    emptyTitle: 'No closed leads',
    emptyHint: 'Leads marked as closed or lost will appear here.',
  },
];

export default function LeadsManager() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const qc = useQueryClient();
  const [channel, setChannel] = useState('all');
  const [search, setSearch] = useState('');

  const { data: leads = [] } = useQuery({
    queryKey: ['leads-manager', clinicId, selectedBranchId],
    enabled: !!clinicId,
    queryFn: async () => {
      let q = supabase
        .from('patient_enquiries')
        .select('id,full_name,phone,email,source,utm_source,utm_campaign,status,notes,interested_services,form_template_id,created_at,branch_id')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (selectedBranchId && selectedBranchId !== 'all') q = q.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(q, 5000);
      if (error) throw error;
      return data || [];
    },
  });

  useEffect(() => {
    if (!clinicId) return;
    const ch = supabase
      .channel(`leads-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'patient_enquiries', filter: `clinic_id=eq.${clinicId}` },
        () => qc.invalidateQueries({ queryKey: ['leads-manager'] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [clinicId, qc]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const patch: any = { status };
      if (status === 'contacted') patch.first_contact_at = new Date().toISOString();
      const { error } = await supabase.from('patient_enquiries').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads-manager'] }),
    onError: (e: any) => toast.error(e.message),
  });

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: leads.length };
    leads.forEach((l: any) => {
      const k = leadChannel(l);
      c[k] = (c[k] || 0) + 1;
    });
    return c;
  }, [leads]);

  const filtered = leads.filter(
    (l: any) =>
      (channel === 'all' || leadChannel(l) === channel) &&
      (!search || `${l.full_name} ${l.phone} ${l.email ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  );
  const converted = leads.filter((l: any) => l.status === 'converted').length;
  const newToday = leads.filter((l: any) => isToday(new Date(l.created_at))).length;
  const awaitingContact = leads.filter((l: any) => (l.status || 'new') === 'new').length;
  const conversionRate = leads.length ? `${Math.round((converted / leads.length) * 100)}%` : '0%';

  const metrics = [
    { label: 'Total leads', value: leads.length, icon: Inbox, iconBg: 'bg-[#EAF2EE] text-[#1B4332]' },
    { label: 'New today', value: newToday, icon: CalendarPlus, iconBg: 'bg-sky-50 text-sky-700' },
    { label: 'Awaiting contact', value: awaitingContact, icon: Clock, iconBg: 'bg-amber-50 text-amber-700' },
    { label: 'Conversion', value: conversionRate, icon: TrendingUp, iconBg: 'bg-[#EAF2EE] text-[#1B4332]' },
  ];

  return (
    <div className="space-y-4 bg-white dark:bg-background -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-foreground">Leads Manager</h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-muted-foreground mt-0.5">
            All leads from Practo, Google, Facebook, Instagram, WhatsApp, website and enquiry forms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-lg border-neutral-300 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm transition-all duration-150 text-neutral-900 text-xs font-medium"
            asChild
          >
            <Link to="/clinic-admin/settings/integrations">
              <Plug className="h-3.5 w-3.5 mr-1.5" />
              Connect sources
            </Link>
          </Button>
          <Button
            size="sm"
            className="h-9 rounded-lg bg-neutral-950 hover:bg-neutral-800 hover:shadow-md hover:-translate-y-[0.5px] active:translate-y-0 transition-all duration-150 text-white text-xs font-semibold shadow-sm"
            asChild
          >
            <Link to="/clinic-admin/walk-in-enquiries">
              <UserPlus className="h-3.5 w-3.5 mr-1.5" />
              Enquiry forms
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact 4-Metric Strip */}
      <div className="bg-white dark:bg-card border border-neutral-200 dark:border-border rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-100 dark:divide-border">
          {metrics.map((m) => (
            <div key={m.label} className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5">
              <div className={cn('rounded-lg p-1.5 sm:p-2 shrink-0', m.iconBg)}>
                <m.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold tracking-tight text-neutral-950 dark:text-foreground tabular-nums leading-tight">
                  {m.value}
                </div>
                <div className="text-[11px] sm:text-xs font-medium text-neutral-500 dark:text-muted-foreground truncate">
                  {m.label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Source Filters & Search Toolbar */}
      <div className="bg-white dark:bg-card border border-neutral-200 dark:border-border rounded-xl px-3 py-2.5 flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap min-w-0 flex-1">
          {[{ key: 'all', label: 'All' }, ...LEAD_CHANNELS].map((c) => {
            const active = channel === c.key;
            const count = counts[c.key] || 0;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setChannel(c.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0',
                  active
                    ? 'bg-neutral-950 text-white shadow-sm hover:bg-neutral-800'
                    : 'bg-white border border-neutral-200 text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 hover:shadow-sm dark:bg-background dark:border-border dark:text-muted-foreground'
                )}
              >
                <span>{c.label}</span>
                <span
                  className={cn(
                    'text-[11px] tabular-nums font-semibold px-1.5 py-0.2 rounded-full',
                    active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-600'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
          <Input
            className="pl-8 h-9 bg-white dark:bg-background border-neutral-200 dark:border-border rounded-lg text-xs"
            placeholder="Search name or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Stage Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
        {STAGES.map((st) => {
          const list = filtered.filter((l: any) => (l.status || 'new') === st.key);
          return (
            <div
              key={st.key}
              className="rounded-xl bg-white dark:bg-muted/40 border border-neutral-200 dark:border-border p-3 space-y-2.5 min-h-[240px] flex flex-col"
            >
              <div className="flex items-center justify-between px-0.5 pb-1.5 border-b border-neutral-100 dark:border-border/50">
                <div className="flex items-center gap-2">
                  <span className={cn('w-2 h-2 rounded-full shrink-0', st.dotClass)} />
                  <span className="text-sm font-semibold text-neutral-950 dark:text-foreground">{st.label}</span>
                </div>
                <span className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground">
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center rounded-lg border border-dashed border-neutral-200 dark:border-border/60 bg-[#FAF8F4]/50 dark:bg-background/30 px-4 py-8">
                  <div className="rounded-full bg-neutral-100 dark:bg-muted p-2 mb-2 text-neutral-500">
                    {st.key === 'new' ? (
                      <Inbox className="h-4 w-4" />
                    ) : st.key === 'contacted' ? (
                      <Phone className="h-4 w-4" />
                    ) : st.key === 'converted' ? (
                      <CheckCircle2 className="h-4 w-4 text-[#1B4332]" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                  </div>
                  <p className="text-xs font-semibold text-neutral-800 dark:text-foreground">{st.emptyTitle}</p>
                  <p className="text-[11px] text-neutral-500 dark:text-muted-foreground mt-1 leading-relaxed">
                    {st.emptyHint}
                  </p>
                  {st.key === 'new' && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
                      <Button variant="outline" size="sm" className="h-7 px-2.5 text-[11px] rounded-md border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150" asChild>
                        <Link to="/clinic-admin/settings/integrations">Connect sources</Link>
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 px-2.5 text-[11px] rounded-md text-neutral-900 hover:bg-neutral-100 transition-all duration-150" asChild>
                        <Link to="/clinic-admin/walk-in-enquiries">Enquiry forms</Link>
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {list.slice(0, 100).map((l: any) => {
                    const ch = LEAD_CHANNELS.find((c) => c.key === leadChannel(l));
                    const wa = l.phone.replace(/\D/g, '').length === 10 ? `91${l.phone.replace(/\D/g, '')}` : l.phone.replace(/\D/g, '');
                    return (
                      <div
                        key={l.id}
                        className="rounded-xl border border-[#E4DFD4] dark:border-border bg-white dark:bg-card p-3 space-y-1.5 shadow-[0_1px_2px_rgba(27,67,50,0.04)] hover:border-[#1B4332]/35 transition-colors"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-semibold text-sm text-[#142019] dark:text-foreground truncate">{l.full_name}</span>
                          <Badge variant="secondary" className="text-[10px] bg-[#EFECE4] text-[#3D4A42] shrink-0">
                            {ch?.label}
                          </Badge>
                        </div>
                        <div className="text-xs text-[#5F6962] dark:text-muted-foreground tabular-nums">
                          {l.phone} · {format(new Date(l.created_at), 'dd MMM, HH:mm')}
                        </div>
                        {(l.interested_services?.length || l.utm_campaign) && (
                          <div className="text-xs text-[#2E3A33] dark:text-foreground/90 truncate">
                            {[l.interested_services?.join(', '), l.utm_campaign].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        {l.notes && <div className="text-xs text-[#6B726D] dark:text-muted-foreground line-clamp-2">{l.notes}</div>}
                        <div className="flex items-center gap-1 pt-1.5 border-t border-[#F0ECE2] dark:border-border/50">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-[#3D4A42] hover:bg-[#EFECE4]" asChild>
                            <a href={`tel:${l.phone}`} aria-label="Call">
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-[#1B4332] hover:bg-[#E8F0EC]" asChild>
                            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" aria-label="WhatsApp">
                              <MessageSquare className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                          <Select value={l.status || 'new'} onValueChange={(v) => setStatus.mutate({ id: l.id, status: v })}>
                            <SelectTrigger className="h-7 text-xs ml-auto w-28 border-[#E2DDD2] bg-[#FAF8F4]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STAGES.map((s) => (
                                <SelectItem key={s.key} value={s.key}>
                                  {s.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Preserved Instruction Banner */}
      <div className="flex items-center gap-2 rounded-lg border border-neutral-200 dark:border-border bg-white dark:bg-card px-3 py-2 text-xs text-neutral-600 dark:text-muted-foreground">
        <Info className="h-3.5 w-3.5 text-neutral-900 shrink-0" />
        <span>
          To register a lead as a patient, use <strong>Convert</strong> in{' '}
          <Link to="/clinic-admin/walk-in-enquiries" className="font-semibold text-neutral-950 hover:underline">
            Enquiry forms → Enquiries
          </Link>
          .
        </span>
      </div>
    </div>
  );
}
