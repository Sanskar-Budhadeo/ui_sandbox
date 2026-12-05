/**
 * Clinic custom-domain settings card.
 *
 * Drop into any clinic-admin edit view:
 *   <ClinicDomainSettings clinicId={clinic.id} />
 *
 * Shows the current subdomain slug + custom domain, lets an admin update
 * both, and displays the DNS record the client must add. Actual DNS +
 * Vercel domain-add still happens outside this UI (see
 * docs/CUSTOM_DOMAINS.md) — this component only stores the mapping row.
 */
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Copy, Globe, ShieldCheck, AlertTriangle } from 'lucide-react';

type PortalVariant = 'consumer' | 'clinic' | 'admin' | 'gp' | 'gp-derma' | 'academy';

const PORTAL_VARIANTS: { value: PortalVariant; label: string }[] = [
  { value: 'clinic',   label: 'Clinic (default)' },
  { value: 'gp',       label: 'GP' },
  { value: 'gp-derma', label: 'GP-Derma' },
  { value: 'academy',  label: 'Academy' },
  { value: 'consumer', label: 'Consumer' },
];

function copy(text: string) {
  navigator.clipboard.writeText(text);
  toast.success('Copied to clipboard');
}

interface Props { clinicId: string; }

export function ClinicDomainSettings({ clinicId }: Props) {
  const qc = useQueryClient();

  const { data: clinic, isLoading } = useQuery({
    queryKey: ['clinic-domain-settings', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, slug, custom_domain, custom_domain_verified_at, portal_variant')
        .eq('id', clinicId)
        .single();
      if (error) throw error;
      return data as {
        id: string;
        slug: string | null;
        custom_domain: string | null;
        custom_domain_verified_at: string | null;
        portal_variant: PortalVariant | null;
      };
    },
  });

  const [slug, setSlug] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [variant, setVariant] = useState<PortalVariant>('clinic');

  useEffect(() => {
    if (!clinic) return;
    setSlug(clinic.slug ?? '');
    setCustomDomain(clinic.custom_domain ?? '');
    setVariant((clinic.portal_variant as PortalVariant) ?? 'clinic');
  }, [clinic]);

  const save = useMutation({
    mutationFn: async () => {
      const normalizedSlug = slug.trim().toLowerCase() || null;
      const normalizedDomain = customDomain.trim().toLowerCase() || null;

      if (normalizedSlug && !/^[a-z0-9][a-z0-9-]{1,62}$/.test(normalizedSlug)) {
        throw new Error('Slug must be 2–63 chars, lowercase letters/digits/hyphens.');
      }
      if (normalizedDomain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(normalizedDomain)) {
        throw new Error('Custom domain must be a valid hostname (e.g. portal.smithderma.com).');
      }

      const { error } = await supabase
        .from('clinics')
        .update({
          slug: normalizedSlug,
          custom_domain: normalizedDomain,
          portal_variant: variant,
        })
        .eq('id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Domain settings saved');
      qc.invalidateQueries({ queryKey: ['clinic-domain-settings', clinicId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markVerified = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('clinics')
        .update({ custom_domain_verified_at: new Date().toISOString() })
        .eq('id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Marked as verified');
      qc.invalidateQueries({ queryKey: ['clinic-domain-settings', clinicId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return null;

  const previewUrl = slug ? `https://${slug}.example.com` : null;
  const customUrl  = customDomain ? `https://${customDomain}` : null;
  const verified   = !!clinic?.custom_domain_verified_at;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Domain & portal
        </CardTitle>
        <CardDescription>
          Configure how this clinic is reached on the web. See{' '}
          <code>docs/CUSTOM_DOMAINS.md</code> for the DNS + Vercel steps.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-2">
          <Label htmlFor="portal-variant">Portal variant</Label>
          <Select value={variant} onValueChange={v => setVariant(v as PortalVariant)}>
            <SelectTrigger id="portal-variant"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PORTAL_VARIANTS.map(p => (
                <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Determines which app boots when a user lands on this clinic's URL.
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="slug">Subdomain slug</Label>
          <div className="flex items-center gap-2">
            <Input
              id="slug"
              placeholder="smithderma"
              value={slug}
              onChange={e => setSlug(e.target.value)}
            />
            <span className="text-sm text-muted-foreground">.example.com</span>
          </div>
          {previewUrl && (
            <p className="text-xs text-muted-foreground">Live at {previewUrl}</p>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="custom-domain">Custom domain (optional)</Label>
          <Input
            id="custom-domain"
            placeholder="portal.smithderma.com"
            value={customDomain}
            onChange={e => setCustomDomain(e.target.value)}
          />
          {customDomain && (
            <div className="rounded-md border bg-muted/30 p-3 text-sm space-y-2">
              <p className="font-medium">Have the client add this DNS record:</p>
              <div className="flex items-center justify-between font-mono text-xs bg-background rounded px-2 py-1">
                <span>{customDomain}&nbsp; CNAME&nbsp; cname.vercel-dns.com</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copy(`${customDomain} CNAME cname.vercel-dns.com`)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Then add <code>{customDomain}</code> to the <code>medikno-{variant}</code>{' '}
                Vercel project → Domains, and add it to Supabase Auth allowed URLs.
              </p>
              <div className="flex items-center gap-2 pt-1">
                {verified ? (
                  <Badge className="gap-1"><ShieldCheck className="h-3 w-3" /> Verified</Badge>
                ) : (
                  <Badge variant="outline" className="gap-1">
                    <AlertTriangle className="h-3 w-3" /> Not verified
                  </Badge>
                )}
                {!verified && customUrl && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markVerified.mutate()}
                    disabled={markVerified.isPending}
                  >
                    Mark verified
                  </Button>
                )}
                {customUrl && (
                  <a
                    href={customUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs underline text-muted-foreground"
                  >
                    Open {customDomain}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            Save domain settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default ClinicDomainSettings;
