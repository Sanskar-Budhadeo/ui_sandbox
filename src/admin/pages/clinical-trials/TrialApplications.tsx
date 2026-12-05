import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Clock, Search, Building2, Users } from 'lucide-react';

const statusVariant = (s: string) => {
  switch (s) {
    case 'approved': return 'default';
    case 'pending': return 'secondary';
    case 'rejected': return 'destructive';
    default: return 'outline';
  }
};

export default function TrialApplications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [reviewApp, setReviewApp] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ['trial-applications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_trial_applications')
        .select('*, clinic:clinics(clinic_name, clinic_code)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const updateApplication = useMutation({
    mutationFn: async ({ id, status, rejection_reason }: { id: string; status: string; rejection_reason?: string }) => {
      const { error } = await supabase
        .from('clinical_trial_applications')
        .update({
          status,
          rejection_reason: rejection_reason || null,
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trial-applications'] });
      toast.success('Application updated');
      setReviewApp(null);
      setRejectionReason('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = applications.filter((a: any) => {
    const matchSearch = !search ||
      (a.clinic as any)?.clinic_name?.toLowerCase().includes(search.toLowerCase()) ||
      (a.clinic as any)?.clinic_code?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || a.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const stats = {
    total: applications.length,
    pending: applications.filter((a: any) => a.status === 'pending').length,
    approved: applications.filter((a: any) => a.status === 'approved').length,
    rejected: applications.filter((a: any) => a.status === 'rejected').length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Clinical Trial Applications</h1>
        <p className="text-muted-foreground">Review and manage clinic applications for clinical trial access</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><Clock className="h-4 w-4 mx-auto mb-1 text-muted-foreground" /><p className="text-2xl font-bold">{stats.pending}</p><p className="text-xs text-muted-foreground">Pending</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><CheckCircle2 className="h-4 w-4 mx-auto mb-1 text-scoring-excellent" /><p className="text-2xl font-bold">{stats.approved}</p><p className="text-xs text-muted-foreground">Approved</p></CardContent></Card>
        <Card><CardContent className="pt-4 text-center"><XCircle className="h-4 w-4 mx-auto mb-1 text-destructive" /><p className="text-2xl font-bold">{stats.rejected}</p><p className="text-xs text-muted-foreground">Rejected</p></CardContent></Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search clinics..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Clinic</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No applications found</TableCell></TableRow>
              ) : filtered.map((app: any) => (
                <TableRow key={app.id}>
                  <TableCell className="font-medium">{(app.clinic as any)?.clinic_name || '—'}</TableCell>
                  <TableCell className="font-mono text-sm">{(app.clinic as any)?.clinic_code || '—'}</TableCell>
                  <TableCell className="max-w-[200px] truncate text-sm">{app.application_reason || '—'}</TableCell>
                  <TableCell><Badge variant={statusVariant(app.status)}>{app.status}</Badge></TableCell>
                  <TableCell className="text-sm">{new Date(app.created_at).toLocaleDateString()}</TableCell>
                   <TableCell>
141:                     {app.status === 'pending' ? (
                       <div className="flex gap-2">
                         <Button size="sm" onClick={() => updateApplication.mutate({ id: app.id, status: 'approved' })}>
                           <CheckCircle2 className="h-3 w-3 mr-1" />Approve
                         </Button>
                         <Button size="sm" variant="destructive" onClick={() => { setReviewApp(app); setRejectionReason(''); }}>
                           <XCircle className="h-3 w-3 mr-1" />Reject
                         </Button>
                       </div>
                     ) : app.status === 'approved' ? (
                       <div className="flex items-center gap-2">
                         <span className="text-xs text-muted-foreground">Approved {app.reviewed_at ? new Date(app.reviewed_at).toLocaleDateString() : ''}</span>
                         <Button size="sm" variant="outline" className="text-destructive border-destructive/30" onClick={() => { setReviewApp(app); setRejectionReason(''); }}>
                           Revoke
                         </Button>
                       </div>
                     ) : app.status === 'rejected' && app.rejection_reason ? (
                       <span className="text-xs text-muted-foreground">{app.rejection_reason}</span>
                     ) : (
                       <span className="text-xs text-muted-foreground">Reviewed {app.reviewed_at ? new Date(app.reviewed_at).toLocaleDateString() : ''}</span>
                     )}
                   </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rejection Dialog */}
      <Dialog open={!!reviewApp} onOpenChange={() => setReviewApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reviewApp?.status === 'approved' ? 'Revoke Access' : 'Reject Application'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {reviewApp?.status === 'approved' ? 'Revoking' : 'Rejecting'} application from <strong>{(reviewApp?.clinic as any)?.clinic_name}</strong>
            </p>
            <Textarea
              placeholder={reviewApp?.status === 'approved' ? "Reason for revoking access..." : "Reason for rejection (optional)"}
              value={rejectionReason}
              onChange={e => setRejectionReason(e.target.value)}
            />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setReviewApp(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => updateApplication.mutate({
                  id: reviewApp.id,
                  status: 'rejected',
                  rejection_reason: rejectionReason || (reviewApp?.status === 'approved' ? 'Access revoked by admin' : undefined),
                })}
              >
                {reviewApp?.status === 'approved' ? 'Confirm Revocation' : 'Confirm Rejection'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
