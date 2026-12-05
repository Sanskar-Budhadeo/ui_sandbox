import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Loader2, Upload, Camera, Send, FileText, ClipboardList, Image as ImageIcon } from 'lucide-react';
import Webcam from 'react-webcam';

interface LabOrderDetailDialogProps {
  order: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'sample_collected', label: 'Sample Collected' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function LabOrderDetailDialog({ order, open, onOpenChange, onUpdated }: LabOrderDetailDialogProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const webcamRef = useRef<Webcam>(null);

  // Result form state
  const [resultValue, setResultValue] = useState('');
  const [resultNumeric, setResultNumeric] = useState('');
  const [unit, setUnit] = useState('');
  const [normalRange, setNormalRange] = useState('');
  const [isAbnormal, setIsAbnormal] = useState(false);
  const [interpretation, setInterpretation] = useState('');
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [attachmentUrls, setAttachmentUrls] = useState<string[]>([]);

  // Fetch existing result
  const { data: existingResult, isLoading: resultLoading, error: resultError, refetch: retryResult } = useQuery({
    queryKey: ['lab-result', order?.id],
    queryFn: async () => {
      if (!order?.id) return null;
      const { data, error } = await supabase
        .from('lab_test_results')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setResultValue(data.result_value || '');
        setResultNumeric(data.result_numeric?.toString() || '');
        setUnit(data.unit || '');
        setNormalRange(data.normal_range || '');
        setIsAbnormal(data.is_abnormal || false);
        setInterpretation(data.interpretation || '');
        setTechnicianNotes(data.technician_notes || '');
        setAttachmentUrls((data.attachment_urls as string[]) || []);
      }
      return data;
    },
    enabled: !!order?.id && open,
  });

  const updateStatus = async (newStatus: string) => {
    if (!order?.id) return;
    setStatusUpdating(true);
    try {
      const { error } = await supabase
        .from('lab_test_orders')
        .update({ status: newStatus })
        .eq('clinic_id', order.clinic_id)
        .eq('id', order.id);
      if (error) throw error;
      toast.success(`Status updated to ${newStatus.replace(/_/g, ' ')}`);
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'pdf';
      const path = `${order.clinic_id}/${order.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('lab-reports')
        .upload(path, file);
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('lab-reports').getPublicUrl(path);
      setAttachmentUrls(prev => [...prev, urlData.publicUrl]);
      toast.success('File uploaded');
    } catch (err: any) {
      toast.error('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const capturePhoto = async () => {
    if (!webcamRef.current) return;
    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) return;
    
    // Convert base64 to blob
    const res = await fetch(imageSrc);
    const blob = await res.blob();
    const file = new File([blob], `scan_${Date.now()}.jpg`, { type: 'image/jpeg' });
    await uploadFile(file);
    setShowCamera(false);
  };

  const saveResult = async () => {
    if (!order?.id || !user?.id || saving || uploading || resultLoading || resultError) return;
    setSaving(true);
    try {
      const payload = {
        order_id: order.id,
        result_value: resultValue || null,
        result_numeric: resultNumeric ? parseFloat(resultNumeric) : null,
        unit: unit || null,
        normal_range: normalRange || null,
        is_abnormal: isAbnormal,
        interpretation: interpretation || null,
        technician_notes: technicianNotes || null,
        attachment_urls: attachmentUrls.length > 0 ? attachmentUrls : null,
        entered_by: user.id,
        status: 'completed',
      };

      if (existingResult?.id) {
        const { error } = await supabase
          .from('lab_test_results')
          .update(payload)
          .eq('id', existingResult.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('lab_test_results')
          .insert(payload);
        if (error) throw error;
      }

      // Update order status to completed
      const { error: statusError } = await supabase
        .from('lab_test_orders')
        .update({ status: 'completed' })
        .eq('clinic_id', order.clinic_id)
        .eq('id', order.id);
      if (statusError) throw statusError;

      toast.success('Result saved successfully');
      onUpdated();
      onOpenChange(false);
    } catch (err: any) {
      toast.error('Failed to save: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const sendViaWhatsApp = () => {
    if (!order) return;
    const phone = order.patient_phone || order.patient?.phone;
    if (!phone) {
      toast.error('Patient phone number not available');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    const testName = order.test_name || 'Lab Test';
    let message = `Hello! Your lab test results for *${testName}* are ready.\n`;
    if (resultValue) message += `Result: ${resultValue}${unit ? ` ${unit}` : ''}\n`;
    if (normalRange) message += `Normal Range: ${normalRange}\n`;
    if (interpretation) message += `Interpretation: ${interpretation}\n`;
    if (attachmentUrls.length > 0) {
      message += `\nReport: ${attachmentUrls[0]}`;
    }
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConicalIcon className="h-5 w-5" />
            Lab Order Details
          </DialogTitle>
        </DialogHeader>

        {/* Order Info */}
        <div className="grid grid-cols-2 gap-4 text-sm border-b pb-4">
          <div>
            <span className="text-muted-foreground">Test:</span>
            <p className="font-medium">{order.test_name || '—'}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Patient:</span>
            <p className="font-medium">{order.patient?.full_name || '—'}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Ordered By:</span>
            <p className="font-medium">{order.doctor?.full_name || '—'}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Date:</span>
            <p className="font-medium">{order.created_at || order.ordered_at ? format(new Date(order.created_at || order.ordered_at), 'dd MMM yyyy HH:mm') : '—'}</p>
          </div>
        </div>

        {/* Status Update */}
        <div className="flex items-center gap-3">
          <Label className="text-sm font-medium">Status:</Label>
          <Select
            value={order.status}
            onValueChange={updateStatus}
            disabled={statusUpdating}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(s => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {statusUpdating && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>

        {resultError && <div role="alert" className="space-y-2 text-sm text-destructive"><p>Could not load the saved result. Retry before editing.</p><Button variant="outline" size="sm" onClick={() => void retryResult()}>Retry result</Button></div>}

        {/* Result Entry */}
        <Tabs defaultValue="manual" className="mt-2">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="manual" className="gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Manual
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-1.5">
              <Upload className="h-3.5 w-3.5" />
              Upload
            </TabsTrigger>
            <TabsTrigger value="scan" className="gap-1.5">
              <Camera className="h-3.5 w-3.5" />
              Scan
            </TabsTrigger>
          </TabsList>

          <TabsContent value="manual" className="space-y-3 mt-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Result Value</Label>
                <Input value={resultValue} onChange={e => setResultValue(e.target.value)} placeholder="e.g., Positive / 12.5" />
              </div>
              <div>
                <Label className="text-xs">Numeric Value</Label>
                <Input type="number" value={resultNumeric} onChange={e => setResultNumeric(e.target.value)} placeholder="e.g., 12.5" />
              </div>
              <div>
                <Label className="text-xs">Unit</Label>
                <Input value={unit} onChange={e => setUnit(e.target.value)} placeholder="e.g., mg/dL" />
              </div>
              <div>
                <Label className="text-xs">Normal Range</Label>
                <Input value={normalRange} onChange={e => setNormalRange(e.target.value)} placeholder="e.g., 4.0 - 11.0" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isAbnormal} onCheckedChange={setIsAbnormal} />
              <Label className="text-sm">Abnormal Result</Label>
            </div>
            <div>
              <Label className="text-xs">Interpretation</Label>
              <Textarea value={interpretation} onChange={e => setInterpretation(e.target.value)} placeholder="Clinical interpretation..." rows={2} />
            </div>
            <div>
              <Label className="text-xs">Technician Notes</Label>
              <Textarea value={technicianNotes} onChange={e => setTechnicianNotes(e.target.value)} placeholder="Additional notes..." rows={2} />
            </div>
          </TabsContent>

          <TabsContent value="upload" className="mt-3">
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-3">Upload PDF report or document</p>
              <Input
                type="file"
                disabled={uploading || saving}
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadFile(file);
                }}
                className="max-w-xs mx-auto"
              />
              {uploading && <Loader2 className="h-5 w-5 animate-spin mx-auto mt-3" />}
            </div>
            {attachmentUrls.length > 0 && (
              <div className="mt-3 space-y-2">
                <Label className="text-xs">Uploaded Files:</Label>
                {attachmentUrls.map((url, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate">
                      {url.split('/').pop()}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="scan" className="mt-3">
            {showCamera ? (
              <div className="space-y-3">
                <Webcam
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  className="w-full rounded-lg"
                  videoConstraints={{ facingMode: 'environment' }}
                />
                <div className="flex gap-2 justify-center">
                  <Button onClick={capturePhoto} size="sm">
                    <Camera className="h-4 w-4 mr-1" /> Capture
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowCamera(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <ImageIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground mb-3">Take a photo of the lab report</p>
                <Button variant="outline" onClick={() => setShowCamera(true)}>
                  <Camera className="h-4 w-4 mr-1" /> Open Camera
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t">
          <Button variant="outline" size="sm" onClick={sendViaWhatsApp} disabled={!resultValue && attachmentUrls.length === 0}>
            <Send className="h-4 w-4 mr-1" />
            Send via WhatsApp
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={saveResult} disabled={saving || uploading || resultLoading || !!resultError}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              Save Result
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FlaskConicalIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/>
      <path d="M8.5 2h7"/><path d="M7 16h10"/>
    </svg>
  );
}
