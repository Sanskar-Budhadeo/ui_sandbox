import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import {
  Plus, Search, FileText, Clock, CheckCircle, XCircle,
  AlertCircle, DollarSign, Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';

interface InsuranceClaim {
  id: string;
  patient_id: string;
  doctor_id: string;
  insurance_provider: string;
  policy_number: string;
  member_id: string | null;
  claim_number: string | null;
  claim_type: string;
  claim_status: string;
  claimed_amount: number;
  approved_amount: number | null;
  settled_amount: number | null;
  treatment_date: string;
  treatment_description: string | null;
  created_at: string;
}

interface ClinicDoctor {
  user_id: string;
  full_name: string;
}

interface ClinicPatient {
  patient_id: string;
  full_name: string;
}

export default function ClinicAdminInsuranceClaims() {
  const { user, clinicId, loading: authLoading } = useClinicAdminAuth();
  const { setActions, clearActions } = useHeaderActionsSafe();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    patient_id: '',
    doctor_id: '',
    insurance_provider: '',
    policy_number: '',
    member_id: '',
    claim_type: 'reimbursement',
    claimed_amount: '',
    treatment_date: format(new Date(), 'yyyy-MM-dd'),
    treatment_description: '',
    diagnosis_codes: '',
    procedure_codes: '',
  });

  useEffect(() => {
    setActions(
      <Button size="sm" onClick={() => setIsDialogOpen(true)}>
        <Plus className="h-4 w-4 mr-2" />
        New Claim
      </Button>
    );
    return () => clearActions();
  }, []);

  // Fetch doctors in clinic
  const { data: doctors = [] } = useQuery({
    queryKey: ['clinic-doctors-for-claims', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('user_id, profiles!doctor_profiles_user_id_fkey(full_name)')
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return (data || []).map((d: any) => ({
        user_id: d.user_id,
        full_name: d.profiles?.full_name || 'Unknown Doctor',
      })) as ClinicDoctor[];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Fetch patients in clinic
  const { data: patients = [] } = useQuery({
    queryKey: ['clinic-patients-for-claims', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select('patient_id, patient:profiles!clinic_patient_relationships_patient_id_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .eq('relationship_status', 'active');
      if (error) throw error;
      return (data || []).map((d: any) => ({
        patient_id: d.patient_id,
        full_name: d.patient?.full_name || 'Unknown',
      })) as ClinicPatient[];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Fetch claims
  const { data: claims, isLoading } = useQuery({
    queryKey: ['clinic-insurance-claims', clinicId, statusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('insurance_claims')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('claim_status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as InsuranceClaim[];
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  const createClaimMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const { error } = await supabase
        .from('insurance_claims')
        .insert({
          clinic_id: clinicId,
          patient_id: formData.patient_id,
          doctor_id: formData.doctor_id,
          insurance_provider: formData.insurance_provider,
          policy_number: formData.policy_number,
          member_id: formData.member_id || null,
          claim_type: formData.claim_type,
          claimed_amount: parseFloat(formData.claimed_amount),
          treatment_date: formData.treatment_date,
          treatment_description: formData.treatment_description || null,
          diagnosis_codes: formData.diagnosis_codes ? formData.diagnosis_codes.split(',').map(c => c.trim()) : null,
          procedure_codes: formData.procedure_codes ? formData.procedure_codes.split(',').map(c => c.trim()) : null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Insurance claim created');
      queryClient.invalidateQueries({ queryKey: ['clinic-insurance-claims'] });
      setIsDialogOpen(false);
      setFormData({
        patient_id: '', doctor_id: '', insurance_provider: '', policy_number: '',
        member_id: '', claim_type: 'reimbursement', claimed_amount: '',
        treatment_date: format(new Date(), 'yyyy-MM-dd'), treatment_description: '',
        diagnosis_codes: '', procedure_codes: '',
      });
    },
    onError: () => toast.error('Failed to create claim'),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, approved_amount }: { id: string; status: string; approved_amount?: number }) => {
      const updateData: any = { claim_status: status };
      if (status === 'submitted') updateData.submission_date = new Date().toISOString().split('T')[0];
      else if (status === 'approved' && approved_amount !== undefined) {
        updateData.approved_amount = approved_amount;
        updateData.approval_date = new Date().toISOString().split('T')[0];
      } else if (status === 'settled') {
        updateData.settlement_date = new Date().toISOString().split('T')[0];
      }

      const { error } = await supabase.from('insurance_claims').update(updateData).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Claim status updated');
      queryClient.invalidateQueries({ queryKey: ['clinic-insurance-claims'] });
    },
    onError: () => toast.error('Failed to update status'),
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ReactNode }> = {
      draft: { variant: 'outline', icon: <FileText className="h-3 w-3" /> },
      submitted: { variant: 'secondary', icon: <Clock className="h-3 w-3" /> },
      under_review: { variant: 'secondary', icon: <AlertCircle className="h-3 w-3" /> },
      approved: { variant: 'default', icon: <CheckCircle className="h-3 w-3" /> },
      partially_approved: { variant: 'default', icon: <CheckCircle className="h-3 w-3" /> },
      rejected: { variant: 'destructive', icon: <XCircle className="h-3 w-3" /> },
      settled: { variant: 'default', icon: <DollarSign className="h-3 w-3" /> },
      appealed: { variant: 'outline', icon: <AlertCircle className="h-3 w-3" /> },
    };
    const config = variants[status] || variants.draft;
    return <Badge variant={config.variant} className="flex items-center gap-1">{config.icon}{status.replace('_', ' ')}</Badge>;
  };

  const getDoctorName = (doctorId: string) => doctors.find(d => d.user_id === doctorId)?.full_name || 'Unknown';
  const getPatientName = (patientId: string) => patients.find(p => p.patient_id === patientId)?.full_name || 'Unknown';

  const filteredClaims = claims?.filter(claim => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      claim.insurance_provider.toLowerCase().includes(search) ||
      claim.policy_number.toLowerCase().includes(search) ||
      claim.claim_number?.toLowerCase().includes(search) ||
      getDoctorName(claim.doctor_id).toLowerCase().includes(search) ||
      getPatientName(claim.patient_id).toLowerCase().includes(search)
    );
  });

  const stats = {
    total: claims?.length || 0,
    pending: claims?.filter(c => ['draft', 'submitted', 'under_review'].includes(c.claim_status)).length || 0,
    approved: claims?.filter(c => ['approved', 'partially_approved', 'settled'].includes(c.claim_status)).length || 0,
    totalClaimed: claims?.reduce((sum, c) => sum + c.claimed_amount, 0) || 0,
    totalSettled: claims?.reduce((sum, c) => sum + (c.settled_amount || 0), 0) || 0,
  };

  if (authLoading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Create Claim Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Insurance Claim</DialogTitle></DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Patient</Label>
                <Select value={formData.patient_id} onValueChange={(v) => setFormData({ ...formData, patient_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
                  <SelectContent>
                    {patients.map(p => (
                      <SelectItem key={p.patient_id} value={p.patient_id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Doctor</Label>
                <Select value={formData.doctor_id} onValueChange={(v) => setFormData({ ...formData, doctor_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                  <SelectContent>
                    {doctors.map(d => (
                      <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Claim Type</Label>
                <Select value={formData.claim_type} onValueChange={(v) => setFormData({ ...formData, claim_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cashless">Cashless</SelectItem>
                    <SelectItem value="reimbursement">Reimbursement</SelectItem>
                    <SelectItem value="pre_authorization">Pre-Authorization</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Insurance Provider</Label>
                <Input value={formData.insurance_provider} onChange={(e) => setFormData({ ...formData, insurance_provider: e.target.value })} placeholder="e.g., Star Health" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Policy Number</Label>
                <Input value={formData.policy_number} onChange={(e) => setFormData({ ...formData, policy_number: e.target.value })} placeholder="Policy/Card number" />
              </div>
              <div className="space-y-2">
                <Label>Member ID (Optional)</Label>
                <Input value={formData.member_id} onChange={(e) => setFormData({ ...formData, member_id: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Claimed Amount (₹)</Label>
                <Input type="number" value={formData.claimed_amount} onChange={(e) => setFormData({ ...formData, claimed_amount: e.target.value })} placeholder="0.00" />
              </div>
              <div className="space-y-2">
                <Label>Treatment Date</Label>
                <Input type="date" value={formData.treatment_date} onChange={(e) => setFormData({ ...formData, treatment_date: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Diagnosis Codes</Label>
                <Input value={formData.diagnosis_codes} onChange={(e) => setFormData({ ...formData, diagnosis_codes: e.target.value })} placeholder="e.g., L70.0, L20.9" />
              </div>
              <div className="space-y-2">
                <Label>Procedure Codes</Label>
                <Input value={formData.procedure_codes} onChange={(e) => setFormData({ ...formData, procedure_codes: e.target.value })} placeholder="Comma-separated" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Treatment Description</Label>
              <Textarea value={formData.treatment_description} onChange={(e) => setFormData({ ...formData, treatment_description: e.target.value })} placeholder="Describe the treatment..." rows={3} />
            </div>

            <Button className="w-full" onClick={() => createClaimMutation.mutate()}
              disabled={!formData.patient_id || !formData.doctor_id || !formData.insurance_provider || !formData.policy_number || !formData.claimed_amount}>
              Create Claim
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><FileText className="h-5 w-5 text-primary" /></div>
            <div><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total Claims</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-yellow-500/10"><Clock className="h-5 w-5 text-yellow-600" /></div>
            <div><p className="text-2xl font-bold">{stats.pending}</p><p className="text-xs text-muted-foreground">Pending</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/10"><CheckCircle className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-2xl font-bold">{stats.approved}</p><p className="text-xs text-muted-foreground">Approved</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10"><DollarSign className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-2xl font-bold">₹{stats.totalClaimed.toLocaleString()}</p><p className="text-xs text-muted-foreground">Total Claimed</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10"><DollarSign className="h-5 w-5 text-emerald-600" /></div>
            <div><p className="text-2xl font-bold">₹{stats.totalSettled.toLocaleString()}</p><p className="text-xs text-muted-foreground">Total Settled</p></div>
          </div>
        </Card>
      </div>

      {/* Filters + New Claim Button */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 flex-1">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by provider, policy, doctor, patient..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="max-w-sm" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filter by status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="under_review">Under Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="settled">Settled</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setIsDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Claim
        </Button>
      </div>

      {/* Claims List */}
      <Card>
        <div className="divide-y">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading claims...</div>
          ) : filteredClaims?.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No insurance claims found</p>
            </div>
          ) : (
            filteredClaims?.map((claim) => (
              <div key={claim.id} className="p-4 hover:bg-muted/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {getStatusBadge(claim.claim_status)}
                      <span className="text-sm font-medium">{claim.insurance_provider}</span>
                      {claim.claim_number && <span className="text-xs text-muted-foreground">#{claim.claim_number}</span>}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Patient: {getPatientName(claim.patient_id)}</span>
                      <span>Doctor: {getDoctorName(claim.doctor_id)}</span>
                      <span>Policy: {claim.policy_number}</span>
                      <span>Date: {format(new Date(claim.treatment_date), 'dd MMM yyyy')}</span>
                    </div>
                    {claim.treatment_description && (
                      <p className="text-sm text-muted-foreground line-clamp-1">{claim.treatment_description}</p>
                    )}
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-semibold">₹{claim.claimed_amount.toLocaleString()}</p>
                    {claim.approved_amount && <p className="text-sm text-green-600">Approved: ₹{claim.approved_amount.toLocaleString()}</p>}
                    {claim.settled_amount && <p className="text-sm text-emerald-600">Settled: ₹{claim.settled_amount.toLocaleString()}</p>}
                    <div className="flex gap-1 justify-end mt-2">
                      {claim.claim_status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ id: claim.id, status: 'submitted' })}>Submit</Button>
                      )}
                      {claim.claim_status === 'submitted' && (
                        <Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ id: claim.id, status: 'under_review' })}>Mark Review</Button>
                      )}
                      {claim.claim_status === 'under_review' && (
                        <Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ id: claim.id, status: 'approved', approved_amount: claim.claimed_amount })}>Approve</Button>
                      )}
                      {claim.claim_status === 'approved' && (
                        <Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ id: claim.id, status: 'settled' })}>Settle</Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
