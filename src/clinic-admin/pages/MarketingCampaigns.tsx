import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { Megaphone, Plus, Mail, MessageSquare, Info, MoreVertical, Pencil, Trash2, Copy, History, AlertTriangle } from 'lucide-react';
import { format, isAfter, startOfDay, startOfWeek, startOfMonth } from 'date-fns';
import CampaignDialog from '../components/campaigns/CampaignDialog';
import CampaignHistoryDrawer from '../components/campaigns/CampaignHistoryDrawer';
import CustomersDrawer from '../components/segments/CustomersDrawer';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  scheduled: 'bg-category-cosmetic-light text-category-cosmetic',
  sending: 'bg-scoring-average/20 text-scoring-average',
  sent: 'bg-scoring-excellent/20 text-scoring-excellent',
  completed: 'bg-scoring-excellent/20 text-scoring-excellent',
  failed: 'bg-scoring-critical/20 text-scoring-critical',
  cancelled: 'bg-muted text-muted-foreground',
};

type Period = 'today' | 'week' | 'month' | 'all';

export default function MarketingCampaigns() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<{ open: boolean; channel: string; initial?: any }>({ open: false, channel: 'sms' });
  const [historyFor, setHistoryFor] = useState<any | null>(null);
  const [customersFor, setCustomersFor] = useState<{ name: string; filter: any } | null>(null);
  const [period, setPeriod] = useState<Period>('all');

  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ['marketing-campaigns', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketing_campaigns')
        .select('*, patient_segments(name, filter_json)')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const filtered = useMemo(() => {
    if (period === 'all') return campaigns;
    const from = period === 'today' ? startOfDay(new Date())
      : period === 'week' ? startOfWeek(new Date())
      : startOfMonth(new Date());
    return campaigns.filter((c: any) => isAfter(new Date(c.created_at), from));
  }, [campaigns, period]);

  const toggleEnabled = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await supabase.from('marketing_campaigns')
        .update({ is_enabled: enabled, status: enabled ? 'scheduled' : 'cancelled' })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['marketing-campaigns'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('marketing_campaigns').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries({ queryKey: ['marketing-campaigns'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const duplicate = useMutation({
    mutationFn: async (c: any) => {
      const { id, created_at, updated_at, patient_segments, ...rest } = c;
      const { error } = await supabase.from('marketing_campaigns').insert({
        ...rest,
        name: `${c.name} (copy)`,
        title: `${c.title || c.name} (copy)`,
        is_enabled: false,
        status: 'draft',
        actual_sent: 0,
        turn_up_count: 0,
        last_executed_at: null,
        next_execution_at: null,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Duplicated'); qc.invalidateQueries({ queryKey: ['marketing-campaigns'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const openAdd = (channel: string) => setDialog({ open: true, channel, initial: undefined });

  return (
    <TooltipProvider>
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Megaphone className="h-7 w-7 text-primary" />
          <div>
            <h1 className="sr-only">Marketing Campaigns</h1>
            <p className="text-sm text-muted-foreground">Schedule and track SMS / WhatsApp / Email campaigns</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openAdd('sms')}><MessageSquare className="h-4 w-4 mr-2" />SMS Campaign</Button>
          <Button variant="outline" onClick={() => openAdd('email')}><Mail className="h-4 w-4 mr-2" />Email Campaign</Button>
          <Button onClick={() => openAdd('sms')}><Plus className="h-4 w-4 mr-2" />Add Campaign</Button>
        </div>
      </div>

      <Card className="border-scoring-average/30 bg-scoring-average/5">
        <CardContent className="py-3 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-scoring-average mt-0.5" />
          <p className="text-xs text-muted-foreground">
            Take consent from customers (NDNC). Non-compliance may attract ₹25,000 penalty and account block.
            <span className="ml-2 font-medium text-foreground">1 SMS credit = up to 160 characters.</span>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>All Campaigns</CardTitle>
          <div className="flex gap-1">
            {(['today', 'week', 'month', 'all'] as Period[]).map((p) => (
              <Button key={p} size="sm" variant={period === p ? 'default' : 'ghost'} onClick={() => setPeriod(p)}>
                {p === 'all' ? 'All' : p === 'today' ? 'Today' : `This ${p}`}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No campaigns in this period.</p>
          ) : (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Text / Template</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Actual Sent</TableHead>
                  <TableHead>Turn Up</TableHead>
                  <TableHead>Execution</TableHead>
                  <TableHead>Last Exec</TableHead>
                  <TableHead>Next Exec</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>On/Off</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      <div>{c.title || c.name}</div>
                      <Badge variant="outline" className="text-[10px] mt-0.5">{c.channel}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground truncate">{c.notes || '—'}</span>
                        {c.notes && (
                          <Tooltip>
                            <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground shrink-0" /></TooltipTrigger>
                            <TooltipContent className="max-w-sm whitespace-pre-wrap">{c.notes}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button variant="link" className="p-0 h-auto font-semibold"
                        disabled={!c.patient_segments}
                        onClick={() => c.patient_segments && setCustomersFor({
                          name: c.patient_segments.name,
                          filter: c.patient_segments.filter_json || {},
                        })}>
                        {(c.target_count ?? 0).toLocaleString()}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button variant="link" className="p-0 h-auto font-semibold" onClick={() => setHistoryFor(c)}>
                        {(c.actual_sent ?? 0).toLocaleString()}
                      </Button>
                    </TableCell>
                    <TableCell className="text-scoring-excellent font-medium">{c.turn_up_count ?? 0}</TableCell>
                    <TableCell className="text-xs">{c.execution_time || '—'}</TableCell>
                    <TableCell className="text-xs">{c.last_executed_at ? format(new Date(c.last_executed_at), 'PP') : '—'}</TableCell>
                    <TableCell className="text-xs">{c.next_execution_at ? format(new Date(c.next_execution_at), 'PP') : '—'}</TableCell>
                    <TableCell className="text-xs">{c.end_date ? format(new Date(c.end_date), 'PP') : '—'}</TableCell>
                    <TableCell><Badge className={STATUS_COLORS[c.status] || ''}>{c.status}</Badge></TableCell>
                    <TableCell>
                      <Switch
                        checked={!!c.is_enabled}
                        onCheckedChange={(v) => {
                          if (v && !c.start_date) {
                            toast.warning('Set a start date in Edit first to enable this campaign.');
                            return;
                          }
                          toggleEnabled.mutate({ id: c.id, enabled: v });
                        }}
                        className={c.is_enabled ? 'data-[state=checked]:bg-scoring-average' : ''}
                      />
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost"><MoreVertical className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setDialog({ open: true, channel: c.channel, initial: c })}>
                            <Pencil className="h-4 w-4 mr-2" />Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => duplicate.mutate(c)}>
                            <Copy className="h-4 w-4 mr-2" />Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setHistoryFor(c)}>
                            <History className="h-4 w-4 mr-2" />View History
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => del.mutate(c.id)}>
                            <Trash2 className="h-4 w-4 mr-2" />Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {dialog.open && clinicId && (
        <CampaignDialog
          open={dialog.open}
          onOpenChange={(v) => setDialog({ ...dialog, open: v })}
          clinicId={clinicId}
          initial={dialog.initial}
          defaultChannel={dialog.channel}
        />
      )}

      {historyFor && (
        <CampaignHistoryDrawer
          open={!!historyFor}
          onOpenChange={(v) => !v && setHistoryFor(null)}
          campaignId={historyFor.id}
          campaignTitle={historyFor.title || historyFor.name}
        />
      )}

      {customersFor && clinicId && (
        <CustomersDrawer
          open={!!customersFor}
          onOpenChange={(v) => !v && setCustomersFor(null)}
          clinicId={clinicId}
          segmentName={customersFor.name}
          filter={customersFor.filter}
        />
      )}
    </div>
    </TooltipProvider>
  );
}
