import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { LogIn, LogOut, Camera, Loader2, MapPin, Clock, CheckCircle2 } from 'lucide-react';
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

  if (isLoading) return <div className="p-6"><Loader2 className="h-5 w-5 animate-spin text-neutral-600" /></div>;
  return (
    <div className="min-h-full bg-white px-4 py-5 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">My Attendance</h1>
          <p className="text-sm text-neutral-500 mt-0.5">Clock in and out for your assigned clinic branch</p>
        </div>

        {ctx.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-6 text-sm text-neutral-600">
            Attendance is not set up for your clinic yet, or you are not listed as staff. Ask your clinic admin.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Prominent Branch Attendance Card(s) */}
            <div className="lg:col-span-7 space-y-4">
              {ctx.map((b: any) => {
                const t = b.today ?? {};
                const action = !t.clock_in ? 'in' : !t.clock_out ? 'out' : null;
                return (
                  <Card key={b.branch_id} className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
                    <CardHeader className="px-5 py-4 border-b border-neutral-100">
                      <CardTitle className="text-base font-semibold text-neutral-950 flex items-center justify-between gap-3">
                        <span>{b.branch_name}</span>
                        <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-700 border-neutral-200 font-medium text-xs">
                          {b.mode === 'app' ? 'App punch' : b.mode === 'qr' ? 'QR code' : 'QR + location'}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-lg border border-neutral-200 bg-[#FAF8F4]/70 px-3.5 py-2.5">
                          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">In</div>
                          <div className="text-base font-semibold text-neutral-950 mt-0.5 tabular-nums">
                            {t.clock_in ? format(new Date(t.clock_in), 'h:mm a') : '—'}
                          </div>
                        </div>
                        <div className="rounded-lg border border-neutral-200 bg-[#FAF8F4]/70 px-3.5 py-2.5">
                          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Out</div>
                          <div className="text-base font-semibold text-neutral-950 mt-0.5 tabular-nums">
                            {t.clock_out ? format(new Date(t.clock_out), 'h:mm a') : '—'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-800">
                        <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        <span>Be within {b.radius_m} m of the clinic.</span>
                      </div>

                      {action ? (
                        <>
                          <Button
                            className="w-full h-11 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-md transition-all duration-150 font-semibold"
                            disabled={busy}
                            onClick={() => punch(b, action)}
                          >
                            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : action === 'in' ? <LogIn className="h-4 w-4 mr-2" /> : <LogOut className="h-4 w-4 mr-2" />}
                            {b.mode !== 'app' && <Camera className="h-4 w-4 mr-1" />}
                            Punch {action}
                          </Button>
                          {scan && b.mode !== 'app' && (
                            <div className="space-y-2 pt-1">
                              <QrScanner onCode={(c) => punch(b, action, c)} />
                              <div className="flex gap-2">
                                <Input placeholder="Or type the code" value={code} onChange={(e) => setCode(e.target.value)} />
                                <Button variant="outline" onClick={() => punch(b, action, code)} disabled={!code}>Submit</Button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                          <span>Done for today.</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Right Column: Compact Empty State for Attendance Details / History */}
            <div className="lg:col-span-5">
              <Card className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/50 shadow-none">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-white border border-neutral-200 flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4 text-neutral-700" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-950">Attendance Details</h2>
                      <p className="text-xs text-neutral-500">Recent punch history</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-5 text-center space-y-1">
                    <p className="text-sm font-medium text-neutral-800">No recent attendance history</p>
                    <p className="text-xs text-neutral-500 leading-relaxed">
                      Your punch-in and punch-out times for today will appear here once recorded.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
