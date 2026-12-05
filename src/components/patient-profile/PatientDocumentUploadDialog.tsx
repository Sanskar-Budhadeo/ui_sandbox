import { useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Camera, Loader2 } from 'lucide-react';
import { queueDocumentOcr } from '@/lib/patients/documentOcr';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  clinicId: string;
  onSaved: () => void;
}

export default function PatientDocumentUploadDialog({ open, onOpenChange, patientId, clinicId, onSaved }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState('general');
  const [saving, setSaving] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);

  const save = async () => {
    if (!files.length || !clinicId) return;
    setSaving(true);
    const saved: string[] = [];
    let failed = 0;
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error('Please sign in again to upload documents.');
      for (const file of files) {
        const id = crypto.randomUUID();
        const extension = file.type === 'application/pdf' ? 'pdf' : file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
        const path = `${clinicId}/${patientId}/${id}.${extension}`;
        let uploaded = false;
        try {
          const { error: uploadError } = await supabase.storage.from('historical-records').upload(path, file, { contentType: file.type, upsert: false });
          if (uploadError) throw uploadError;
          uploaded = true;
          const { error } = await supabase.from('patient_documents').insert({
            id, patient_id: patientId, clinic_id: clinicId, doctor_id: auth.user.id,
            document_name: file.name, document_category: category,
            document_type: file.type === 'application/pdf' ? 'pdf' : 'image',
            file_url: `historical-records/${path}`, file_size: file.size, mime_type: file.type,
            source: 'patient_profile', is_active: true, is_external: true,
          });
          if (error) throw error;
          saved.push(id);
        } catch {
          failed++;
          if (uploaded) await supabase.storage.from('historical-records').remove([path]);
        }
      }
      // Dispatch only after every selected file has finished uploading/linking.
      if (saved.length) {
        try { await queueDocumentOcr(clinicId, saved); toast.success(`${saved.length} document${saved.length === 1 ? '' : 's'} uploaded. OCR queued in the background.`); }
        catch { toast.warning('Files uploaded, but OCR could not be queued. Use the OCR icon to retry.'); }
        setFiles([]); onOpenChange(false); onSaved();
      }
      if (failed) toast.error(`${failed} file${failed === 1 ? '' : 's'} could not be uploaded. Successfully saved files were retained.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not upload documents.');
    } finally { setSaving(false); }
  };

  const choose = (next: File[]) => {
    if (!next.length) return;
    if (next.length > 200) { toast.error('Select up to 200 files per batch.'); return; }
    if (next.some(file => file.type !== 'application/pdf' && !file.type.startsWith('image/'))) { toast.error('Choose PDFs or images.'); return; }
    if (next.some(file => file.size > 20 * 1024 * 1024)) { toast.error('Each file must be 20 MB or smaller.'); return; }
    setFiles(next);
  };

  return <Dialog open={open} onOpenChange={value => { if (!saving) { if (!value) setFiles([]); onOpenChange(value); } }}>
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle>Upload patient document</DialogTitle></DialogHeader>
      <div className="space-y-4">
        <label className="block space-y-2 text-sm font-medium">Category
          <Select value={category} onValueChange={setCategory} disabled={saving}>
            <SelectTrigger aria-label="Upload category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="general">General document</SelectItem>
              <SelectItem value="historical_case_sheet">Historical case sheet</SelectItem>
              <SelectItem value="prior_prescription">Prior prescription</SelectItem>
              <SelectItem value="consent">Consent scan</SelectItem>
              <SelectItem value="lab">Lab report</SelectItem>
              <SelectItem value="intake_form">Intake form</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Input aria-label="Choose patient document" type="file" accept="application/pdf,image/*" disabled={saving} multiple onChange={e => choose(Array.from(e.target.files ?? []))} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(Array.from(e.target.files ?? [])); e.currentTarget.value = ''; }} />
        <Button variant="outline" disabled={saving} onClick={() => cameraRef.current?.click()} className="gap-2"><Camera className="h-4 w-4" />Take photo</Button>
        {files.length > 0 && <div className="max-h-32 overflow-auto text-sm text-muted-foreground">{files.map((file, i) => <p key={`${file.name}-${i}`} className="break-all">{file.name}</p>)}</div>}
      </div>
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={() => { setFiles([]); onOpenChange(false); }}>Cancel</Button>
        <Button disabled={saving || !files.length} onClick={save}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Upload</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}