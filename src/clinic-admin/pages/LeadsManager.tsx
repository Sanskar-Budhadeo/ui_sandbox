import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format, isToday } from 'date-fns';
import { Phone, MessageSquare, Plug, Search, UserPlus } from 'lucide-react';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { leadChannel, LEAD_CHANNELS } from '@/lib/leads/leadChannel';

const STAGES = [
  { key: 'new', label: 'New' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'converted', label: 'Converted' },
  { key: 'closed', label: 'Closed / Lost' },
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
      let q = supabase.from('patient_enquiries').select('id,full_name,phone,email,source,utm_source,utm_campaign,status,notes,interested_services,form_template_id,created_at,branch_id').eq('clinic_id', clinicId!).order('created_at', { ascending: false });
      if (selectedBranchId && selectedBranchId !== 'all') q = q.eq('branch_id', selectedBranchId);
      const { data, error } = await fetchAllRows(q, 5000);
      if (error) throw error;
      return data || [];
    },
  });

  useEffect(() => {
    if (!clinicId) return;
    const ch = supabase.channel(`leads-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'patient_enquiries', filter: `clinic_id=eq.${clinicId}` }, () => qc.invalidateQueries({ queryKey: ['leads-manager'] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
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
    leads.forEach((l: any) => { const k = leadChannel(l); c[k] = (c[k] || 0) + 1; });
    return c;
  }, [leads]);

  const filtered = leads.filter((l: any) => (channel === 'all' || leadChannel(l) === channel) &&
    (!search || `${l.full_name} ${l.phone} ${l.email ?? ''}`.toLowerCase().includes(search.toLowerCase())));
  const converted = leads.filter((l: any) => l.status === 'converted').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-heading-lg font-semibold">Leads Manager</h1>
          <p className="text-sm text-muted-foreground">All leads from Practo, Google, Facebook, Instagram, WhatsApp, website and enquiry forms</p>
        </div>
        <div className="flex gap-2">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Button variant="outline" asChild><Link to="/clinic-admin/settings/integrations"><Plug className="h-4 w-4 mr-1" />Connect sources</Link></Button>
          <Button variant="outline" asChild><Link to="/clinic-admin/walk-in-enquiries"><UserPlus className="h-4 w-4 mr-1" />Enquiry forms</Link></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total leads', v: leads.length },
          { label: 'New today', v: leads.filter((l: any) => isToday(new Date(l.created_at))).length },
          { label: 'Awaiting contact', v: leads.filter((l: any) => l.status === 'new').length },
          { label: 'Conversion', v: leads.length ? `${Math.round((converted / leads.length) * 100)}%` : '0%' },
        ].map((s) => (
          <Card key={s.label}><CardContent className="p-4"><div className="text-xs text-muted-foreground">{s.label}</div><div className="text-2xl font-semibold">{s.v}</div></CardContent></Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ key: 'all', label: 'All' }, ...LEAD_CHANNELS].map((c) => (
          <Button key={c.key} size="sm" variant={channel === c.key ? 'default' : 'outline'} onClick={() => setChannel(c.key)}>
            {c.label} <Badge variant="secondary" className="ml-1">{counts[c.key] || 0}</Badge>
          </Button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {STAGES.map((st) => {
          const list = filtered.filter((l: any) => (l.status || 'new') === st.key);
          return (
            <div key={st.key} className="rounded-2xl bg-muted/50 p-2 space-y-2 min-h-[200px]">
              <div className="flex justify-between px-1 text-sm font-medium">{st.label}<Badge variant="outline">{list.length}</Badge></div>
              {list.slice(0, 100).map((l: any) => {
                const ch = LEAD_CHANNELS.find((c) => c.key === leadChannel(l));
                const wa = l.phone.replace(/\D/g, '').length === 10 ? `91${l.phone.replace(/\D/g, '')}` : l.phone.replace(/\D/g, '');
                return (
                  <Card key={l.id}><CardContent className="p-3 space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-sm truncate">{l.full_name}</span>
                      <Badge variant="secondary" className="text-[10px]">{ch?.label}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">{l.phone} · {format(new Date(l.created_at), 'dd MMM, HH:mm')}</div>
                    {(l.interested_services?.length || l.utm_campaign) && <div className="text-xs truncate">{[l.interested_services?.join(', '), l.utm_campaign].filter(Boolean).join(' · ')}</div>}
                    {l.notes && <div className="text-xs text-muted-foreground line-clamp-2">{l.notes}</div>}
                    <div className="flex items-center gap-1 pt-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" asChild><a href={`tel:${l.phone}`} aria-label="Call"><Phone className="h-3.5 w-3.5" /></a></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" asChild><a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageSquare className="h-3.5 w-3.5" /></a></Button>
                      <Select value={l.status || 'new'} onValueChange={(v) => setStatus.mutate({ id: l.id, status: v })}>
                        <SelectTrigger className="h-7 text-xs ml-auto w-28"><SelectValue /></SelectTrigger>
                        <SelectContent>{STAGES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </CardContent></Card>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">To register a lead as a patient, use Convert in Enquiry forms → Enquiries.</p>
    </div>
  );
}
