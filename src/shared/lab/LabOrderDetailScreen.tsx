import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { printTranslated } from '@/lib/translation/documentTranslate';
import {
  ArrowLeft, FlaskConical, Loader2, Printer, Send, AlertTriangle,
  CheckCircle2, Clock, FileText, ExternalLink, Save,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { LabReportUploader } from './LabReportUploader';

export type LabOrderDetailMode = 'clinic-admin' | 'doctor' | 'consumer';

interface Props {
  mode: LabOrderDetailMode;
  /** Path to navigate back to (defaults to history.back). */
  backHref?: string;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'collected', label: 'Sample Collected' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_BADGE: Record<string, string> = {
  completed: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20',
  in_progress: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  collected: 'bg-category-cosmetic-light text-category-cosmetic',
  pending: 'bg-muted text-muted-foreground',
  cancelled: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20',
};

export function LabOrderDetailScreen({ mode, backHref }: Props) {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();

  const canEditAll = mode === 'clinic-admin';
  const canEditClinical = mode === 'clinic-admin' || mode === 'doctor';

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['lab-order-detail', orderId],
    queryFn: async () => {
      if (!orderId) return null;
      const { data: order, error: oErr } = await supabase
        .from('lab_test_orders')
        .select(`
          *,
          patient:profiles!lab_test_orders_patient_id_fkey(id, full_name, phone, email),
          doctor:profiles!lab_test_orders_doctor_id_fkey(id, full_name)
        `)
        .eq('id', orderId)
        .maybeSingle();
      if (oErr) throw oErr;
      if (!order) return null;

      const { data: results } = await supabase
        .from('lab_test_results')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true });

      return { order, results: results || [] };
    },
    enabled: !!orderId,
  });

  const order = data?.order as any;
  const results = (data?.results || []) as any[];
  const primary = results[0];

  // Editable form (single-result for now)
  const [draft, setDraft] = useState<any | null>(null);
  const editing = draft !== null;
  const startEdit = () => setDraft({
    result_value: primary?.result_value || '',
    result_numeric: primary?.result_numeric ?? '',
    unit: primary?.unit || '',
    normal_range: primary?.normal_range || '',
    is_abnormal: primary?.is_abnormal || false,
    abnormality_type: primary?.abnormality_type || '',
    interpretation: primary?.interpretation || '',
    technician_notes: primary?.technician_notes || '',
    attachment_urls: Array.isArray(primary?.attachment_urls) ? primary.attachment_urls : [],
  });
  const cancelEdit = () => setDraft(null);

  const [saving, setSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const updateStatus = async (newStatus: string) => {
    if (!order?.id) return;
    setStatusUpdating(true);
    try {
      const patch: any = { status: newStatus };
      if (newStatus === 'collected' && !order.collected_at) patch.collected_at = new Date().toISOString();
      if (newStatus === 'completed' && !order.completed_at) patch.completed_at = new Date().toISOString();
      const { error } = await supabase.from('lab_test_orders').update(patch).eq('id', order.id);
      if (error) throw error;
      toast.success(`Status updated to ${newStatus.replace(/_/g, ' ')}`);
      await refetch();
      qc.invalidateQueries({ queryKey: ['lab-orders-overview'] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  const saveResult = async () => {
    if (!order?.id || !user?.id || !draft) return;
    setSaving(true);
    try {
      const payload: any = {
        order_id: order.id,
        result_value: draft.result_value || null,
        result_numeric: draft.result_numeric === '' ? null : Number(draft.result_numeric),
        unit: draft.unit || null,
        normal_range: draft.normal_range || null,
        is_abnormal: !!draft.is_abnormal,
        abnormality_type: draft.abnormality_type || null,
        interpretation: draft.interpretation || null,
        technician_notes: draft.technician_notes || null,
        attachment_urls: Array.isArray(draft.attachment_urls) ? draft.attachment_urls : [],
        entered_by: user.id,
        status: 'completed',
      };
      // Doctor mode: limit fields to clinical edits + attachments only
      if (mode === 'doctor') {
        Object.keys(payload).forEach((k) => {
          if (!['order_id', 'interpretation', 'technician_notes', 'attachment_urls', 'entered_by'].includes(k)) {
            delete payload[k];
          }
        });
      }

      if (primary?.id) {
        const { error } = await supabase.from('lab_test_results').update(payload).eq('id', primary.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('lab_test_results').insert(payload);
        if (error) throw error;
      }

      if (canEditAll && order.status !== 'completed') {
        await supabase.from('lab_test_orders')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .eq('id', order.id);
      }

      toast.success('Result saved');
      setDraft(null);
      await refetch();
      qc.invalidateQueries({ queryKey: ['lab-orders-overview'] });
    } catch (e: any) {
      toast.error('Failed to save: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const sendWhatsApp = () => {
    if (!order) return;
    const phone = order.patient?.phone;
    if (!phone) return toast.error('Patient phone unavailable');
    const clean = String(phone).replace(/\D/g, '');
    let msg = `Lab results for *${order.test_name || 'your test'}* are ready.\n`;
    if (primary?.result_value) msg += `Result: ${primary.result_value}${primary.unit ? ` ${primary.unit}` : ''}\n`;
    if (primary?.normal_range) msg += `Normal Range: ${primary.normal_range}\n`;
    if (primary?.interpretation) msg += `Interpretation: ${primary.interpretation}\n`;
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const goBack = () => (backHref ? navigate(backHref) : navigate(-1));

  const timeline = useMemo(() => {
    if (!order) return [] as Array<{ label: string; at: string | null }>;
    return [
      { label: 'Ordered', at: order.ordered_at || order.created_at },
      { label: 'Sample Collected', at: order.collected_at },
      { label: 'Completed', at: order.completed_at },
    ];
  }, [order]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-4 w-full">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-6 w-full">
        <Button variant="ghost" size="sm" onClick={goBack} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Lab order not found or you don't have access.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 w-full space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3">
          <Button aria-label="Go back" variant="ghost" size="icon" onClick={goBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-primary" />
              {order.test_name || 'Lab Order'}
            </h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs text-muted-foreground">{order.order_number ? `#${order.order_number}` : 'Lab order'}</span>
              <Badge variant="outline" className={STATUS_BADGE[order.status] || ''}>
                {String(order.status || '').replace(/_/g, ' ')}
              </Badge>
              {order.priority && order.priority !== 'routine' && (
                <Badge variant="outline" className="capitalize">{order.priority}</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <DocLanguageSelect />
          <Button variant="outline" size="sm" onClick={() => printTranslated(document.body)}>
            <Printer className="h-4 w-4 mr-1" /> Print
          </Button>
          {canEditClinical && (
            <Button variant="outline" size="sm" onClick={sendWhatsApp}>
              <Send className="h-4 w-4 mr-1" /> WhatsApp
            </Button>
          )}
        </div>
      </div>

      {/* Order info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Order Information</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          <Field label="Test" value={order.test_name} />
          <Field label="Category" value={order.test_category} />
          <Field label="Patient" value={order.patient?.full_name} />
          <Field label="Ordered By" value={order.doctor?.full_name} />
          <Field label="Ordered At" value={order.ordered_at ? format(new Date(order.ordered_at), 'dd MMM yyyy, HH:mm') : null} />
          <Field label="Priority" value={order.priority} />
          {order.clinical_notes && (
            <div className="col-span-2 md:col-span-3">
              <Label className="text-xs text-muted-foreground">Clinical Notes</Label>
              <p className="text-sm mt-1 whitespace-pre-wrap">{order.clinical_notes}</p>
            </div>
          )}
          {canEditAll && (
            <div className="col-span-2 md:col-span-3 flex items-center gap-3 pt-2 border-t">
              <Label className="text-xs">Update Status:</Label>
              <Select value={order.status} onValueChange={updateStatus} disabled={statusUpdating}>
                <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {statusUpdating && <Loader2 className="h-4 w-4 animate-spin" />}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results breakdown */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <CardTitle className="text-sm">Results & Interpretation</CardTitle>
          {canEditClinical && !editing && (
            <Button size="sm" variant="outline" onClick={startEdit}>
              {primary ? 'Edit Result' : 'Enter Result'}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {results.length === 0 && !editing && (
            <div className="text-sm text-muted-foreground bg-muted/30 rounded p-4 flex items-center gap-2">
              <Clock className="h-4 w-4" /> Results not yet entered.
            </div>
          )}

          {!editing && results.map((r, i) => (
            <ResultBlock key={r.id} result={r} index={i} testName={order.test_name} />
          ))}

          {editing && draft && (
            <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
              <Tabs defaultValue="manual">
                <TabsList className="grid w-full grid-cols-2 max-w-sm">
                  <TabsTrigger value="manual">Manual Entry</TabsTrigger>
                  <TabsTrigger value="upload">Upload Report</TabsTrigger>
                </TabsList>

                <TabsContent value="manual" className="space-y-3 pt-3">
                  {canEditAll && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">Result Value</Label>
                          <Input value={draft.result_value} onChange={(e) => setDraft({ ...draft, result_value: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs">Numeric Value</Label>
                          <Input type="number" value={draft.result_numeric} onChange={(e) => setDraft({ ...draft, result_numeric: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs">Unit</Label>
                          <Input value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs">Normal Range</Label>
                          <Input value={draft.normal_range} onChange={(e) => setDraft({ ...draft, normal_range: e.target.value })} />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Switch checked={draft.is_abnormal} onCheckedChange={(v) => setDraft({ ...draft, is_abnormal: v })} />
                        <Label className="text-sm">Abnormal Result</Label>
                        {draft.is_abnormal && (
                          <Select value={draft.abnormality_type || ''} onValueChange={(v) => setDraft({ ...draft, abnormality_type: v })}>
                            <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="critical">Critical</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </>
                  )}
                  <div>
                    <Label className="text-xs">Interpretation</Label>
                    <Textarea rows={3} value={draft.interpretation} onChange={(e) => setDraft({ ...draft, interpretation: e.target.value })} placeholder="Clinical interpretation visible to patient and clinician..." />
                  </div>
                  <div>
                    <Label className="text-xs">Technician Notes</Label>
                    <Textarea rows={2} value={draft.technician_notes} onChange={(e) => setDraft({ ...draft, technician_notes: e.target.value })} />
                  </div>
                </TabsContent>

                <TabsContent value="upload" className="pt-3">
                  <LabReportUploader
                    orderId={order.id}
                    patientId={order.patient_id}
                    clinicId={order.clinic_id}
                    existingUrls={draft.attachment_urls || []}
                    onChange={(next) => setDraft({ ...draft, attachment_urls: next })}
                  />
                </TabsContent>
              </Tabs>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button variant="ghost" size="sm" onClick={cancelEdit}>Cancel</Button>
                <Button size="sm" onClick={saveResult} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                  Save Result
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Activity Timeline</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {timeline.map((t) => (
            <div key={t.label} className="flex items-center gap-3 text-sm">
              {t.at ? (
                <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
              ) : (
                <Clock className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="font-medium w-40">{t.label}</span>
              <span className="text-muted-foreground">
                {t.at ? format(new Date(t.at), 'dd MMM yyyy, HH:mm') : '—'}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <p className="text-sm font-medium mt-0.5 capitalize">{value || '—'}</p>
    </div>
  );
}

function ResultBlock({ result, index, testName }: { result: any; index: number; testName?: string }) {
  const attachments = (Array.isArray(result.attachment_urls) ? result.attachment_urls : []) as string[];
  const abnormal = result.is_abnormal;
  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="font-medium text-sm">
          {testName || 'Test'} {index > 0 ? `#${index + 1}` : ''}
        </div>
        {abnormal && (
          <Badge className="bg-scoring-poor/10 text-scoring-poor border border-scoring-poor/20 gap-1">
            <AlertTriangle className="h-3 w-3" />
            {result.abnormality_type ? `Abnormal (${result.abnormality_type})` : 'Abnormal'}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
        <div>
          <Label className="text-xs text-muted-foreground">Result</Label>
          <p className={`font-semibold mt-0.5 ${abnormal ? 'text-scoring-poor' : 'text-scoring-excellent'}`}>
            {result.result_value || result.result_numeric || '—'}
            {result.unit && <span className="ml-1 text-muted-foreground font-normal">{result.unit}</span>}
          </p>
        </div>
        <Field label="Normal Range" value={result.normal_range} />
        <Field label="Status" value={result.status} />
      </div>

      {result.interpretation && (
        <div>
          <Label className="text-xs text-muted-foreground">Clinical Interpretation</Label>
          <p className="text-sm mt-1 whitespace-pre-wrap">{result.interpretation}</p>
        </div>
      )}

      {result.technician_notes && (
        <>
          <Separator />
          <div>
            <Label className="text-xs text-muted-foreground">Technician Notes</Label>
            <p className="text-sm mt-1 whitespace-pre-wrap">{result.technician_notes}</p>
          </div>
        </>
      )}

      {attachments.length > 0 && (
        <div>
          <Label className="text-xs text-muted-foreground mb-2 block">Attachments</Label>
          <div className="flex flex-wrap gap-2">
            {attachments.map((url, i) => (
              <Button key={i} asChild variant="outline" size="sm">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <FileText className="h-3 w-3 mr-1" /> Report {i + 1}
                  <ExternalLink className="h-3 w-3 ml-1" />
                </a>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default LabOrderDetailScreen;
