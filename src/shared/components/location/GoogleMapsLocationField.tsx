import React, { useMemo } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, ExternalLink, CheckCircle2, AlertCircle, Compass } from 'lucide-react';

interface GoogleMapsLocationFieldProps {
  id?: string;
  value: string;
  onChange: (val: string) => void;
  addressContext?: string;
  label?: string;
  placeholder?: string;
  helperText?: string;
  disabled?: boolean;
}

export function getMapEmbedUrl(url: string, fallbackAddress?: string): string | null {
  const trimmed = (url || '').trim();

  if (trimmed) {
    try {
      const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      const q = parsed.searchParams.get('q') || parsed.searchParams.get('query');
      if (q) return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;

      const placeMatch = parsed.pathname.match(/\/place\/([^/]+)/);
      if (placeMatch && placeMatch[1]) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(decodeURIComponent(placeMatch[1]).replace(/\+/g, ' '))}&output=embed`;
      }

      const coordMatch = parsed.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (coordMatch) {
        return `https://maps.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}&output=embed`;
      }
    } catch {
      // Not a standard URL string
    }
  }

  if (fallbackAddress && fallbackAddress.trim()) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(fallbackAddress.trim())}&output=embed`;
  }

  if (trimmed && !trimmed.includes('goo.gl') && !trimmed.includes('maps.app')) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(trimmed)}&output=embed`;
  }

  return null;
}

export const GoogleMapsLocationField: React.FC<GoogleMapsLocationFieldProps> = ({
  id = 'google_maps_url',
  value,
  onChange,
  addressContext = '',
  label = 'Google Maps Location URL',
  placeholder = 'https://maps.google.com/?q=... or https://maps.app.goo.gl/...',
  helperText = 'Location link sent in WhatsApp appointment confirmations for 1-click patient navigation.',
  disabled = false,
}) => {
  const trimmed = value?.trim() || '';
  const isValidUrl = useMemo(() => {
    if (!trimmed) return false;
    try {
      const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      return (
        u.hostname.includes('google.') ||
        u.hostname.includes('goo.gl') ||
        u.hostname.includes('maps.')
      );
    } catch {
      return false;
    }
  }, [trimmed]);

  const embedUrl = useMemo(() => getMapEmbedUrl(trimmed, addressContext), [trimmed, addressContext]);
  const viewableUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <Label htmlFor={id} className="flex items-center gap-1.5 font-medium">
          <MapPin className="h-4 w-4 text-primary" />
          {label}
        </Label>
        {isValidUrl && (
          <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 gap-1 text-[11px] w-fit">
            <CheckCircle2 className="h-3 w-3" />
            Valid Google Maps Link
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Input & Link Controls */}
        <div className="md:col-span-7 space-y-2">
          <div className="relative">
            <Input
              id={id}
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              disabled={disabled}
              className="pr-10"
            />
            {trimmed && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                title="Clear"
              >
                ✕
              </button>
            )}
          </div>

          <p className="text-xs text-muted-foreground">{helperText}</p>

          {trimmed ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                asChild
              >
                <a href={viewableUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in Google Maps
                </a>
              </Button>

              <span className="text-[11px] text-muted-foreground">
                Will appear in WhatsApp confirmations as: <code className="bg-muted px-1 py-0.5 rounded text-[10px]">📍 Location on map: {trimmed.slice(0, 35)}...</code>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1">
              <Compass className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Paste your Google Maps link or location URL to preview it beside this field.</span>
            </div>
          )}
        </div>

        {/* Live Map Preview Box */}
        <div className="md:col-span-5">
          <div className="border rounded-lg overflow-hidden bg-muted/20 flex flex-col items-center justify-center min-h-[160px] relative shadow-sm">
            {embedUrl ? (
              <>
                <iframe
                  title="Google Maps Location Preview"
                  src={embedUrl}
                  className="w-full h-40 border-0 rounded-t-lg"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
                <div className="w-full bg-background/95 backdrop-blur-sm px-3 py-1.5 border-t flex items-center justify-between text-[11px]">
                  <span className="truncate max-w-[180px] font-medium text-foreground">
                    {addressContext || 'Pinned Location'}
                  </span>
                  {trimmed && (
                    <a
                      href={viewableUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1 ml-2 font-medium"
                    >
                      Full map <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </>
            ) : (
              <div className="p-4 text-center space-y-1.5">
                <div className="mx-auto w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                </div>
                <p className="text-xs font-medium text-muted-foreground">Map Location Preview</p>
                <p className="text-[11px] text-muted-foreground/80 max-w-[200px]">
                  {addressContext ? `Previewing from address: ${addressContext}` : 'Add a Google Maps URL to display interactive location preview'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

