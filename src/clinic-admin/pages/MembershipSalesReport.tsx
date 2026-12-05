import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { Download } from 'lucide-react';
import { Activity } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function MembershipSalesReport() {
  const { clinicId } = useClinicAdminAuth();
  const [range, setRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, range]);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('patient_memberships')
      .select('id,start_date,end_date,purchase_price,status,patient_id,program_id,membership_programs(name),patient:profiles!patient_memberships_patient_id_fkey(full_name,phone)')
      .eq('clinic_id', clinicId!)
      .gte('start_date', range.from)
      .lte('start_date', range.to)
      .order('start_date', { ascending: false });
    setRows(data || []);
    setLoading(false);
  };

  const total = rows.reduce((s, r) => s + Number(r.purchase_price || 0), 0);
  const active = rows.filter((r) => r.status === 'active').length;

  const exportXlsx = () => {
    const flat = rows.map((r: any) => ({
      patient: r.patient?.full_name || '',
      phone: r.patient?.phone,
      program: r.membership_programs?.name,
      start: r.start_date, end: r.end_date,
      price: r.purchase_price, status: r.status,
    }));
    const ws = XLSX.utils.json_to_sheet(flat);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Memberships');
    XLSX.writeFile(wb, `membership-sales-${range.from}_${range.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-end justify-between">
          <div className="flex gap-3">
            <div><Label>From</Label><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
            <div><Label>To</Label><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
          </div>
          <Button onClick={exportXlsx} size="sm" variant="outline"><Download className="w-4 h-4 mr-2" />Export</Button>
        </CardHeader>
      </Card>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <MetricCard title="Memberships Sold" value={rows.length.toString()} icon={Activity} />
        <MetricCard title="Active" value={active.toString()} icon={Activity} />
        <MetricCard title="Revenue" value={`₹${total.toLocaleString()}`} icon={Activity} />
      </div>
      <Card>
        <CardHeader><CardTitle>Membership Sales</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
            <div className="overflow-auto max-h-[480px]">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0 z-10"><tr>
                  <th className="text-left p-2">Patient</th><th className="text-left p-2">Program</th>
                  <th className="text-left p-2">Start</th><th className="text-left p-2">End</th>
                  <th className="text-right p-2">Price</th><th className="text-left p-2">Status</th>
                </tr></thead>
                <tbody>
                  {rows.map((r: any) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-2">{r.patient?.full_name || 'Patient'}</td>
                      <td className="p-2">{r.membership_programs?.name || '—'}</td>
                      <td className="p-2">{r.start_date}</td>
                      <td className="p-2">{r.end_date}</td>
                      <td className="p-2 text-right">₹{Number(r.purchase_price || 0).toLocaleString()}</td>
                      <td className="p-2 capitalize">{r.status}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">No memberships sold in range</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
