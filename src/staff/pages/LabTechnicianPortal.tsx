import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  FlaskConical, Clock, CheckCircle, User, Calendar,
  AlertTriangle, Loader2, Search, FileText, Upload, X,
} from 'lucide-react';
import { format } from 'date-fns';
import { StaffTaskBoard } from '../components/StaffTaskBoard';
import { resolveClinicId } from '@/shared/hooks/usePatientSearch';
import { useOptionalBranchContext } from '@/contexts/BranchContext';

interface LabOrder {
  id: string;
  order_number: string;
  test_name: string;
  test_category: string | null;
  priority: string;
  status: string;
  ordered_at: string;
  clinical_notes: string | null;
  appointment_id?: string | null;
  patient?: { full_name: string };
  doctor?: { full_name: string };
}

interface ResultFormData {
  result_value: string;
  result_numeric: string;
  unit: string;
  normal_range: string;
  is_abnormal: boolean;
  abnormality_type: string;
  interpretation: string;
  technician_notes: string;
}

export const LabTechnicianPortal: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedOrder, setSelectedOrder] = useState<LabOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [resultForm, setResultForm] = useState<ResultFormData>({
    result_value: '', result_numeric: '', unit: '', normal_range: '',
    is_abnormal: false, abnormality_type: '', interpretation: '', technician_notes: '',
  });

  const branchCtx = useOptionalBranchContext();
  const branchId = branchCtx?.selectedBranchId && branchCtx.selectedBranchId !== 'all' ? branchCtx.selectedBranchId : null;
  const [clinicId, setClinicId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setClinicId(data.user ? await resolveClinicId(data.user.id) : null);
    })();
  }, []);

  useEffect(() => { if (clinicId !== undefined) loadOrders(); }, [activeTab, clinicId, branchId]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('lab_test_orders')
        .select(`
          id, order_number, test_name, test_category, priority, status, 
          ordered_at, clinical_notes, appointment_id,
          patient:profiles!lab_test_orders_patient_id_fkey(full_name),
          doctor:profiles!lab_test_orders_doctor_id_fkey(full_name)
        `)
        .order('ordered_at', { ascending: activeTab === 'pending' });

      if (!clinicId) { setOrders([]); return; }
      query = query.eq('clinic_id', clinicId);
      if (branchId) query = query.eq('branch_id', branchId);

      if (activeTab === 'pending') {
        query = query.in('status', ['pending', 'collected']);
      } else if (activeTab === 'in_progress') {
        query = query.eq('status', 'in_progress');
      } else {
        query = query.eq('status', 'completed');
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error('Error loading orders:', error);
      toast.error('Failed to load lab orders');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkCollected = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('lab_test_orders')
        .update({ status: 'collected', collected_at: new Date().toISOString() })
        .eq('id', orderId);
      if (error) throw error;
      toast.success('Sample marked as collected');
      loadOrders();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update order');
    }
  };

  const handleStartProcessing = async (order: LabOrder) => {
    try {
      const { error } = await supabase
        .from('lab_test_orders')
        .update({ status: 'in_progress' })
        .eq('id', order.id);
      if (error) throw error;
      setSelectedOrder(order);
      setUploadedFiles([]);
      setResultForm({
        result_value: '', result_numeric: '', unit: '', normal_range: '',
        is_abnormal: false, abnormality_type: '', interpretation: '', technician_notes: '',
      });
    } catch (error: any) {
      toast.error(error.message || 'Failed to start processing');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(f => f.size <= 10 * 1024 * 1024); // 10MB limit
    if (validFiles.length < files.length) {
      toast.error('Some files exceed 10MB limit');
    }
    setUploadedFiles(prev => [...prev, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const uploadFiles = async (orderId: string): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of uploadedFiles) {
      const ext = file.name.split('.').pop();
      const path = `${orderId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage
        .from('lab-reports')
        .upload(path, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage
        .from('lab-reports')
        .getPublicUrl(path);
      urls.push(urlData.publicUrl);
    }
    return urls;
  };

  const sendWhatsAppNotification = async (orderId: string) => {
    try {
      await supabase.functions.invoke('send-lab-report-notification', {
        body: { order_id: orderId },
      });
    } catch (error) {
      console.error('WhatsApp notification failed:', error);
      // Non-blocking - don't fail the whole submission
    }
  };

  const handleSubmitResult = async () => {
    if (!selectedOrder) return;
    if (!resultForm.result_value && !resultForm.result_numeric) {
      toast.error('Please enter a result value');
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Upload files if any
      let attachmentUrls: string[] = [];
      if (uploadedFiles.length > 0) {
        setUploading(true);
        attachmentUrls = await uploadFiles(selectedOrder.id);
        setUploading(false);
      }

      // Insert result
      const { error: resultError } = await supabase
        .from('lab_test_results')
        .insert({
          order_id: selectedOrder.id,
          result_value: resultForm.result_value || null,
          result_numeric: resultForm.result_numeric ? parseFloat(resultForm.result_numeric) : null,
          unit: resultForm.unit || null,
          normal_range: resultForm.normal_range || null,
          is_abnormal: resultForm.is_abnormal,
          abnormality_type: resultForm.is_abnormal ? resultForm.abnormality_type : null,
          interpretation: resultForm.interpretation || null,
          technician_notes: resultForm.technician_notes || null,
          attachment_urls: attachmentUrls.length > 0 ? attachmentUrls : null,
          entered_by: user?.id,
          finalized_by: user?.id,
          finalized_at: new Date().toISOString(),
          status: 'completed',
        });
      if (resultError) throw resultError;

      // Update order status
      const { error: orderError } = await supabase
        .from('lab_test_orders')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', selectedOrder.id);
      if (orderError) throw orderError;

      // Send WhatsApp notification (non-blocking)
      sendWhatsAppNotification(selectedOrder.id);

      toast.success('Result finalized — linked reports and the patient app are updated');
      setSelectedOrder(null);
      loadOrders();
    } catch (error: any) {
      console.error('Error submitting result:', error);
      toast.error(error.message || 'Failed to submit result');
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  const filteredOrders = orders.filter(order => {
    const searchLower = searchQuery.toLowerCase();
    return (
      order.order_number.toLowerCase().includes(searchLower) ||
      order.test_name.toLowerCase().includes(searchLower) ||
      order.patient?.full_name?.toLowerCase().includes(searchLower)
    );
  });

  const getPriorityBadge = (priority: string) => {
    const styles: Record<string, string> = {
      routine: 'bg-gray-100 text-gray-700',
      urgent: 'bg-amber-100 text-amber-700',
      stat: 'bg-red-100 text-red-700',
    };
    return styles[priority] || 'bg-gray-100 text-gray-700';
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      collected: 'bg-blue-100 text-blue-700',
      in_progress: 'bg-purple-100 text-purple-700',
      completed: 'bg-green-100 text-green-700',
    };
    return styles[status] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Lab</h1>
          <p className="text-muted-foreground">Collect samples, enter results, send them back to the doctor</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search orders..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-64"
            />
          </div>
        </div>
      </div>

      <StaffTaskBoard
        quickLinks={[
          { label: 'Patient visits calendar', description: 'See who is coming in today', to: '/staff/calendar' },
          { label: 'Daily tasks', description: 'Opening and closing checks', to: '/staff/tasks' },
        ]}
      />

      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground">
          Results you save here go straight to the doctor's report view and to the patient's own
          app under their reports — no separate sharing step needed.
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" className="flex items-center gap-2">
            <Clock className="h-4 w-4" /> Pending
          </TabsTrigger>
          <TabsTrigger value="in_progress" className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4" /> In Progress
          </TabsTrigger>
          <TabsTrigger value="completed" className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4" /> Completed
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredOrders.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <FlaskConical className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-40" />
                <p className="text-muted-foreground">No orders in this queue</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {filteredOrders.map(order => (
                <Card key={order.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="font-mono text-sm text-muted-foreground">{order.order_number}</span>
                          {order.appointment_id && <Badge variant="outline" className="text-[10px]">Booked from appointment</Badge>}
                          <Badge className={getPriorityBadge(order.priority)}>{order.priority}</Badge>
                          <Badge className={getStatusBadge(order.status)}>{order.status.replace('_', ' ')}</Badge>
                        </div>
                        <h3 className="font-semibold text-lg">{order.test_name}</h3>
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <User className="h-4 w-4" /> {order.patient?.full_name || 'Unknown'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" /> {format(new Date(order.ordered_at), 'MMM d, h:mm a')}
                          </span>
                        </div>
                        {order.clinical_notes && (
                          <div className="mt-3 p-2 bg-muted/50 rounded text-sm">
                            <span className="font-medium">Clinical Notes:</span> {order.clinical_notes}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {order.status === 'pending' && (
                          <Button variant="outline" size="sm" onClick={() => handleMarkCollected(order.id)}>
                            Mark Collected
                          </Button>
                        )}
                        {(order.status === 'collected' || order.status === 'in_progress') && (
                          <Button size="sm" onClick={() => handleStartProcessing(order)}>
                            <FlaskConical className="h-4 w-4 mr-2" /> Enter Result
                          </Button>
                        )}
                        {order.status === 'completed' && (
                          <Button variant="outline" size="sm" onClick={() => navigate(`/staff/lab/${order.id}`)}>
                            <FileText className="h-4 w-4 mr-2" /> View Result
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/staff/lab/${order.id}`)}>
                          Open
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Result Entry Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enter Result: {selectedOrder?.test_name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="result_value">Result Value</Label>
                <Input id="result_value" value={resultForm.result_value}
                  onChange={(e) => setResultForm({ ...resultForm, result_value: e.target.value })}
                  placeholder="e.g., Positive, Negative" />
              </div>
              <div>
                <Label htmlFor="result_numeric">Numeric Value</Label>
                <Input id="result_numeric" type="number" step="0.01" value={resultForm.result_numeric}
                  onChange={(e) => setResultForm({ ...resultForm, result_numeric: e.target.value })}
                  placeholder="e.g., 45.5" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="unit">Unit</Label>
                <Input id="unit" value={resultForm.unit}
                  onChange={(e) => setResultForm({ ...resultForm, unit: e.target.value })}
                  placeholder="e.g., mg/dL, mm/hr" />
              </div>
              <div>
                <Label htmlFor="normal_range">Normal Range</Label>
                <Input id="normal_range" value={resultForm.normal_range}
                  onChange={(e) => setResultForm({ ...resultForm, normal_range: e.target.value })}
                  placeholder="e.g., 0-20" />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <Label htmlFor="is_abnormal" className="font-medium">Mark as Abnormal</Label>
              </div>
              <Switch id="is_abnormal" checked={resultForm.is_abnormal}
                onCheckedChange={(checked) => setResultForm({ ...resultForm, is_abnormal: checked })} />
            </div>

            {resultForm.is_abnormal && (
              <div>
                <Label htmlFor="abnormality_type">Abnormality Type</Label>
                <Input id="abnormality_type" value={resultForm.abnormality_type}
                  onChange={(e) => setResultForm({ ...resultForm, abnormality_type: e.target.value })}
                  placeholder="e.g., High, Low, Critical" />
              </div>
            )}

            <div>
              <Label htmlFor="interpretation">Interpretation</Label>
              <Textarea id="interpretation" value={resultForm.interpretation}
                onChange={(e) => setResultForm({ ...resultForm, interpretation: e.target.value })}
                placeholder="Clinical interpretation of the result..." rows={2} />
            </div>

            <div>
              <Label htmlFor="technician_notes">Technician Notes</Label>
              <Textarea id="technician_notes" value={resultForm.technician_notes}
                onChange={(e) => setResultForm({ ...resultForm, technician_notes: e.target.value })}
                placeholder="Any additional notes..." rows={2} />
            </div>

            {/* File Upload Section */}
            <div className="border rounded-lg p-4 space-y-3">
              <Label className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Upload Report Files (PDF/Images)
              </Label>
              <Input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="text-sm"
              />
              {uploadedFiles.length > 0 && (
                <div className="space-y-1">
                  {uploadedFiles.map((file, i) => (
                    <div key={i} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded">
                      <span className="truncate">{file.name} ({(file.size / 1024).toFixed(0)}KB)</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeFile(i)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-body-xs text-muted-foreground">
                Attach the scanned report or photos of the findings. Each file is filed against the patient once you finalize.
              </p>
            </div>

            <div className="rounded-lg border border-primary/25 bg-accent/50 p-3">
              <p className="text-body-xs text-muted-foreground">
                Finalizing marks the test order complete and adds these findings and files to the patient's lab reports,
                so the doctor's reports and the patient app update on their own.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedOrder(null)}>Cancel</Button>
            <Button onClick={handleSubmitResult} disabled={submitting || uploading}>
              {(submitting || uploading) ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{uploading ? 'Uploading files...' : 'Finalizing...'}</>
              ) : (
                <><CheckCircle className="h-4 w-4 mr-2" />Finalize &amp; publish result</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
