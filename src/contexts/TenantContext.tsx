import React, { createContext, useContext, useEffect, useState } from 'react';
import { resolveTenant, type ResolvedTenant } from '@/lib/tenant';

type TenantContextValue = {
  /** Clinic pinned by the current hostname, or null on a platform hostname. */
  tenant: ResolvedTenant | null;
  /** True while the hostname → clinic lookup is still in flight. */
  loading: boolean;
};

const TenantContext = createContext<TenantContextValue>({ tenant: null, loading: true });

/**
 * Resolves the hostname → clinic mapping once at boot and shares it with the app.
 * Branding + login scoping only — data isolation stays with `clinic_id` RLS.
 */
export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tenant, setTenant] = useState<ResolvedTenant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    resolveTenant()
      .then((resolved) => {
        if (!active) return;
        setTenant(resolved);
      })
      .catch(() => { /* platform hostname / offline — boot unbranded */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Tenant favicon + document title so a clinic domain looks like the clinic's own.
  useEffect(() => {
    if (!tenant) return;
    document.title = tenant.clinicName;
    if (!tenant.faviconUrl) return;
    const link =
      (document.querySelector("link[rel~='icon']") as HTMLLinkElement | null) ??
      (() => {
        const el = document.createElement('link');
        el.rel = 'icon';
        document.head.appendChild(el);
        return el;
      })();
    link.href = tenant.faviconUrl;
  }, [tenant?.clinicId, tenant?.clinicName, tenant?.faviconUrl]);

  return (
    <TenantContext.Provider value={{ tenant, loading }}>
      {children}
    </TenantContext.Provider>
  );
};

export function useTenant() {
  return useContext(TenantContext);
}
