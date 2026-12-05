/**
 * Tenant resolver — maps the current hostname to a clinic.
 *
 * Resolution priority (first hit wins):
 *   1. Custom domain match      → `clinics.custom_domain = window.location.hostname`
 *   2. Subdomain slug match     → `clinics.slug = <first-dns-label>` when the
 *                                 hostname is a subdomain of one of our root
 *                                 domains (`example.com`, `example.com`,
 *                                 `example.com`).
 *   3. Null (default)           → no tenant pinned; the app boots in
 *                                 unbranded / consumer mode and expects the
 *                                 clinic to be selected via UI / auth context.
 *
 * This is intentionally cheap and cacheable: called once at boot from the
 * TenantProvider and stashed in a React context. It does NOT enforce
 * data isolation — RLS on `clinic_id` still does that. It's purely for
 * routing to the right portal variant, applying tenant branding, and deciding
 * which clinic a login on this hostname must belong to.
 *
 * See docs/CUSTOM_DOMAINS.md for the operational flow (DNS → host → DB).
 */
import { supabase } from '@/integrations/supabase/client';
import { normalizeStorageUrl } from '@/lib/env/storageUrl';


export type ResolvedTenant = {
  clinicId: string;
  clinicName: string;
  slug: string | null;
  customDomain: string | null;
  domainVerifiedAt: string | null;
  portalVariant: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  matchedBy: 'custom_domain' | 'subdomain_slug';
};

const ROOT_DOMAINS = [
  'sandbox.local',
];

const TENANT_SELECT =
  'id, clinic_name, slug, custom_domain, custom_domain_verified_at, portal_variant, clinic_logo_url, clinic_favicon_url';

function toTenant(row: any, matchedBy: ResolvedTenant['matchedBy']): ResolvedTenant {
  return {
    clinicId: row.id,
    clinicName: row.clinic_name || 'Clinic',
    slug: row.slug ?? null,
    customDomain: row.custom_domain ?? null,
    domainVerifiedAt: row.custom_domain_verified_at ?? null,
    portalVariant: row.portal_variant ?? 'clinic',
    logoUrl: normalizeStorageUrl(row.clinic_logo_url) ?? null,
    faviconUrl: row.clinic_favicon_url ?? null,
    matchedBy,
  };
}

function extractSubdomainSlug(hostname: string): string | null {
  const host = hostname.toLowerCase();
  for (const root of ROOT_DOMAINS) {
    if (host === root) return null; // apex — no slug
    const suffix = `.${root}`;
    if (host.endsWith(suffix)) {
      const label = host.slice(0, -suffix.length);
      // ignore variant labels reserved for portals (they aren't clinic slugs)
      const reserved = new Set([
        'app', 'clinic', 'admin', 'gp', 'gp-derma', 'academy',
        'www', 'preview', 'id-preview', 'development', 'staging', 'dev',
      ]);
      if (!label || reserved.has(label) || label.includes('.')) return null;
      return label;
    }
  }
  return null;
}

let cached: ResolvedTenant | null | undefined;

export async function resolveTenant(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : '',
): Promise<ResolvedTenant | null> {
  if (cached !== undefined) return cached;
  if (!hostname) {
    cached = null;
    return null;
  }

  const host = hostname.toLowerCase();

  // 1. custom_domain exact match
  const { data: domainRow } = await supabase
    .from('clinics')
    .select(TENANT_SELECT)
    .eq('custom_domain', host)
    .maybeSingle();

  if (domainRow) {
    cached = toTenant(domainRow, 'custom_domain');
    return cached;
  }

  // 2. subdomain slug
  const slug = extractSubdomainSlug(host);
  if (slug) {
    const { data: slugRow } = await supabase
      .from('clinics')
      .select(TENANT_SELECT)
      .eq('slug', slug)
      .maybeSingle();

    if (slugRow) {
      cached = toTenant(slugRow, 'subdomain_slug');
      return cached;
    }
  }

  cached = null;
  return null;
}

/** Test / storybook helper — clears the module-level cache. */
export function __resetTenantCache() {
  cached = undefined;
}
