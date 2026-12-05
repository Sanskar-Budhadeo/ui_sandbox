/**
 * Region-specific landing copy.
 * Detected ISO country codes are normalized into one of these region buckets
 * by `normalizeCountryToRegion`. Per-region overrides deep-merge over GLOBAL.
 */

export type RegionKey = 'IN' | 'GCC' | 'SEA' | 'US' | 'EU' | 'GLOBAL';

export interface RegionContent {
  label: string;
  currency: string;
  hero: {
    badge: string;
    headlineTop: string;
    headlineMain: string;
    headlineAccent: string;
    subheading: string;
    primaryCta: string;
    badges: string[];
  };
  cta: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    subtitle: string;
    providerCta: string;
    providerNote: string;
  };
  compliance: string;
}

export const GLOBAL_CONTENT: RegionContent = {
  label: 'Global',
  currency: 'USD',
  hero: {
    badge: 'AI-Powered Health Analysis',
    headlineTop: 'AI-Powered',
    headlineMain: 'Dermatology',
    headlineAccent: 'Analysis',
    subheading:
      'Scan medicines, cosmetics, and analyze skin & hair health with clinical-grade AI. Get instant safety reports in under 30 seconds.',
    primaryCta: 'Start Free Analysis',
    badges: ['Free Forever', 'No Signup', 'HIPAA Compliant'],
  },
  cta: {
    eyebrow: 'Start Your Health Journey Today',
    title: "Ready to Know What's",
    titleAccent: 'Really in Your Products?',
    subtitle:
      'Join thousands of health-conscious individuals and leading clinics using MediKno for AI-powered product analysis.',
    providerCta: 'Schedule Demo',
    providerNote: 'Free consultation • No commitment',
  },
  compliance: 'HIPAA-compliant • GDPR-ready',
};

const OVERRIDES: Partial<Record<RegionKey, Partial<RegionContent>>> = {
  IN: {
    label: 'India',
    currency: '₹',
    hero: {
      badge: 'Built for Indian Clinics',
      headlineTop: 'AI-Powered',
      headlineMain: 'Dermatology for',
      headlineAccent: 'Indian Skin',
      subheading:
        'Trusted by dermatology and aesthetic clinics across India. Clinical-grade AI tuned for Indian skin types, regulators, and pricing.',
      primaryCta: 'Book a Demo',
      badges: ['DPDP-aligned', 'Made in India', 'NABH-friendly'],
    },
    cta: {
      eyebrow: 'Trusted across India',
      title: 'Run your clinic on',
      titleAccent: "India's smartest derma platform",
      subtitle:
        'From metros to tier-2 cities — clinics use Medikno for AI scans, billing, packages, and patient journeys.',
      providerCta: 'Book a Demo',
      providerNote: 'No card needed • Free pilot for 30 days',
    },
    compliance: 'DPDP Act 2023 • NABH-friendly',
  },
  GCC: {
    label: 'Middle East',
    currency: 'AED',
    hero: {
      badge: 'Trusted in the GCC',
      headlineTop: 'AI Dermatology',
      headlineMain: 'for',
      headlineAccent: 'GCC Clinics',
      subheading:
        'Built for aesthetic clinics across UAE, KSA, Qatar and beyond. Bilingual workflows, DHA / MOH-aware compliance, and AI tuned for diverse skin types.',
      primaryCta: 'Request a Demo',
      badges: ['DHA-aware', 'MOH-aware', 'Arabic-ready'],
    },
    cta: {
      eyebrow: 'For GCC dermatology & aesthetics',
      title: 'Elevate your clinic with',
      titleAccent: 'AI built for the region',
      subtitle:
        'Trusted by aesthetic and dermatology clinics across the Gulf. Localized billing, VAT, and compliance baked in.',
      providerCta: 'Request a Demo',
      providerNote: 'Bilingual onboarding • 30-day pilot',
    },
    compliance: 'DHA / MOH / HAAD aware • PDPL-ready',
  },
  SEA: {
    label: 'Southeast Asia',
    currency: 'USD',
    hero: {
      headlineAccent: 'Asian Skin',
      primaryCta: 'Book a Demo',
      badge: 'Across Southeast Asia',
      headlineTop: 'AI Dermatology',
      headlineMain: 'tuned for',
      subheading:
        'Built for clinics across Singapore, Malaysia, Thailand, Indonesia and beyond. AI tuned for Asian skin types and local regulators.',
      badges: ['PDPA-ready', 'Multi-currency', 'Local support'],
    },
  },
  US: {
    label: 'United States',
    currency: 'USD',
    hero: {
      primaryCta: 'Start Free Trial',
      headlineAccent: 'Modern Dermatology',
      badge: 'For US Dermatology Practices',
      headlineTop: 'AI-Powered',
      headlineMain: 'Tools for',
      subheading:
        'HIPAA-compliant AI for dermatology and medspa practices. Charting, scans, and clinical workflows in one place.',
      badges: ['HIPAA-compliant', 'SOC 2 ready', 'Free Trial'],
    },
    cta: {
      eyebrow: 'For US Dermatology & MedSpa',
      providerCta: 'Start Free Trial',
      title: 'Modernize your practice with',
      titleAccent: 'AI you can trust',
      subtitle:
        'Join dermatology and medspa practices using MediKno for AI-powered analysis, charting and patient workflows.',
      providerNote: 'Free 14-day trial • No card required',
    },
    compliance: 'HIPAA • SOC 2',
  },
  EU: {
    label: 'Europe',
    currency: 'EUR',
    hero: {
      primaryCta: 'Book a Demo',
      headlineAccent: 'European Clinics',
      badge: 'GDPR-compliant AI',
      headlineTop: 'AI Dermatology',
      headlineMain: 'for',
      subheading:
        'GDPR-compliant, MDR-aware AI for dermatology and aesthetic clinics across the EU & UK. Multi-language, multi-currency.',
      badges: ['GDPR-compliant', 'MDR-aware', 'EU-hosted'],
    },
    compliance: 'GDPR • MDR-aware • EU data residency',
  },
};

const COUNTRY_TO_REGION: Record<string, RegionKey> = {
  IN: 'IN',
  // GCC
  AE: 'GCC', SA: 'GCC', QA: 'GCC', KW: 'GCC', BH: 'GCC', OM: 'GCC',
  // SEA
  SG: 'SEA', MY: 'SEA', ID: 'SEA', TH: 'SEA', PH: 'SEA', VN: 'SEA',
  // US
  US: 'US',
  // EU + UK
  GB: 'EU', IE: 'EU', FR: 'EU', DE: 'EU', ES: 'EU', IT: 'EU', NL: 'EU',
  BE: 'EU', PT: 'EU', SE: 'EU', DK: 'EU', FI: 'EU', NO: 'EU', PL: 'EU',
  AT: 'EU', CZ: 'EU', GR: 'EU', RO: 'EU', HU: 'EU', CH: 'EU',
};

export function normalizeCountryToRegion(country?: string | null): RegionKey {
  if (!country) return 'GLOBAL';
  return COUNTRY_TO_REGION[country.toUpperCase()] || 'GLOBAL';
}

function deepMerge<T>(base: T, override: any): T {
  if (!override) return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...base };
  for (const k of Object.keys(override)) {
    const v = override[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = deepMerge((base as any)?.[k] ?? {}, v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function getRegionContent(region: RegionKey): RegionContent {
  if (region === 'GLOBAL') return GLOBAL_CONTENT;
  return deepMerge(GLOBAL_CONTENT, OVERRIDES[region] || {});
}

export const SUPPORTED_REGIONS: RegionKey[] = ['IN', 'GCC', 'SEA', 'US', 'EU', 'GLOBAL'];
