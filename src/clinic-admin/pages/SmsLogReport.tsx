import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { Download } from 'lucide-react';
import { Activity } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function SmsLogReport() {
  const { clinicId } = useClinicAdminAuth();
  const [range, setRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });
  const [channel, setChannel] = useState<string>('all');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, range, channel]);

  const load = async () => {
    setLoading(true);
    let q = supabase
      .from('communication_logs')
      .select('id,channel,message_type,recipient_phone,recipient_name,template_name,status,error_message,sent_at')
      .eq('clinic_id', clinicId!)
      .gte('sent_at', `${range.from}T00:00:00`)
      .lte('sent_at', `${range.to}T23:59:59`)
      .order('sent_at', { ascending: false })
      .limit(1000);
    if (channel !== 'all') q = q.eq('channel', channel);
    const { data } = await q;
    setRows(data || []);
    setLoading(false);
  };

  const sent = rows.filter((r) => ['sent', 'delivered'].includes(r.status)).length;
  const failed = rows.filter((r) => r.status === 'failed').length;
  const pending = rows.filter((r) => r.status === 'pending' || r.status === 'queued').length;

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Comms');
    XLSX.writeFile(wb, `sms-log-${range.from}_${range.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-end justify-between flex-wrap gap-3">
          <div className="flex gap-3 flex-wrap">
            <div><Label>From</Label><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
            <div><Label>To</Label><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
            <div className="w-40">
              <Label>Channel</Label>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={exportXlsx} size="sm" variant="outline"><Download className="w-4 h-4 mr-2" />Export</Button>
        </CardHeader>
      </Card>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard title="Total" value={rows.length.toString()} icon={Activity} />
        <MetricCard title="Delivered" value={sent.toString()} icon={Activity} />
        <MetricCard title="Failed" value={failed.toString()} icon={Activity} />
        <MetricCard title="Pending" value={pending.toString()} icon={Activity} />
      </div>
      <Card>
        <CardHeader><CardTitle>Communication Log</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
            <div className="overflow-auto max-h-[480px]">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0 z-10"><tr>
                  <th className="text-left p-2">Sent</th><th className="text-left p-2">Channel</th>
                  <th className="text-left p-2">Recipient</th><th className="text-left p-2">Phone</th>
                  <th className="text-left p-2">Template</th><th className="text-left p-2">Status</th>
                </tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2">{r.sent_at ? format(new Date(r.sent_at), 'dd MMM HH:mm') : '—'}</td>
                      <td className="p-2 capitalize">{r.channel}</td>
                      <td className="p-2">{r.recipient_name || '—'}</td>
                      <td className="p-2 font-mono text-xs">{r.recipient_phone || '—'}</td>
                      <td className="p-2">{r.template_name || r.message_type || '—'}</td>
                      <td className="p-2">
                        <Badge variant={r.status === 'failed' ? 'destructive' : r.status === 'delivered' || r.status === 'sent' ? 'default' : 'secondary'}>{r.status}</Badge>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">No messages in range</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
