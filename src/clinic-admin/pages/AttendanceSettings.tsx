import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { MapPin, QrCode, Smartphone } from 'lucide-react';

const db = supabase as any;

function BranchCard({ clinicId, branch, setting }: { clinicId: string; branch: any; setting?: any }) {
  const qc = useQueryClient();
  const [mode, setMode] = useState(setting?.mode ?? 'app');
  const [lat, setLat] = useState(setting?.latitude?.toString() ?? '');
  const [lng, setLng] = useState(setting?.longitude?.toString() ?? '');
  const [radius, setRadius] = useState(String(setting?.radius_m ?? 100));
  const [req, setReq] = useState(setting?.require_location ?? true);
  const [qr, setQr] = useState<{ img: string; code: string } | null>(null);

  const here = () => navigator.geolocation.getCurrentPosition(
    (p) => { setLat(p.coords.latitude.toFixed(6)); setLng(p.coords.longitude.toFixed(6)); toast.success('Location captured'); },
    () => toast.error('Allow location access to capture the clinic location'), { enableHighAccuracy: true });

  const save = async () => {
    const row = { mode, latitude: lat ? Number(lat) : null, longitude: lng ? Number(lng) : null, radius_m: Math.max(20, Number(radius) || 100), require_location: req };
    const { error } = setting
      ? await db.from('clinic_attendance_settings').update({ ...row, updated_at: new Date().toISOString() }).eq('id', setting.id)
      : await db.from('clinic_attendance_settings').insert({ ...row, clinic_id: clinicId, branch_id: branch.id });
    if (error) return toast.error(error.message);
    toast.success('Saved'); qc.invalidateQueries({ queryKey: ['attendance-settings', clinicId] });
  };

  const showQr = async () => {
    const { data, error } = await db.rpc('get_today_attendance_qr', { p_branch_id: branch.id });
    if (error) return toast.error(error.message);
    setQr({ code: data.code, img: await QRCode.toDataURL(`MEDIKNO-ATT:${branch.id}:${data.code}`, { width: 320, margin: 1 }) });
  };

  return (
    <Card className="rounded-2xl">
      <CardHeader><CardTitle className="text-heading-sm">{branch.branch_name}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div><Label>How staff mark attendance</Label>
          <Select value={mode} onValueChange={setMode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
            <SelectItem value="app">App punch in / out at clinic location</SelectItem>
            <SelectItem value="qr">Scan today's QR code at clinic</SelectItem>
            <SelectItem value="both">QR code + location (strictest)</SelectItem></SelectContent></Select></div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Latitude</Label><Input value={lat} onChange={(e) => setLat(e.target.value)} /></div>
          <div><Label>Longitude</Label><Input value={lng} onChange={(e) => setLng(e.target.value)} /></div>
        </div>
        <Button variant="outline" size="sm" onClick={here}><MapPin className="h-4 w-4 mr-1" />Use my current location (stand inside the clinic)</Button>
        <div><Label>Allowed distance (metres)</Label><Input type="number" value={radius} onChange={(e) => setRadius(e.target.value)} /></div>
        <div className="flex items-center justify-between"><Label>Block punch when outside the clinic</Label><Switch checked={req} onCheckedChange={setReq} /></div>
        <div className="flex gap-2"><Button onClick={save}>Save</Button>
          {setting && mode !== 'app' && <Button variant="outline" onClick={showQr}><QrCode className="h-4 w-4 mr-1" />Show today's QR</Button>}</div>
        {qr && <div className="text-center space-y-1 border border-border rounded-xl p-3">
          <img src={qr.img} alt="Today's attendance QR" className="mx-auto" />
          <p className="text-body-sm font-mono">Code: {qr.code}</p>
          <p className="text-body-xs text-muted-foreground">Changes every day at midnight (IST). Display it on the front-desk screen; yesterday's code stops working.</p></div>}
      </CardContent>
    </Card>
  );
}

export default function AttendanceSettings() {
  const { clinicId } = useClinicAdminAuth();
  const { data: branches = [] } = useQuery({ queryKey: ['att-branches', clinicId], enabled: !!clinicId,
    queryFn: async () => (await db.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId).is('deleted_at', null).order('branch_name')).data ?? [] });
  const { data: settings = [] } = useQuery({ queryKey: ['attendance-settings', clinicId], enabled: !!clinicId,
    queryFn: async () => (await db.from('clinic_attendance_settings').select('id, branch_id, mode, latitude, longitude, radius_m, require_location').eq('clinic_id', clinicId)).data ?? [] });
  if (!clinicId) return null;
  return (
    <div className="p-4 md:p-6 space-y-4">
      <div><h1 className="text-heading-lg">Attendance Settings</h1>
        <p className="text-body-sm text-muted-foreground flex items-center gap-1"><Smartphone className="h-4 w-4" />Staff punch from Staff portal → My Attendance. Location, distance, device and method are saved with every punch and shown in Staff Attendance.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        {branches.map((b: any) => <BranchCard key={b.id + (settings.find((s: any) => s.branch_id === b.id)?.id ?? '')} clinicId={clinicId} branch={b} setting={settings.find((s: any) => s.branch_id === b.id)} />)}
      </div>
    </div>
  );
}
