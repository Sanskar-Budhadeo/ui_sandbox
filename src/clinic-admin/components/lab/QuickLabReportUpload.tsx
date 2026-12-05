import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { LabReportUploader } from '@/shared/lab/LabReportUploader';
import { toast } from 'sonner';
import { Loader2, ExternalLink } from 'lucide-react';

interface Props { order: any | null; onClose: () => void; onSaved: () => void; }

export function QuickLabReportUpload({ order, onClose, onSaved }: Props) {
  const { user } = useAuth();
  const [urls, setUrls] = useState<string[]>([]);
  const [resultId, setResultId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!order) return;
    setLoading(true);
    supabase.from('lab_test_results').select('id, attachment_urls').eq('order_id', order.id)
      .order('created_at', { ascending: true }).limit(1).maybeSingle()
      .then(({ data }) => {
        setResultId(data?.id ?? null);
        setUrls(Array.isArray(data?.attachment_urls) ? (data!.attachment_urls as string[]) : []);
        setLoading(false);
      });
  }, [order]);

  const save = async () => {
    if (!order || !user?.id) return;
    if (!urls.length) { toast.error('Upload at least one report'); return; }
    setSaving(true);
    try {
      const payload: any = { order_id: order.id, attachment_urls: urls, entered_by: user.id, status: 'completed' };
      const { error } = resultId
        ? await supabase.from('lab_test_results').update(payload).eq('id', resultId)
        : await supabase.from('lab_test_results').insert(payload);
      if (error) throw error;
      const { error: oErr } = await supabase.from('lab_test_orders')
        .update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', order.id);
      if (oErr) throw oErr;
      toast.success('Lab report saved');
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error('Could not save report: ' + e.message);
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload Lab Report — {order?.test_name}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{order?.patient?.full_name}</p>
        {loading ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : order && (
          <LabReportUploader key={order.id + urls.length} orderId={order.id} patientId={order.patient_id}
            clinicId={order.clinic_id} existingUrls={urls} onChange={setUrls} />
        )}
        {urls.length > 0 && (
          <div className="space-y-1">
            {urls.map((u, i) => (
              <a key={u} href={u} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-primary underline">
                <ExternalLink className="h-3 w-3" /> View report {i + 1}
              </a>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || loading}>
            {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}Save &amp; mark completed
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
