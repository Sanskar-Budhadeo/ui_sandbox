import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Search, FileText, MessageSquare, TrendingUp, Clock, CheckCircle, XCircle, ArrowRight, IndianRupee } from 'lucide-react';
import { format } from 'date-fns';
import { QuotationEditorDialog } from '../components/counselling/QuotationEditorDialog';
import { RecommendationsList } from '../components/counselling/RecommendationsList';
import { ObservationsPanel } from '../components/counselling/ObservationsPanel';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function CounsellingDashboard() {
  const { clinicId, clinic } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('quotations');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quotationDialogOpen, setQuotationDialogOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<any>(null);
  const [selectedQuotationForObs, setSelectedQuotationForObs] = useState<any>(null);

  // Fetch quotations
  const { data: quotations = [], isLoading: loadingQuotations } = useQuery({
    queryKey: ['patient-quotations', clinicId, selectedBranchId, statusFilter, searchQuery],
    enabled: !!clinicId,
    queryFn: async () => {
      let query = (supabase as any)
        .from('patient_quotations')
        .select(`
          *,
          patient:profiles!patient_quotations_patient_id_fkey(full_name, phone, email),
          counsellor:profiles!patient_quotations_assigned_counsellor_id_fkey(full_name),
          doctor:profiles!patient_quotations_referred_by_doctor_id_fkey(full_name),
          enquiry:patient_enquiries(full_name, phone, interested_services),
          items:quotation_items(*)
        `)
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });

      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      if (statusFilter !== 'all') query = query.eq('status', statusFilter);

      const { data, error } = await query;
      if (error) throw error;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (data || []).filter((r: any) =>
          r.patient?.full_name?.toLowerCase().includes(q) ||
          r.enquiry?.full_name?.toLowerCase().includes(q) ||
          r.quotation_number?.toLowerCase().includes(q)
        );
      }
      return data || [];
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch recommendations
  const { data: recommendations = [], isLoading: loadingRecs } = useQuery({
    queryKey: ['doctor-recommendations', clinicId, selectedBranchId],
    enabled: !!clinicId,
    queryFn: async () => {
      let query = (supabase as any)
        .from('doctor_recommendations')
        .select(`
          *,
          patient:profiles!doctor_recommendations_patient_id_fkey(full_name, phone),
          doctor:profiles!doctor_recommendations_doctor_id_fkey(full_name),
          counsellor:profiles!doctor_recommendations_assigned_counsellor_id_fkey(full_name),
          procedures:recommendation_procedures(*)
        `)
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Stats
  const totalQuotations = quotations.length;
  const draftCount = quotations.filter((q: any) => q.status === 'draft').length;
  const sentCount = quotations.filter((q: any) => q.status === 'sent').length;
  const convertedCount = quotations.filter((q: any) => q.status === 'converted').length;
  const totalValue = quotations.reduce((s: number, q: any) => s + (Number(q.total_amount) || 0), 0);
  const pendingRecs = recommendations.filter((r: any) => r.status === 'pending').length;

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      draft: 'bg-muted text-muted-foreground',
      sent: 'bg-blue-100 text-blue-700',
      revised: 'bg-amber-100 text-amber-700',
      accepted: 'bg-green-100 text-green-700',
      rejected: 'bg-red-100 text-red-700',
      expired: 'bg-gray-100 text-gray-500',
      converted: 'bg-purple-100 text-purple-700',
    };
    return <Badge className={map[status] || 'bg-muted'}>{status}</Badge>;
  };

  const handleCreateFromRecommendation = (rec: any) => {
    setEditingQuotation({
      _fromRecommendation: rec,
      patient_id: rec.patient_id,
      clinic_id: clinicId,
      branch_id: selectedBranchId,
      referred_by_doctor_id: rec.doctor_id,
      items: rec.procedures?.map((p: any, i: number) => ({
        procedure_id: p.procedure_id,
        item_name: p.procedure_name,
        sessions: p.suggested_sessions || 1,
        quantity: 1,
        unit_price: 0,
        discount_amount: 0,
        tax_percent: 18,
        total_amount: 0,
        sort_order: i,
      })) || [],
    });
    setQuotationDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Counselling & Quotations</h1>
          <p className="text-sm text-muted-foreground">Manage patient quotations, doctor recommendations & counsellor observations</p>
        </div>
        <div className="flex items-center gap-3">
          <BranchSelect value={selectedBranchId} onChange={() => {}} />
          <Button onClick={() => { setEditingQuotation(null); setQuotationDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-1" /> New Quotation
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Quotations', value: totalQuotations, sub: 'All quotations', icon: FileText, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Drafts', value: draftCount, sub: 'Pending completion', icon: Clock, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
          { label: 'Sent', value: sentCount, sub: 'Awaiting response', icon: MessageSquare, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Converted', value: convertedCount, sub: 'Successfully closed', icon: CheckCircle, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Pipeline Value', value: `₹${totalValue.toLocaleString('en-IN')}`, sub: 'Total value', icon: IndianRupee, gradient: 'from-category-medicine/15 to-category-medicine/5', border: 'border-t-category-medicine', iconBg: 'bg-category-medicine/15', iconColor: 'text-category-medicine' },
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

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="quotations">Quotations</TabsTrigger>
          <TabsTrigger value="recommendations">
            Doctor Recommendations
            {pendingRecs > 0 && <Badge variant="destructive" className="ml-1.5 h-5 px-1.5 text-[10px]">{pendingRecs}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="observations">Observations</TabsTrigger>
        </TabsList>

        {/* Quotations Tab */}
        <TabsContent value="quotations" className="space-y-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by patient or quotation number..." className="pl-9" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="revised">Revised</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="converted">Converted</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation #</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Counsellor</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingQuotations ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
                ) : quotations.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No quotations found</TableCell></TableRow>
                ) : (
                  quotations.map((q: any) => (
                    <TableRow key={q.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setEditingQuotation(q); setQuotationDialogOpen(true); }}>
                      <TableCell className="font-mono text-xs">{q.quotation_number}</TableCell>
                      <TableCell className="font-medium">{q.patient?.full_name || q.enquiry?.full_name || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{q.counsellor?.full_name || '—'}</TableCell>
                      <TableCell>{q.items?.length || 0} items</TableCell>
                      <TableCell className="text-right font-medium">₹{Number(q.total_amount || 0).toLocaleString('en-IN')}</TableCell>
                      <TableCell>{statusBadge(q.status)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{q.valid_until ? format(new Date(q.valid_until), 'dd MMM yyyy') : '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(new Date(q.created_at), 'dd MMM')}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); setSelectedQuotationForObs(q); setActiveTab('observations'); }}>
                          <MessageSquare className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Recommendations Tab */}
        <TabsContent value="recommendations">
          <RecommendationsList
            recommendations={recommendations}
            isLoading={loadingRecs}
            onCreateQuotation={handleCreateFromRecommendation}
            clinicId={clinicId!}
          />
        </TabsContent>

        {/* Observations Tab */}
        <TabsContent value="observations">
          <ObservationsPanel
            clinicId={clinicId!}
            selectedQuotation={selectedQuotationForObs}
          />
        </TabsContent>
      </Tabs>

      {/* Quotation Editor Dialog */}
      <QuotationEditorDialog
        open={quotationDialogOpen}
        onOpenChange={setQuotationDialogOpen}
        quotation={editingQuotation}
        clinicId={clinicId!}
        branchId={selectedBranchId}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['patient-quotations'] });
          queryClient.invalidateQueries({ queryKey: ['doctor-recommendations'] });
        }}
      />
    </div>
  );
}
