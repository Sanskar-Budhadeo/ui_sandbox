import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { invalidateClinicBranding } from '@/hooks/useClinicBranding';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Loader2, ImageIcon, Upload, Save, Sparkles, Smartphone, FileText } from 'lucide-react';
import { toast } from 'sonner';

const BUCKET = 'doctor-branding';
const MAX_BYTES = 3 * 1024 * 1024;

type Asset = 'logo' | 'favicon';

interface ClinicBrandingRow {
  id: string;
  clinic_name: string | null;
  clinic_logo_url: string | null;
  clinic_favicon_url: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
}

export default function ClinicBrandingPortal() {
  const queryClient = useQueryClient();
  const { clinicId } = useClinicAdminAuth();
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<Asset | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const faviconInput = useRef<HTMLInputElement>(null);

  const { data: clinic, isLoading, refetch } = useQuery({
    queryKey: ['clinic-branding-portal', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name, clinic_logo_url, clinic_favicon_url, address, phone, email')
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as ClinicBrandingRow | null;
    },
  });

  useEffect(() => {
    if (!clinic) return;
    setName(clinic.clinic_name ?? '');
    setLogoUrl(clinic.clinic_logo_url ?? null);
    setFaviconUrl(clinic.clinic_favicon_url ?? null);
  }, [clinic]);

  const upload = async (asset: Asset, file: File) => {
    if (!clinicId) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file (PNG, JPG, SVG or WebP).');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('Images must be 3 MB or smaller.');
      return;
    }
    setUploading(asset);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const folder = asset === 'logo' ? 'clinic-logos' : 'clinic-favicons';
      const path = `${folder}/${clinicId}/${asset}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
      const url = pub.publicUrl;
      const column = asset === 'logo' ? 'clinic_logo_url' : 'clinic_favicon_url';
      const { error } = await supabase
        .from('clinics')
        .update({ [column]: url } as any)
        .eq('id', clinicId);
      if (error) throw error;
      if (asset === 'logo') setLogoUrl(url); else setFaviconUrl(url);
      await invalidateClinicState(queryClient, clinicId);
      toast.success(asset === 'logo' ? 'Logo updated.' : 'Favicon updated.');
      void refetch();
    } catch (e: any) {
      toast.error(e?.message || 'Upload failed.');
    } finally {
      setUploading(null);
    }
  };

  const saveName = async () => {
    if (!clinicId) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('Clinic name cannot be empty.');
      return;
    }
    if (trimmed.length > 120) {
      toast.error('Clinic name must be 120 characters or fewer.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('clinics').update({ clinic_name: trimmed }).eq('id', clinicId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await invalidateClinicState(queryClient, clinicId);
    toast.success('Clinic name saved.');
    void refetch();
  };

  if (!clinicId) {
    return <p className="py-4 text-sm text-muted-foreground">No clinic is linked to your account.</p>;
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading branding settings…
      </div>
    );
  }

  const displayName = name.trim() || 'Your Clinic';

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h1 className="sr-only">Clinic Branding</h1>
        </div>
        <p className="text-body-sm text-muted-foreground">
          Your logo, favicon and clinic name appear on prescriptions and letterheads, and in the patient portal.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="card-minimal">
          <CardHeader>
            <CardTitle className="text-heading-sm">Identity</CardTitle>
            <CardDescription>Used everywhere the clinic is named.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="clinic-name">Clinic name</Label>
              <div className="flex gap-2">
                <Input
                  id="clinic-name"
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aurora Skin & Hair Clinic"
                />
                <Button onClick={saveName} disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save
                </Button>
              </div>
            </div>

            <Separator />

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Logo</Label>
                <div className="flex h-24 items-center justify-center rounded-xl border border-border bg-muted/40 p-2">
                  {logoUrl ? (
                    <img src={logoUrl} alt={`${displayName} logo`} className="max-h-20 max-w-full object-contain" />
                  ) : (
                    <span className="flex items-center gap-2 text-body-xs text-muted-foreground">
                      <ImageIcon className="h-4 w-4" /> No logo yet
                    </span>
                  )}
                </div>
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload('logo', f);
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => logoInput.current?.click()}
                  disabled={uploading === 'logo'}
                >
                  {uploading === 'logo' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  {logoUrl ? 'Replace logo' : 'Upload logo'}
                </Button>
                <p className="text-body-xs text-muted-foreground">Wide PNG or SVG works best. Max 3 MB.</p>
              </div>

              <div className="space-y-2">
                <Label>Favicon</Label>
                <div className="flex h-24 items-center justify-center rounded-xl border border-border bg-muted/40 p-2">
                  {faviconUrl ? (
                    <img src={faviconUrl} alt={`${displayName} favicon`} className="h-12 w-12 rounded object-contain" />
                  ) : (
                    <span className="flex items-center gap-2 text-body-xs text-muted-foreground">
                      <ImageIcon className="h-4 w-4" /> No favicon yet
                    </span>
                  )}
                </div>
                <input
                  ref={faviconInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload('favicon', f);
                    e.target.value = '';
                  }}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => faviconInput.current?.click()}
                  disabled={uploading === 'favicon'}
                >
                  {uploading === 'favicon' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  {faviconUrl ? 'Replace favicon' : 'Upload favicon'}
                </Button>
                <p className="text-body-xs text-muted-foreground">Square image, 512×512 or smaller. Max 3 MB.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-heading-sm">
                <FileText className="h-4 w-4 text-primary" /> Letterhead preview
              </CardTitle>
              <CardDescription>How prescriptions and documents are headed.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-start gap-4 border-b border-border pb-4">
                  {logoUrl ? (
                    <img src={logoUrl} alt="" className="h-14 w-14 object-contain" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded bg-muted text-body-xs text-muted-foreground">
                      Logo
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-heading-sm font-semibold">{displayName}</p>
                    {clinic?.address && <p className="text-body-xs text-muted-foreground">{clinic.address}</p>}
                    <p className="text-body-xs text-muted-foreground">
                      {[clinic?.phone, clinic?.email].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="space-y-2 pt-4">
                  <div className="h-2 w-2/3 rounded bg-muted" />
                  <div className="h-2 w-full rounded bg-muted" />
                  <div className="h-2 w-5/6 rounded bg-muted" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-heading-sm">
                <Smartphone className="h-4 w-4 text-primary" /> Patient portal preview
              </CardTitle>
              <CardDescription>What your patients see when they sign in.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mx-auto w-full max-w-[280px] overflow-hidden rounded-2xl border border-border">
                <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-3 py-2">
                  {faviconUrl ? (
                    <img src={faviconUrl} alt="" className="h-4 w-4 rounded-sm object-contain" />
                  ) : (
                    <div className="h-4 w-4 rounded-sm bg-muted-foreground/30" />
                  )}
                  <span className="truncate text-body-xs text-muted-foreground">{displayName}</span>
                </div>
                <div className="space-y-3 bg-background p-4">
                  <div className="flex items-center gap-3">
                    {logoUrl ? (
                      <img src={logoUrl} alt="" className="h-8 w-8 object-contain" />
                    ) : (
                      <div className="h-8 w-8 rounded bg-muted" />
                    )}
                    <div>
                      <p className="text-body-sm font-medium">{displayName}</p>
                      <Badge variant="secondary" className="text-body-xs">Patient portal</Badge>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-2 w-3/4 rounded bg-muted" />
                    <div className="h-2 w-full rounded bg-muted" />
                    <div className="h-14 rounded-lg bg-muted/70" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
