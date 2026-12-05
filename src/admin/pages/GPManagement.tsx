import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '@/components/ui/table';
import { DataPagination } from '@/components/ui/data-pagination';
import { Checkbox } from '@/components/ui/checkbox';

import { Stethoscope, Search, CheckCircle, XCircle, Clock, Plus, KeyRound, FileText, ShieldCheck, Eye } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { AdminRole } from '@/config/roleConfig';
import { supabase } from '@/integrations/supabase/client';
import { AddGPDialog } from '../components/AddGPDialog';
import { ResetUserPasswordDialog } from '../components/ResetUserPasswordDialog';
import { useAdminAuth } from '@/hooks/useAdminAuth';

const GPManagement = () => {
  const { isSuperAdmin, isDeploymentOfficer, user, adminRole } = useAdminAuth();
  const canReview = isSuperAdmin || isDeploymentOfficer;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [detailGP, setDetailGP] = useState<any | null>(null);
  const [rejectGP, setRejectGP] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [isAddGPOpen, setIsAddGPOpen] = useState(false);
  const [pageSize, setPageSize] = useState(25);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [selectedGPForReset, setSelectedGPForReset] = useState<{ user_id: string; full_name: string; email: string } | null>(null);

  useEffect(() => { setCurrentPage(1); setSelectedIds([]); }, [searchQuery, statusFilter]);

  const { data: gpsData, isLoading, refetch } = useQuery({
    queryKey: ['admin-gps', searchQuery, statusFilter, currentPage, pageSize],
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('gp_profiles')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      if (statusFilter !== 'all') {
        query = query.eq('registration_status', statusFilter);
      }

      if (searchQuery.trim()) {
        query = query.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,medical_license_number.ilike.%${searchQuery}%`);
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return { gps: data || [], total: count || 0 };
    }
  });

  const gps = gpsData?.gps || [];
  const totalGPs = gpsData?.total || 0;

  const { data: gpStats } = useQuery({
    queryKey: ['admin-gp-stats'],
    queryFn: async () => {
      const [totalResult, activeResult, verifiedResult, pendingResult] = await Promise.all([
        supabase.from('gp_profiles').select('id', { count: 'exact', head: true }),
        supabase.from('gp_profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('gp_profiles').select('id', { count: 'exact', head: true }).eq('is_verified', true),
        supabase.from('gp_profiles').select('id', { count: 'exact', head: true }).eq('registration_status', 'pending'),
      ]);
      return {
        total: totalResult.count || 0,
        active: activeResult.count || 0,
        verified: verifiedResult.count || 0,
        pending: pendingResult.count || 0,
      };
    }
  });

  const handleToggleActive = async (gpId: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({ is_active: !isActive })
        .eq('id', gpId);
      if (error) throw error;
      refetch();
    } catch (error) {
      console.error('Error updating GP status:', error);
    }
  };

  const handleToggleVerified = async (gpId: string, isVerified: boolean) => {
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({ is_verified: !isVerified })
        .eq('id', gpId);
      if (error) throw error;
      refetch();
    } catch (error) {
      console.error('Error updating GP verification:', error);
    }
  };

  const handleApprove = async (gpId: string) => {
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({
          registration_status: 'approved',
          rejection_reason: null,
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
        })
        .eq('id', gpId);
      if (error) throw error;
      refetch();
    } catch (error) {
      console.error('Error approving GP:', error);
    }
  };

  const handleReject = async (gpId: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({
          registration_status: 'rejected',
          rejection_reason: reason,
          is_active: false,
          is_verified: false,
        })
        .eq('id', gpId);
      if (error) throw error;
      setRejectGP(null);
      setRejectReason('');
      refetch();
    } catch (error) {
      console.error('Error rejecting GP:', error);
    }
  };

  
  const pendingSelectable = gps.filter((g: any) => (g.registration_status || 'pending') === 'pending');
  const allPendingSelected =
    pendingSelectable.length > 0 && pendingSelectable.every((g: any) => selectedIds.includes(g.id));

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleSelectAll = () =>
    setSelectedIds(allPendingSelected ? [] : pendingSelectable.map((g: any) => g.id));

  const handleBulkApprove = async () => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({
          registration_status: 'approved',
          rejection_reason: null,
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
        })
        .in('id', selectedIds);
      if (error) throw error;
      setSelectedIds([]);
      refetch();
    } catch (error) {
      console.error('Error bulk approving GPs:', error);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkReject = async () => {
    if (!selectedIds.length || !bulkReason.trim()) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from('gp_profiles')
        .update({
          registration_status: 'rejected',
          rejection_reason: bulkReason.trim(),
          is_active: false,
          is_verified: false,
        })
        .in('id', selectedIds);
      if (error) throw error;
      setSelectedIds([]);
      setBulkReason('');
      setBulkRejectOpen(false);
      refetch();
    } catch (error) {
      console.error('Error bulk rejecting GPs:', error);
    } finally {
      setBulkBusy(false);
    }
  };



  const openCredential = async (path?: string | null) => {
    if (!path) return;
    const { data, error } = await supabase.storage.from('gp-credentials').createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      console.error('Error opening GP credential:', error);
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-muted rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total GPs</p>
                <p className="text-2xl font-bold">{gpStats?.total || 0}</p>
              </div>
              <Stethoscope className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">{gpStats?.active || 0}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-scoring-excellent" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Verified</p>
                <p className="text-2xl font-bold">{gpStats?.verified || 0}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-scoring-good" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{gpStats?.pending || 0}</p>
              </div>
              <Clock className="h-8 w-8 text-scoring-average" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* GP Table */}
      <Card>
        <CardHeader>
          <CardTitle>GP Directory</CardTitle>
          <CardDescription>Manage General Physicians on the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)} className="mb-4">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending ({gpStats?.pending || 0})</TabsTrigger>
              <TabsTrigger value="approved">Approved</TabsTrigger>
              <TabsTrigger value="rejected">Rejected</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center space-x-2 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or license..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => setIsAddGPOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add GP
            </Button>
          </div>

          {canReview && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-4 rounded-lg border border-border bg-muted/50 p-3">
              <span className="text-body-sm font-medium">{selectedIds.length} selected</span>
              <Button size="sm" disabled={bulkBusy} onClick={handleBulkApprove}>
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve selected
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={bulkBusy}
                onClick={() => { setBulkReason(''); setBulkRejectOpen(true); }}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject selected
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                {canReview && (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allPendingSelected}
                      disabled={pendingSelectable.length === 0}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all pending applications"
                    />
                  </TableHead>
                )}
                <TableHead>GP</TableHead>
                <TableHead>License</TableHead>
                <TableHead>Specialization</TableHead>
                <TableHead>Credentials</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gps.map((gp: any) => (
                <TableRow key={gp.id}>
                  {canReview && (
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.includes(gp.id)}
                        onCheckedChange={() => toggleSelect(gp.id)}
                        aria-label={`Select ${gp.full_name || gp.email}`}
                      />
                    </TableCell>
                  )}
                  <TableCell>

                    <div>
                      <div className="font-medium">{gp.full_name}</div>
                      <div className="text-sm text-muted-foreground">{gp.email}</div>
                      {gp.phone && <div className="text-sm text-muted-foreground">{gp.phone}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <code className="text-sm bg-muted px-2 py-1 rounded">
                      {gp.medical_license_number || 'N/A'}
                    </code>
                  </TableCell>
                  <TableCell>
                    <div>{gp.specialization || 'General Physician'}</div>
                    {gp.years_of_experience !== null && gp.years_of_experience !== undefined && (
                      <div className="text-sm text-muted-foreground">{gp.years_of_experience} yrs exp.</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!gp.certificate_url}
                        onClick={() => openCredential(gp.certificate_url)}
                        title="Open certificate"
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!gp.id_proof_url}
                        onClick={() => openCredential(gp.id_proof_url)}
                        title="Open ID proof"
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={gp.registration_status === 'approved' ? 'default' : gp.registration_status === 'rejected' ? 'destructive' : 'secondary'}>
                        {gp.registration_status || 'pending'}
                      </Badge>
                      <Badge variant={gp.is_active ? 'default' : 'secondary'}>
                        {gp.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      {gp.is_verified && (
                        <Badge variant="outline" className="text-scoring-excellent border-scoring-excellent">
                          Verified
                        </Badge>
                      )}
                      {gp.registration_status === 'rejected' && gp.rejection_reason && (
                        <p className="w-full text-body-xs text-muted-foreground mt-1">
                          Reason: {gp.rejection_reason}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="View application"
                        onClick={() => setDetailGP(gp)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleVerified(gp.id, gp.is_verified)}
                        title={gp.is_verified ? 'Unverify' : 'Verify'}
                      >
                        {gp.is_verified ? (
                          <><XCircle className="h-4 w-4 text-scoring-poor mr-1" />Unverify</>
                        ) : (
                          <><CheckCircle className="h-4 w-4 text-scoring-excellent mr-1" />Verify</>
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleActive(gp.id, gp.is_active)}
                        title={gp.is_active ? 'Deactivate' : 'Activate'}
                      >
                        {gp.is_active ? (
                          <><XCircle className="h-4 w-4 text-muted-foreground mr-1" />Deactivate</>
                        ) : (
                          <><CheckCircle className="h-4 w-4 text-scoring-good mr-1" />Activate</>
                        )}
                      </Button>
                      {canReview && (
                        <>
                          {gp.registration_status !== 'approved' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleApprove(gp.id)}
                              title="Approve and activate 6-month trial"
                            >
                              <CheckCircle className="h-4 w-4 text-scoring-excellent mr-1" />Approve
                            </Button>
                          )}
                          {gp.registration_status !== 'rejected' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => { setRejectGP(gp); setRejectReason(''); }}
                              title="Reject registration"
                            >
                              <XCircle className="h-4 w-4 text-destructive mr-1" />Reject
                            </Button>
                          )}
                        </>
                      )}
                      {(isSuperAdmin || isDeploymentOfficer) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Reset Password"
                          onClick={() => {
                            setSelectedGPForReset({
                              user_id: gp.user_id,
                              full_name: gp.full_name,
                              email: gp.email || '',
                            });
                            setResetPasswordOpen(true);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {!gps.length && (
            <div className="text-center py-8 text-muted-foreground">
              No GPs found. Add your first GP above.
            </div>
          )}

          {gps.length > 0 && (
            <DataPagination
              currentPage={currentPage}
              totalItems={totalGPs}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
            />
          )}
        </CardContent>
      </Card>

      <AddGPDialog open={isAddGPOpen} onOpenChange={setIsAddGPOpen} onSuccess={refetch} />

      {/* Bulk reject with reason */}
      <Dialog open={bulkRejectOpen} onOpenChange={(o) => { if (!o) setBulkRejectOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {selectedIds.length} application(s)</DialogTitle>
            <DialogDescription>
              The reason is stored on each application and shown to the applicant.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={bulkReason}
            onChange={(e) => setBulkReason(e.target.value)}
            placeholder="Reason for rejection (required)"
            rows={4}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBulkRejectOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!bulkReason.trim() || bulkBusy}
              onClick={handleBulkReject}
            >
              Reject selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Application detail */}
      <Dialog open={!!detailGP} onOpenChange={(o) => !o && setDetailGP(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailGP?.full_name}</DialogTitle>
            <DialogDescription>GP registration application details</DialogDescription>
          </DialogHeader>
          {detailGP && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
                {[
                  ['Email', detailGP.email],
                  ['Phone', detailGP.phone],
                  ['License number', detailGP.medical_license_number],
                  ['Specialization', detailGP.specialization],
                  ['Experience', detailGP.years_of_experience != null ? `${detailGP.years_of_experience} yrs` : null],
                  ['Qualification', detailGP.qualification],
                  ['Clinic name', detailGP.clinic_name],
                  ['City', detailGP.city],
                  ['State', detailGP.state],
                  ['Pincode', detailGP.pincode],
                  ['Address', detailGP.address],
                  ['Registered on', detailGP.created_at ? new Date(detailGP.created_at).toLocaleString() : null],
                  ['Status', detailGP.registration_status || 'pending'],
                  ['Approved at', detailGP.approved_at ? new Date(detailGP.approved_at).toLocaleString() : null],
                  ['Trial ends', detailGP.trial_ends_at ? new Date(detailGP.trial_ends_at).toLocaleDateString() : null],
                  ['Rejection reason', detailGP.rejection_reason],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <p className="text-body-xs text-muted-foreground uppercase tracking-wide">{label}</p>
                    <p className="font-medium break-words">{(value as string) || '—'}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={!detailGP.certificate_url} onClick={() => openCredential(detailGP.certificate_url)}>
                  <FileText className="h-4 w-4 mr-2" /> Medical certificate
                </Button>
                <Button variant="outline" size="sm" disabled={!detailGP.id_proof_url} onClick={() => openCredential(detailGP.id_proof_url)}>
                  <ShieldCheck className="h-4 w-4 mr-2" /> ID proof
                </Button>
              </div>

              {canReview && detailGP.registration_status !== 'approved' && (
                <DialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => { setRejectGP(detailGP); setRejectReason(''); setDetailGP(null); }}>
                    Reject
                  </Button>
                  <Button onClick={() => { handleApprove(detailGP.id); setDetailGP(null); }}>
                    Approve & start 6-month trial
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject with reason */}
      <Dialog open={!!rejectGP} onOpenChange={(o) => !o && setRejectGP(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject registration</DialogTitle>
            <DialogDescription>
              {rejectGP?.full_name} will be notified of the reason on their status page.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. License number could not be verified with the state medical council"
            rows={4}
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejectGP(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim()}
              onClick={() => rejectGP && handleReject(rejectGP.id, rejectReason.trim())}
            >
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ResetUserPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        user={selectedGPForReset}
        userType="GP"
      />
    </div>
  );
};

export default GPManagement;
