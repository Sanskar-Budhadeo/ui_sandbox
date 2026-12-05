import { useState } from 'react';
import { MapPin, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Tables } from '@/integrations/supabase/types';

type AttendanceRecord = Pick<Tables<'staff_attendance'>,
  'clock_in_lat' | 'clock_in_lng' | 'clock_in_distance_m' | 'clock_in_device' |
  'clock_out_lat' | 'clock_out_lng' | 'clock_out_distance_m' | 'clock_out_device' | 'punch_method'>;

export function AttendancePunchDetails({ record, punch, staffName }: {
  record?: AttendanceRecord | null;
  punch: 'in' | 'out';
  staffName?: string;
}) {
  const [open, setOpen] = useState(false);
  const lat = record?.[`clock_${punch}_lat`];
  const lng = record?.[`clock_${punch}_lng`];
  const distance = record?.[`clock_${punch}_distance_m`];
  const device = record?.[`clock_${punch}_device`];
  const hasLocation = typeof lat === 'number' && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && Math.abs(lng) <= 180;
  const coordinates = hasLocation ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : null;
  const label = `Clock-${punch} location${staffName ? ` — ${staffName}` : ''}`;
  const mapUrl = hasLocation ? `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({
    bbox: `${Math.max(-180, lng - 0.005)},${Math.max(-90, lat - 0.005)},${Math.min(180, lng + 0.005)},${Math.min(90, lat + 0.005)}`,
    layer: 'mapnik', marker: `${lat},${lng}`,
  })}` : null;

  return (
    <div className="min-w-40 space-y-1 text-xs">
      {coordinates ? (
        <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setOpen(true)} aria-label={label}>
          <MapPin className="mr-1 h-3 w-3 shrink-0" />{coordinates}
        </Button>
      ) : <p className="text-muted-foreground">Location not recorded</p>}
      {distance != null && <p>{distance} m from branch</p>}
      {device ? <p className="flex max-w-64 items-start gap-1 text-muted-foreground" title={device}>
        <Smartphone className="mt-0.5 h-3 w-3 shrink-0" /><span className="line-clamp-2 break-all">{device}</span>
      </p> : <p className="text-muted-foreground">Device not recorded</p>}
      {record?.punch_method && <p className="text-muted-foreground">Method: {record.punch_method === 'qr' ? 'QR' : record.punch_method}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
          {mapUrl && <iframe title={label} src={mapUrl} loading="lazy" className="h-80 w-full rounded-md border border-border" />}
          <p className="text-sm">{coordinates}{distance != null ? ` · ${distance} m from branch` : ''}</p>
          {device && <p className="break-all text-xs text-muted-foreground">Device: {device}</p>}
          {hasLocation && <Button variant="outline" asChild>
            <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noopener noreferrer">Open map</a>
          </Button>}
        </DialogContent>
      </Dialog>
    </div>
  );
}