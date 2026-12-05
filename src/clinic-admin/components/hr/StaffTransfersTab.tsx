import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ArrowRightLeft, Search, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { StaffTransferDialog } from './StaffTransferDialog';

interface Props { clinicId: string | null }

export function StaffTransfersTab({ clinicId }: Props) {
  const [search, setSearch] = useState('');
  const [transferStaff, setTransferStaff] = useState<any>(null);

  const branchStaffQuery = useQuery({
    queryKey: ['branch-staff-transfers', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, full_name, email, staff_role, branch_id, user_id, is_active, branch:clinic_branches!inner(id, branch_name, clinic_id)')
        .eq('is_active', true);
      if (error) throw error;
      return (data || []).filter((s: any) => s.branch?.clinic_id === clinicId);
    },
  });

  const historyQuery = useQuery({
    queryKey: ['staff-transfers-history', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff_transfer_log')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
  });

  const branchesQuery = useQuery({
    queryKey: ['clinic-branches-map', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId!);
      return new Map((data || []).map((b) => [b.id, b.branch_name]));
    },
  });

  const filtered = (branchStaffQuery.data || []).filter((s: any) =>
    !search || s.full_name?.toLowerCase().includes(search.toLowerCase()) || s.email?.toLowerCase().includes(search.toLowerCase())
  );
  const branchMap = branchesQuery.data || new Map();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search staff..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Badge variant="secondary">{filtered.length} active assignments</Badge>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Current Branch</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branchStaffQuery.isLoading ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No staff assignments</TableCell></TableRow>
              ) : filtered.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.full_name}</div>
                    <div className="text-xs text-muted-foreground">{s.email}</div>
                  </TableCell>
                  <TableCell><Badge variant="outline" className="capitalize">{s.staff_role?.replace(/_/g, ' ')}</Badge></TableCell>
                  <TableCell>{s.branch?.branch_name || '—'}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setTransferStaff(s)}>
                      <ArrowRightLeft className="h-3.5 w-3.5" /> Transfer
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div>
        <h3 className="text-sm font-semibold mb-2">Recent transfers</h3>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(historyQuery.data || []).length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground text-xs">No transfers yet</TableCell></TableRow>
                ) : historyQuery.data!.map((h: any) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs">{format(new Date(h.created_at), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="text-xs">{branchMap.get(h.from_branch_id) || '—'}</TableCell>
                    <TableCell className="text-xs">{branchMap.get(h.to_branch_id) || '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{h.reason || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <StaffTransferDialog staff={transferStaff} clinicId={clinicId} onClose={() => setTransferStaff(null)} />
    </div>
  );
}
