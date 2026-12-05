import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Camera, Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

/** "Keep photos for reference": saves dermatoscope photos to the patient's documents with no AI analysis or credits. */
export function ReferencePhotoCapture({ patientId, sessionId, doctorId, clinicId, onDone }: {
  patientId: string; sessionId: string; doctorId?: string; clinicId?: string; onDone: () => void;
}) {
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const id = uuidv4();
        const path = `reference-photos/${patientId}/${id}.${f.name.split('.').pop() || 'jpg'}`;
        const { error } = await supabase.storage.from('scans').upload(path, f, { contentType: f.type });
        if (error) throw error;
        const url = supabase.storage.from('scans').getPublicUrl(path).data.publicUrl;
        const { error: e2 } = await supabase.from('patient_documents').insert({
          id, patient_id: patientId, doctor_id: doctorId || null, clinic_id: clinicId || null, session_id: sessionId,
          document_name: `Reference photo - ${new Date().toLocaleDateString()}`, document_type: 'image',
          document_category: 'reference_photo', source: 'dermatoscope', tags: ['reference', 'no_ai'],
          file_url: url, file_size: f.size, mime_type: f.type, is_active: true,
        } as any);
        if (e2) throw e2;
        setSaved((s) => [...s, url]);
      }
      toast.success('Photos saved for reference');
    } catch (e: any) { toast.error(e?.message || 'Could not save photo'); } finally { setBusy(false); }
  };

  return <div className="p-4 space-y-4 max-w-xl mx-auto">
    <div><h2 className="text-base font-semibold">Keep photos for reference</h2>
      <p className="text-xs text-muted-foreground">Photos are saved to the patient's records. No AI analysis, no credits used.</p></div>
    <label className="flex flex-col items-center justify-center gap-2 h-40 rounded-2xl border-2 border-dashed border-border cursor-pointer bg-muted">
      {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6 text-primary" />}
      <span className="text-sm">{busy ? 'Saving…' : 'Take or choose photos'}</span>
      <input type="file" accept="image/*" capture="environment" multiple className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
    </label>
    {saved.length > 0 && <div className="grid grid-cols-3 gap-2">{saved.map((u) => <img key={u} src={u} alt="Reference" className="rounded-md aspect-square object-cover" />)}</div>}
    <Button className="w-full h-11" onClick={onDone} disabled={busy}><Check className="h-4 w-4 mr-2" />Done ({saved.length} saved)</Button>
  </div>;
}
