import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Download, CheckCircle, Banknote, Clock, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import RecalculateMultilevelButton from '../components/commissions/RecalculateMultilevelButton';

import { useFinancialPermissions } from '@/hooks/useFinancialPermissions';
import { ShieldAlert } from 'lucide-react';

export default function CommissionPayouts() {
  const { clinicId } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { canViewDoctorPayouts, loading: permLoading } = useFinancialPermissions(clinicId || undefined);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [staffFilter, setStaffFilter] = useState<string>('');

  const { data: ledgerEntries = [], isLoading } = useQuery({
    queryKey: ['commission-ledger', clinicId, statusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('commission_ledger')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (statusFilter !== 'all') query = query.eq('status', statusFilter);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const summary = {
    totalPending: ledgerEntries.filter((e: any) => e.status === 'pending').reduce((s: number, e: any) => s + Number(e.commission_amount), 0),
    totalApproved: ledgerEntries.filter((e: any) => e.status === 'approved').reduce((s: number, e: any) => s + Number(e.commission_amount), 0),
    totalPaid: ledgerEntries.filter((e: any) => e.status === 'paid').reduce((s: number, e: any) => s + Number(e.commission_amount), 0),
    count: ledgerEntries.length,
  };

  const updateStatus = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: string }) => {
      const updates: any = { status };
      if (status === 'approved') {
        const { data: { user } } = await supabase.auth.getUser();
        updates.approved_by = user?.id;
        updates.approved_at = new Date().toISOString();
      }
      if (status === 'paid') updates.paid_at = new Date().toISOString();
      
      const { error } = await supabase.from('commission_ledger').update(updates).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Status updated' });
      queryClient.invalidateQueries({ queryKey: ['commission-ledger'] });
    },
    onError: (err: any) => toast({ title: 'Failed', description: err.message, variant: 'destructive' }),
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === ledgerEntries.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(ledgerEntries.map((e: any) => e.id)));
  };

  const filteredEntries = staffFilter
    ? ledgerEntries.filter((e: any) => e.staff_name?.toLowerCase().includes(staffFilter.toLowerCase()))
    : ledgerEntries;

  const exportCSV = () => {
    const headers = ['Staff', 'Base Amount', 'Commission', 'Type', 'Applies To', 'Status', 'Date'];
    const rows = filteredEntries.map((e: any) => [
      e.staff_name, e.base_amount, e.commission_amount, e.commission_type, e.applies_to, e.status, format(new Date(e.created_at), 'yyyy-MM-dd')
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `commissions-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="outline" className="text-amber-600 border-amber-300">Pending</Badge>;
      case 'approved': return <Badge className="bg-blue-100 text-blue-700">Approved</Badge>;
      case 'paid': return <Badge className="bg-scoring-excellent text-white">Paid</Badge>;
      case 'cancelled': return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (!clinicId || permLoading) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  if (!canViewDoctorPayouts) {
    return (
      <div className="max-w-md mx-auto mt-12 p-4">
        <Card className="border shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center mb-3 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle className="text-lg">Owner Access Restricted</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Doctor commissions and payout ledgers contain confidential financial compensation data. Only the Clinic Owner or Super Administrator can access this module.
            </p>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Commission Payouts</h1>
          <p className="text-muted-foreground">Review, approve, and track staff commission payments</p>
        </div>
        <div className="flex gap-2">
          <RecalculateMultilevelButton clinicId={clinicId} />
          <Button variant="outline" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Clock className="h-8 w-8 text-amber-500" />
              <div>
                <p className="text-2xl font-bold">₹{summary.totalPending.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">₹{summary.totalApproved.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Approved (Unpaid)</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Banknote className="h-8 w-8 text-scoring-excellent" />
              <div>
                <p className="text-2xl font-bold">₹{summary.totalPaid.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Paid Out</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters + Bulk Actions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Search staff..." className="max-w-[200px]" value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} />
            {selectedIds.size > 0 && (
              <div className="flex gap-2 ml-auto">
                <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ ids: [...selectedIds], status: 'approved' })}>
                  Approve ({selectedIds.size})
                </Button>
                <Button size="sm" onClick={() => updateStatus.mutate({ ids: [...selectedIds], status: 'paid' })}>
                  Mark Paid ({selectedIds.size})
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No commission entries found</p>
              <p className="text-xs text-muted-foreground mt-1">Commissions are auto-generated when invoices are paid</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input type="checkbox" checked={selectedIds.size === filteredEntries.length && filteredEntries.length > 0} onChange={selectAll} />
                  </TableHead>
                  <TableHead>Staff</TableHead>
                  <TableHead>Base Amount</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Applies To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry: any) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <input type="checkbox" checked={selectedIds.has(entry.id)} onChange={() => toggleSelect(entry.id)} />
                    </TableCell>
                    <TableCell className="font-medium">{entry.staff_name || 'Unknown'}</TableCell>
                    <TableCell>₹{Number(entry.base_amount).toLocaleString()}</TableCell>
                    <TableCell className="font-semibold text-scoring-excellent">₹{Number(entry.commission_amount).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{entry.commission_type}</Badge></TableCell>
                    <TableCell><Badge variant="secondary">{entry.applies_to}</Badge></TableCell>
                    <TableCell>{getStatusBadge(entry.status)}</TableCell>
                    <TableCell>{format(new Date(entry.created_at), 'dd MMM yyyy')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
