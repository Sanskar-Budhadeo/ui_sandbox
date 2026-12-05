import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Download, ArrowLeftRight, Package, CheckCircle } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';

export default function StockTransferReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId, branches } = useBranchFilter();
  const drill = useDrillDown();
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 90), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [transfers, setTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchData();
  }, [clinicId, selectedBranchId, dateFrom, dateTo]);

  const fetchData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      let query = supabase
        .from('inventory_transfers')
        .select('*, source_branch:clinic_branches!inventory_transfers_source_branch_id_fkey(branch_name), destination_branch:clinic_branches!inventory_transfers_destination_branch_id_fkey(branch_name), inventory_transfer_items(quantity, inventory_items(item_name))')
        .eq('clinic_id', clinicId)
        .gte('created_at', dateFrom)
        .lte('created_at', dateTo + 'T23:59:59')
        .order('created_at', { ascending: false });

      if (selectedBranchId) {
        query = query.or(`source_branch_id.eq.${selectedBranchId},destination_branch_id.eq.${selectedBranchId}`);
      }
      const { data, error } = await query;
      if (error) throw error;
      setTransfers(data || []);
    } catch (err) {
      console.error('Error fetching transfers:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalTransfers = transfers.length;
  const completed = transfers.filter(t => t.status === 'received').length;
  const pending = transfers.filter(t => ['pending', 'approved', 'in_transit'].includes(t.status)).length;
  const totalItems = transfers.reduce((s, t) => s + (t.inventory_transfer_items?.length || 0), 0);

  // Status breakdown for chart
  const statusCounts: Record<string, number> = {};
  transfers.forEach(t => { statusCounts[t.status] = (statusCounts[t.status] || 0) + 1; });
  const statusData = Object.entries(statusCounts).map(([name, count]) => ({ name, count }));

  const getBranchName = (id: string) => branches.find(b => b.id === id)?.branch_name || 'Unknown';

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'received': return 'default';
      case 'in_transit': return 'secondary';
      case 'approved': return 'outline';
      default: return 'destructive';
    }
  };

  const exportCSV = () => {
    const header = 'Transfer #,From,To,Status,Items,Date\n';
    const rows = transfers.map(t =>
      `"${t.transfer_number || ''}","${t.source_branch?.branch_name || ''}","${t.destination_branch?.branch_name || ''}","${t.status}",${t.inventory_transfer_items?.length || 0},"${format(new Date(t.created_at), 'dd MMM yyyy')}"`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `stock-transfers-${dateFrom}-${dateTo}.csv`; a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Stock Transfer Report</h1>
          <p className="text-muted-foreground">Track inter-branch stock movements</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-36" />
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-36" />
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="h-4 w-4 mr-1" />CSV</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Transfers</p><p className="text-2xl font-bold">{totalTransfers}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-scoring-excellent" /><div><p className="text-sm text-muted-foreground">Completed</p><p className="text-2xl font-bold">{completed}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><ArrowLeftRight className="h-5 w-5 text-scoring-average" /><div><p className="text-sm text-muted-foreground">Pending/In-Transit</p><p className="text-2xl font-bold">{pending}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Package className="h-5 w-5 text-muted-foreground" /><div><p className="text-sm text-muted-foreground">Total Items</p><p className="text-2xl font-bold">{totalItems}</p></div></div></CardContent></Card>
      </div>

      {statusData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Status Breakdown</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={statusData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="hsl(var(--primary))" name="Transfers" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transfer #</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : transfers.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No transfers found</TableCell></TableRow>
              ) : transfers.map(t => (
                <TableRow
                  key={t.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => clinicId && drill.open({
                    kind: 'inventory_transfers',
                    title: `Transfer — ${t.transfer_number || format(new Date(t.created_at), 'dd MMM yyyy')}`,
                    filters: {
                      clinicId,
                      extra: { transfer_id: t.id },
                    },
                  })}
                >
                  <TableCell className="font-medium">{t.transfer_number || '—'}</TableCell>
                  <TableCell>{t.source_branch?.branch_name || '—'}</TableCell>
                  <TableCell>{t.destination_branch?.branch_name || '—'}</TableCell>
                  <TableCell><Badge variant={getStatusColor(t.status) as any}>{t.status}</Badge></TableCell>
                  <TableCell className="text-right">{t.inventory_transfer_items?.length || 0}</TableCell>
                  <TableCell>{format(new Date(t.created_at), 'dd MMM yyyy')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
