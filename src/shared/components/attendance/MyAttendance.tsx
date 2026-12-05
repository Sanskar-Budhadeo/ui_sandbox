import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { LogIn, LogOut, Camera, Loader2, MapPin } from 'lucide-react';
import { format } from 'date-fns';

const db = supabase as any;
const getPos = () => new Promise<GeolocationPosition | null>((res) =>
  navigator.geolocation ? navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: true, timeout: 15000 }) : res(null));

function QrScanner({ onCode }: { onCode: (c: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let stream: MediaStream | null = null, stop = false;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) { toast.error('Camera scanning not supported here — type the code instead'); return; }
    const det = new Detector({ formats: ['qr_code'] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(async (s) => {
      stream = s; if (ref.current) { ref.current.srcObject = s; await ref.current.play(); }
      while (!stop && ref.current) {
        const codes = await det.detect(ref.current).catch(() => []);
        const raw: string | undefined = codes[0]?.rawValue;
        if (raw) { onCode(raw.split(':').pop() || raw); break; }
        await new Promise((r) => setTimeout(r, 300));
      }
    }).catch(() => toast.error('Camera access denied'));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return <video ref={ref} className="w-full rounded-xl bg-muted" muted playsInline />;
}

export default function MyAttendance() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [scan, setScan] = useState(false);
  const { data: ctx = [], isLoading } = useQuery({ queryKey: ['my-attendance'], queryFn: async () => (await db.rpc('get_my_attendance_context')).data ?? [] });

  const punch = async (b: any, action: 'in' | 'out', qrCode?: string) => {
    if (b.mode !== 'app' && !qrCode) { setScan(true); return toast.info("Scan today's QR code shown at the clinic"); }
    setBusy(true);
    const pos = await getPos();
    if (!pos && b.require_location) { setBusy(false); return toast.error('Turn on location and allow access to punch'); }
    const { data, error } = await db.rpc('staff_attendance_punch', {
      p_branch_id: b.branch_id, p_action: action, p_lat: pos?.coords.latitude ?? null, p_lng: pos?.coords.longitude ?? null,
      p_qr_code: qrCode ?? null, p_device: navigator.userAgent });
    setBusy(false); setScan(false); setCode('');
    if (error) return toast.error(error.message);
    toast.success(`Punched ${action}${data?.distance_m != null ? ` · ${data.distance_m} m from clinic` : ''}`);
    qc.invalidateQueries({ queryKey: ['my-attendance'] });
  };

  if (isLoading) return <div className="p-6"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  return (
    <div className="p-4 md:p-6 space-y-4 max-w-lg mx-auto">
      <h1 className="text-heading-lg">My Attendance</h1>
      {ctx.length === 0 && <p className="text-body-sm text-muted-foreground">Attendance is not set up for your clinic yet, or you are not listed as staff. Ask your clinic admin.</p>}
      {ctx.map((b: any) => {
        const t = b.today ?? {}; const action = !t.clock_in ? 'in' : !t.clock_out ? 'out' : null;
        return (
          <Card key={b.branch_id} className="rounded-2xl">
            <CardHeader><CardTitle className="text-heading-sm flex items-center justify-between">{b.branch_name}
              <Badge variant="outline">{b.mode === 'app' ? 'App punch' : b.mode === 'qr' ? 'QR code' : 'QR + location'}</Badge></CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-body-sm">In: {t.clock_in ? format(new Date(t.clock_in), 'h:mm a') : '—'} · Out: {t.clock_out ? format(new Date(t.clock_out), 'h:mm a') : '—'}</p>
              <p className="text-body-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />Be within {b.radius_m} m of the clinic.</p>
              {action ? <>
                <Button className="w-full h-11" disabled={busy} onClick={() => punch(b, action)}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : action === 'in' ? <LogIn className="h-4 w-4 mr-2" /> : <LogOut className="h-4 w-4 mr-2" />}
                  {b.mode !== 'app' && <Camera className="h-4 w-4 mr-1" />}Punch {action}</Button>
                {scan && b.mode !== 'app' && <div className="space-y-2">
                  <QrScanner onCode={(c) => punch(b, action, c)} />
                  <div className="flex gap-2"><Input placeholder="Or type the code" value={code} onChange={(e) => setCode(e.target.value)} />
                    <Button variant="outline" onClick={() => punch(b, action, code)} disabled={!code}>Submit</Button></div></div>}
              </> : <p className="text-body-sm text-primary">Done for today.</p>}
            </CardContent>
          </Card>);
      })}
    </div>
  );
}
