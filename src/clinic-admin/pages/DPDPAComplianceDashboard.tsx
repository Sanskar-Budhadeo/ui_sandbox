import { useState } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Shield, FileCheck, Clock, AlertTriangle, Plus, Eye, CheckCircle, XCircle, Loader2, Search } from 'lucide-react';
import { format, differenceInDays, addYears } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';

// ─── TYPES ───
interface ErasureRequest {
  id: string;
  clinic_id: string;
  patient_id: string;
  requested_by: string;
  request_type: string;
  status: string;
  reason: string;
  data_categories: string[];
  reviewed_by: string | null;
  reviewed_at: string | null;
  completed_at: string | null;
  rejection_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  patient?: { full_name: string } | null;
  requester?: { full_name: string } | null;
  reviewer?: { full_name: string } | null;
}

// ─── RETENTION POLICIES (static reference) ───
const RETENTION_POLICIES = [
  { category: 'Patient Photos', retentionYears: 7, legalBasis: 'Medical Records Act / IMC Guidelines', icon: '📸' },
  { category: 'Consent Forms', retentionYears: 3, legalBasis: 'DPDPA S.8(7) — 3 years post-withdrawal', icon: '📝' },
  { category: 'Invoices & Billing', retentionYears: 8, legalBasis: 'GST Act / Income Tax Act', icon: '🧾' },
  { category: 'Prescriptions', retentionYears: 5, legalBasis: 'Medical Council of India Guidelines', icon: '💊' },
  { category: 'Treatment Plans', retentionYears: 7, legalBasis: 'Medical Records Act', icon: '📋' },
  { category: 'Lab Reports', retentionYears: 5, legalBasis: 'Clinical Establishments Act', icon: '🔬' },
  { category: 'Communication Logs', retentionYears: 2, legalBasis: 'DPDPA S.8 — Purpose limitation', icon: '💬' },
  { category: 'AI Analysis Results', retentionYears: 5, legalBasis: 'Medical Records Act', icon: '🤖' },
];

const DATA_CATEGORY_OPTIONS = [
  'photos', 'consents', 'prescriptions', 'invoices', 'treatment_plans',
  'scan_reports', 'case_sheets', 'communication_logs', 'appointments',
];

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  in_review: 'bg-blue-100 text-blue-800 border-blue-200',
  approved: 'bg-green-100 text-green-800 border-green-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-100 text-red-800 border-red-200',
  signed: 'bg-green-100 text-green-800 border-green-200',
  expired: 'bg-red-100 text-red-800 border-red-200',
  withdrawn: 'bg-gray-100 text-gray-800 border-gray-200',
};

export default function DPDPAComplianceDashboard() {
  const { user, clinicId, loading: authLoading } = useClinicAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('consent-audit');

  // ─── CONSENT AUDIT ───
  const [consentStatusFilter, setConsentStatusFilter] = useState<string>('all');

  const { data: consents = [], isLoading: consentsLoading } = useQuery({
    queryKey: ['dpdpa-consents', clinicId, consentStatusFilter],
    queryFn: async () => {
      if (!clinicId) return [];
      // Get clinic patients then their consents
      const { data: patients } = await (supabase
        .from('clinic_patient_relationships') as any)
        .select('patient_id')
        .eq('clinic_id', clinicId);
      
      if (!patients?.length) return [];
      const patientIds = patients.map(p => p.patient_id);

      let query = (supabase
        .from('patient_consents') as any)
        .select(`
          *,
          template:consent_templates(template_name, template_description),
          patient:patient_id(full_name)
        `)
        .in('patient_id', patientIds)
        .order('created_at', { ascending: false });

      if (consentStatusFilter !== 'all') {
        query = query.eq('consent_status', consentStatusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const consentStats = {
    total: consents.length,
    signed: consents.filter((c: any) => c.consent_status === 'signed').length,
    expired: consents.filter((c: any) => c.consent_status === 'expired' || (c.expires_at && new Date(c.expires_at) < new Date())).length,
    withdrawn: consents.filter((c: any) => c.consent_status === 'withdrawn').length,
    pending: consents.filter((c: any) => c.consent_status === 'pending').length,
  };

  // ─── ERASURE REQUESTS ───
  const [showNewRequest, setShowNewRequest] = useState(false);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ErasureRequest | null>(null);
  const [newRequest, setNewRequest] = useState({
    patient_id: '',
    request_type: 'full_erasure',
    reason: '',
    data_categories: [] as string[],
  });
  const [patientSearch, setPatientSearch] = useState('');
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected' | 'completed'>('approved');
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: erasureRequests = [], isLoading: erasureLoading } = useQuery({
    queryKey: ['erasure-requests', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await (supabase
        .from('data_erasure_requests') as any)
        .select(`
          *,
          patient:patient_id(full_name),
          requester:requested_by(full_name),
          reviewer:reviewed_by(full_name)
        `)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as ErasureRequest[];
    },
    enabled: !!clinicId,
  });

  // Search patients for new request
  const { data: searchedPatients = [] } = useQuery({
    queryKey: ['patient-search-erasure', clinicId, patientSearch],
    queryFn: async () => {
      if (!clinicId || patientSearch.length < 2) return [];
      const patients = await searchClinicPatients(clinicId, patientSearch, 10);
      return patients.map(p => ({
        id: p.id,
        full_name: p.full_name,
        phone: p.phone
      }));
    },
    enabled: !!clinicId && patientSearch.length >= 2,
  });

  const createErasureMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !user) throw new Error('Missing context');
      const { error } = await (supabase.from('data_erasure_requests') as any).insert({
        clinic_id: clinicId,
        patient_id: newRequest.patient_id,
        requested_by: user.id,
        request_type: newRequest.request_type,
        reason: newRequest.reason,
        data_categories: newRequest.data_categories,
        status: 'pending',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['erasure-requests'] });
      setShowNewRequest(false);
      setNewRequest({ patient_id: '', request_type: 'full_erasure', reason: '', data_categories: [] });
      setPatientSearch('');
      toast({ title: 'Request Created', description: 'Data erasure request has been submitted.' });
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  const updateErasureMutation = useMutation({
    mutationFn: async ({ id, status, rejection_reason }: { id: string; status: string; rejection_reason?: string }) => {
      if (!user) throw new Error('Not authenticated');
      const updates: any = {
        status,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      };
      if (status === 'rejected' && rejection_reason) updates.rejection_reason = rejection_reason;
      if (status === 'completed') updates.completed_at = new Date().toISOString();
      const { error } = await (supabase.from('data_erasure_requests') as any)
        .update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['erasure-requests'] });
      setShowReviewDialog(false);
      setSelectedRequest(null);
      setRejectionReason('');
      toast({ title: 'Request Updated' });
    },
    onError: (e: Error) => toast({ title: 'Error', description: e.message, variant: 'destructive' }),
  });

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="sr-only">
          <Shield className="h-6 w-6 text-primary" />
          DPDPA Compliance Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Digital Personal Data Protection Act 2023 — Consent audit, data retention &amp; right-to-erasure management
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
          <TabsTrigger value="consent-audit" className="flex items-center gap-2">
            <FileCheck className="h-4 w-4" /> Consent Audit
          </TabsTrigger>
          <TabsTrigger value="data-retention" className="flex items-center gap-2">
            <Clock className="h-4 w-4" /> Data Retention
          </TabsTrigger>
          <TabsTrigger value="right-to-erasure" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Right to Erasure
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: CONSENT AUDIT ─── */}
        <TabsContent value="consent-audit" className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Total Consents', value: consentStats.total, sub: 'All records', icon: FileCheck, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
              { label: 'Signed', value: consentStats.signed, sub: 'Active consents', icon: CheckCircle, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
              { label: 'Expired', value: consentStats.expired, sub: 'Need renewal', icon: Clock, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
              { label: 'Withdrawn', value: consentStats.withdrawn, sub: 'Revoked consents', icon: XCircle, gradient: 'from-muted/50 to-muted/20', border: 'border-t-muted-foreground', iconBg: 'bg-muted', iconColor: 'text-muted-foreground' },
              { label: 'Pending', value: consentStats.pending, sub: 'Awaiting signature', icon: AlertTriangle, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
            ].map((card, i) => (
              <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className={cn('border-t-2 overflow-hidden', card.border)}>
                  <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                        <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                      </div>
                      <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                    </div>
                    <p className="text-xl font-bold text-foreground">{card.value}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Filter */}
          <div className="flex items-center gap-3">
            <Select value={consentStatusFilter} onValueChange={setConsentStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="signed">Signed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Consent Table */}
          <Card>
            <CardContent className="p-0">
              {consentsLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
              ) : consents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No consent records found</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Patient</TableHead>
                      <TableHead>Consent Template</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Signed Date</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead>Witness</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {consents.map((consent: any) => {
                      const isExpired = consent.expires_at && new Date(consent.expires_at) < new Date();
                      const effectiveStatus = isExpired && consent.consent_status === 'signed' ? 'expired' : consent.consent_status;
                      return (
                        <TableRow key={consent.id} className={isExpired ? 'bg-destructive/5' : ''}>
                          <TableCell className="font-medium">{consent.patient?.full_name || '—'}</TableCell>
                          <TableCell>{consent.template?.template_name || '—'}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={STATUS_COLORS[effectiveStatus] || ''}>
                              {effectiveStatus}
                            </Badge>
                          </TableCell>
                          <TableCell>{consent.signature_timestamp ? format(new Date(consent.signature_timestamp), 'dd MMM yyyy') : '—'}</TableCell>
                          <TableCell>
                            {consent.expires_at ? (
                              <span className={isExpired ? 'text-destructive font-medium' : ''}>
                                {format(new Date(consent.expires_at), 'dd MMM yyyy')}
                                {isExpired && ' ⚠️'}
                              </span>
                            ) : 'No expiry'}
                          </TableCell>
                          <TableCell>{consent.witness_name || '—'}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: DATA RETENTION POLICIES ─── */}
        <TabsContent value="data-retention" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Data Retention Schedule</CardTitle>
              <CardDescription>
                Retention periods per Indian regulatory requirements and DPDPA 2023 guidelines
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document Type</TableHead>
                    <TableHead>Retention Period</TableHead>
                    <TableHead>Legal Basis</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {RETENTION_POLICIES.map(policy => (
                    <TableRow key={policy.category}>
                      <TableCell className="font-medium">
                        <span className="mr-2">{policy.icon}</span>
                        {policy.category}
                      </TableCell>
                      <TableCell>{policy.retentionYears} years</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[300px]">{policy.legalBasis}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          Active
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Compliance Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center">
                    <CheckCircle className="h-5 w-5 text-green-700" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Compliant Categories</p>
                    <p className="text-2xl font-bold text-scoring-excellent">{RETENTION_POLICIES.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-amber-700" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Longest Retention</p>
                    <p className="text-2xl font-bold">8 years</p>
                    <p className="text-xs text-muted-foreground">Invoices (GST)</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
                    <Shield className="h-5 w-5 text-blue-700" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">DPDPA Status</p>
                    <p className="text-lg font-bold text-primary">Configured</p>
                    <p className="text-xs text-muted-foreground">All policies active</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ─── TAB 3: RIGHT TO ERASURE ─── */}
        <TabsContent value="right-to-erasure" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Erasure Request Queue</h3>
              <p className="text-sm text-muted-foreground">DPDPA Section 12 — Right to erasure of personal data</p>
            </div>
            <Button onClick={() => setShowNewRequest(true)} className="gap-2">
              <Plus className="h-4 w-4" /> New Request
            </Button>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: 'Total', value: erasureRequests.length },
              { label: 'Pending', value: erasureRequests.filter(r => r.status === 'pending').length, color: 'text-scoring-average' },
              { label: 'In Review', value: erasureRequests.filter(r => r.status === 'in_review').length, color: 'text-blue-600' },
              { label: 'Completed', value: erasureRequests.filter(r => r.status === 'completed').length, color: 'text-scoring-excellent' },
              { label: 'Rejected', value: erasureRequests.filter(r => r.status === 'rejected').length, color: 'text-scoring-poor' },
            ].map(s => (
              <Card key={s.label}>
                <CardContent className="pt-4 pb-3 px-4 text-center">
                  <p className={`text-2xl font-bold ${s.color || 'text-foreground'}`}>{s.value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Requests Table */}
          <Card>
            <CardContent className="p-0">
              {erasureLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
              ) : erasureRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No erasure requests yet</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Patient</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Categories</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {erasureRequests.map(req => (
                      <TableRow key={req.id}>
                        <TableCell className="font-medium">{req.patient?.full_name || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {req.request_type.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {req.data_categories?.slice(0, 3).map(c => (
                              <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>
                            ))}
                            {(req.data_categories?.length || 0) > 3 && (
                              <Badge variant="secondary" className="text-xs">+{req.data_categories.length - 3}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={STATUS_COLORS[req.status] || ''}>
                            {req.status.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{format(new Date(req.created_at), 'dd MMM yyyy')}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { setSelectedRequest(req); setShowReviewDialog(true); }}
                          >
                            <Eye className="h-4 w-4 mr-1" /> Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── NEW REQUEST DIALOG ─── */}
      <Dialog open={showNewRequest} onOpenChange={setShowNewRequest}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Erasure Request</DialogTitle>
            <DialogDescription>Submit a data erasure request per DPDPA Section 12</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Patient Search */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Patient</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patient by name..."
                  value={patientSearch}
                  onChange={e => { setPatientSearch(e.target.value); setNewRequest(p => ({ ...p, patient_id: '' })); }}
                  className="pl-9"
                />
              </div>
              {searchedPatients.length > 0 && !newRequest.patient_id && (
                <div className="border rounded-md max-h-32 overflow-y-auto">
                  {searchedPatients.map((p: any) => (
                    <button
                      key={p.id}
                      className="w-full text-left px-3 py-2 hover:bg-muted text-sm"
                      onClick={() => { setNewRequest(prev => ({ ...prev, patient_id: p.id })); setPatientSearch(p.full_name); }}
                    >
                      {p.full_name} {p.phone && <span className="text-muted-foreground">• {p.phone}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Request Type</label>
              <Select value={newRequest.request_type} onValueChange={v => setNewRequest(p => ({ ...p, request_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_erasure">Full Erasure</SelectItem>
                  <SelectItem value="partial_erasure">Partial Erasure</SelectItem>
                  <SelectItem value="data_export">Data Export (Portability)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Data Categories</label>
              <div className="grid grid-cols-2 gap-2">
                {DATA_CATEGORY_OPTIONS.map(cat => (
                  <label key={cat} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={newRequest.data_categories.includes(cat)}
                      onCheckedChange={checked => {
                        setNewRequest(p => ({
                          ...p,
                          data_categories: checked
                            ? [...p.data_categories, cat]
                            : p.data_categories.filter(c => c !== cat),
                        }));
                      }}
                    />
                    {cat.replace(/_/g, ' ')}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Reason</label>
              <Textarea
                placeholder="Reason for erasure request..."
                value={newRequest.reason}
                onChange={e => setNewRequest(p => ({ ...p, reason: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewRequest(false)}>Cancel</Button>
            <Button
              onClick={() => createErasureMutation.mutate()}
              disabled={!newRequest.patient_id || !newRequest.reason || createErasureMutation.isPending}
            >
              {createErasureMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── REVIEW DIALOG ─── */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review Erasure Request</DialogTitle>
            <DialogDescription>Review and process this data erasure request</DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Patient</p>
                  <p className="font-medium">{selectedRequest.patient?.full_name || '—'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Request Type</p>
                  <p className="font-medium">{selectedRequest.request_type.replace(/_/g, ' ')}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <Badge variant="outline" className={STATUS_COLORS[selectedRequest.status] || ''}>
                    {selectedRequest.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Submitted</p>
                  <p className="font-medium">{format(new Date(selectedRequest.created_at), 'dd MMM yyyy')}</p>
                </div>
              </div>

              <div>
                <p className="text-sm text-muted-foreground">Categories</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedRequest.data_categories?.map(c => (
                    <Badge key={c} variant="secondary">{c.replace(/_/g, ' ')}</Badge>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm text-muted-foreground">Reason</p>
                <p className="text-sm mt-1">{selectedRequest.reason}</p>
              </div>

              {selectedRequest.rejection_reason && (
                <div>
                  <p className="text-sm text-muted-foreground">Rejection Reason</p>
                  <p className="text-sm mt-1 text-destructive">{selectedRequest.rejection_reason}</p>
                </div>
              )}

              {/* Actions — only show for actionable statuses */}
              {['pending', 'in_review', 'approved'].includes(selectedRequest.status) && (
                <div className="space-y-3 border-t pt-3">
                  <div className="flex gap-2">
                    {selectedRequest.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateErasureMutation.mutate({ id: selectedRequest.id, status: 'in_review' })}
                        disabled={updateErasureMutation.isPending}
                      >
                        Start Review
                      </Button>
                    )}
                    {['pending', 'in_review'].includes(selectedRequest.status) && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => updateErasureMutation.mutate({ id: selectedRequest.id, status: 'approved' })}
                          disabled={updateErasureMutation.isPending}
                          className="gap-1"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => { setReviewAction('rejected'); }}
                          disabled={updateErasureMutation.isPending}
                          className="gap-1"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </>
                    )}
                    {selectedRequest.status === 'approved' && (
                      <Button
                        size="sm"
                        onClick={() => updateErasureMutation.mutate({ id: selectedRequest.id, status: 'completed' })}
                        disabled={updateErasureMutation.isPending}
                        className="gap-1"
                      >
                        <CheckCircle className="h-3.5 w-3.5" /> Mark Completed
                      </Button>
                    )}
                  </div>

                  {reviewAction === 'rejected' && (
                    <div className="space-y-2">
                      <Textarea
                        placeholder="Reason for rejection..."
                        value={rejectionReason}
                        onChange={e => setRejectionReason(e.target.value)}
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          updateErasureMutation.mutate({
                            id: selectedRequest.id,
                            status: 'rejected',
                            rejection_reason: rejectionReason,
                          });
                          setReviewAction('approved');
                        }}
                        disabled={!rejectionReason || updateErasureMutation.isPending}
                      >
                        Confirm Rejection
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
