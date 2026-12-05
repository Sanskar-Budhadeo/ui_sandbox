import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

type Findings = { image_quality?: string; visible_findings?: string[]; possible_considerations?: string[]; doctor_focus?: string[] } | null;
type Photo = { id: string; body_part: string; storage_path: string; status: string; clinical_findings_json: Findings; created_at: string; url?: string };

/** Pre-visit WhatsApp photos for this appointment only; images come from private storage via short-lived links. */
export function PreconsultPhotosPanel({ appointmentId, clinicId }: { appointmentId?: string; clinicId?: string }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => {
    if (!appointmentId || !clinicId) return;
    let stale = false;
    (async () => {
      const { data } = await supabase.from('preconsult_photo_analyses').select('id,body_part,storage_path,status,clinical_findings_json,created_at').eq('clinic_id', clinicId).eq('appointment_id', appointmentId).order('created_at');
      const rows = (data ?? []) as unknown as Photo[];
      await Promise.all(rows.map(async (r) => { const { data: s } = await supabase.storage.from('clinic-bot-photos').createSignedUrl(r.storage_path, 900); r.url = s?.signedUrl; }));
      if (!stale) setPhotos(rows);
    })();
    return () => { stale = true; };
  }, [appointmentId, clinicId]);
  if (!photos.length) return null;
  return <section className="py-3 border-b border-border space-y-3">
    <h3 className="text-sm font-semibold flex items-center gap-2"><Camera className="h-4 w-4 text-primary" />Pre-visit photos from WhatsApp</h3>
    <div className="grid gap-3 sm:grid-cols-2">{photos.map((p) => <div key={p.id} className="rounded-xl border border-border p-2 space-y-2">
      {p.url && <a href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt={`${p.body_part} photo`} className="w-full h-40 object-cover rounded-lg" /></a>}
      <div className="text-xs font-medium">{p.body_part} · {new Date(p.created_at).toLocaleString('en-IN')}</div>
      {p.clinical_findings_json ? <ul className="text-xs text-muted-foreground list-disc pl-4">
        {[...(p.clinical_findings_json.visible_findings ?? []), ...(p.clinical_findings_json.doctor_focus ?? []).map((f) => `Check: ${f}`)].map((f, i) => <li key={i}>{f}</li>)}
      </ul> : <p className="text-xs text-muted-foreground">Saved without AI notes.</p>}
    </div>)}</div>
    <p className="text-xs text-muted-foreground">AI notes are a pre-visit aid, not a diagnosis.</p>
  </section>;
}
