import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

// Mock supabase client for unit checks
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  },
}));

import { getSystemRolePermission } from '@/hooks/useRolePermissions';
import { QA_PORTALS, resolvePortal } from '../../scripts/qa/portals';

describe('QA Master Test Suite — Portals, Credentials & Route Integrity', () => {

  describe('1. Environment & Credentials Resolution (.env.qa)', () => {
    const envQaPath = path.resolve(process.cwd(), '.env.qa');
    const envExists = fs.existsSync(envQaPath);

    it('.env.qa exists in project root', () => {
      expect(envExists).toBe(true);
    });

    if (envExists) {
      const rawEnv = fs.readFileSync(envQaPath, 'utf-8');
      const parseEnv = (content: string) => {
        const out: Record<string, string> = {};
        for (const line of content.split(/\r?\n/)) {
          const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
          if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
        }
        return out;
      };
      const env = parseEnv(rawEnv);

      it('defines E2E_BASE_URL', () => {
        expect(env.E2E_BASE_URL).toBeDefined();
        expect(env.E2E_BASE_URL.length).toBeGreaterThan(0);
      });

      it('defines Super Admin credentials', () => {
        expect(env.SMOKE_TEST_SUPER_ADMIN_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_SUPER_ADMIN_PASSWORD).toBeTruthy();
      });

      it('defines Clinic Admin A credentials', () => {
        expect(env.SMOKE_TEST_ADMIN_A_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_ADMIN_A_PASSWORD).toBeTruthy();
      });

      it('defines Clinic Admin B credentials (tenant isolation)', () => {
        expect(env.SMOKE_TEST_ADMIN_B_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_ADMIN_B_PASSWORD).toBeTruthy();
        // Ensure Admin A and Admin B are distinct accounts for isolation testing
        expect(env.SMOKE_TEST_ADMIN_B_EMAIL).not.toEqual(env.SMOKE_TEST_ADMIN_A_EMAIL);
      });

      it('defines Doctor credentials', () => {
        expect(env.SMOKE_TEST_DOCTOR_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_DOCTOR_PASSWORD).toBeTruthy();
      });

      it('defines Staff / Receptionist credentials', () => {
        expect(env.SMOKE_TEST_STAFF_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_STAFF_PASSWORD).toBeTruthy();
      });

      it('defines Kiosk credentials', () => {
        expect(env.SMOKE_TEST_KIOSK_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_KIOSK_PASSWORD).toBeTruthy();
      });

      it('defines Dermatoscope credentials', () => {
        expect(env.SMOKE_TEST_DERMATOSCOPE_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_DERMATOSCOPE_PASSWORD).toBeTruthy();
      });

      it('defines GP & GP-Derma credentials', () => {
        expect(env.SMOKE_TEST_GP_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_GP_PASSWORD).toBeTruthy();
      });

      it('defines Academy credentials', () => {
        expect(env.SMOKE_TEST_ACADEMY_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_ACADEMY_PASSWORD).toBeTruthy();
      });

      it('defines Consumer / Patient credentials', () => {
        expect(env.SMOKE_TEST_CONSUMER_EMAIL).toContain('@');
        expect(env.SMOKE_TEST_CONSUMER_PASSWORD).toBeTruthy();
      });
    }
  });

  describe('2. Portal Definition and Metadata Catalog', () => {
    it('defines all canonical portals in QA_PORTALS', () => {
      const slugs = QA_PORTALS.map((p) => p.slug);
      expect(slugs).toContain('super-admin');
      expect(slugs).toContain('clinic-admin');
      expect(slugs).toContain('doctor');
      expect(slugs).toContain('staff');
      expect(slugs).toContain('consumer');
      expect(slugs).toContain('kiosk');
      expect(slugs).toContain('dermatoscope');
      expect(slugs).toContain('gp');
      expect(slugs).toContain('academy');
      expect(slugs).toContain('trials');
      expect(slugs).toContain('security');
      expect(slugs).toContain('mobile');
    });

    it('resolves portal definitions cleanly by slug, label, or prefix', () => {
      expect(resolvePortal('doctor').slug).toBe('doctor');
      expect(resolvePortal('Super Admin').slug).toBe('super-admin');
      expect(resolvePortal('CA').slug).toBe('clinic-admin');
      expect(resolvePortal('KIO').slug).toBe('kiosk');
      expect(resolvePortal('DRM').slug).toBe('dermatoscope');
      expect(resolvePortal('GP').slug).toBe('gp');
      expect(resolvePortal('CON').slug).toBe('consumer');
      expect(resolvePortal('STF').slug).toBe('staff');
    });
  });

  describe('3. Core App Router Portal Mounts (src/App.tsx)', () => {
    const appTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');

    it('mounts all professional and consumer portal routes', () => {
      expect(appTsx).toMatch(/<Route path="\/admin\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/clinic-admin\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/doctor\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/staff\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/kiosk\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/dermatoscope\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/gp\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/gp-derma\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/academy\/\*"/);
      expect(appTsx).toMatch(/<Route path="\/\*" element=\{<ConsumerRoutes \/>\}/);
    });

    it('mounts shared communication hubs (WhatsApp Hub and Team Chat Hub)', () => {
      expect(appTsx).toMatch(/<Route path="\/whatsapp-hub"/);
      expect(appTsx).toMatch(/<Route path="\/chat-hub"/);
      expect(appTsx).toMatch(/<Route path="\/team-hub"/);
    });

    it('mounts unified login and authentication entry points', () => {
      expect(appTsx).toMatch(/<Route path="\/portal-login"/);
      expect(appTsx).toMatch(/<Route path="\/reset-password"/);
    });
  });

  describe('4. Role Matrix Permissions & Security Guards', () => {
    it('allows doctor to view and create billing but forbids edit and delete', () => {
      const perm = getSystemRolePermission('doctor', 'billing');
      expect(perm.can_view).toBe(true);
      expect(perm.can_create).toBe(true);
      expect(perm.can_edit).toBe(false);
      expect(perm.can_delete).toBe(false);
    });

    it('completely denies therapist billing access', () => {
      const perm = getSystemRolePermission('therapist', 'billing');
      expect(perm.can_view).toBe(false);
      expect(perm.can_create).toBe(false);
      expect(perm.can_edit).toBe(false);
      expect(perm.can_delete).toBe(false);
    });

    it('defaults unconfigured staff roles to view-only settings protection', () => {
      const perm = getSystemRolePermission('nurse', 'settings');
      expect(perm.can_view).toBe(true);
      expect(perm.can_create).toBe(false);
      expect(perm.can_edit).toBe(false);
      expect(perm.can_delete).toBe(false);
    });
  });

  describe('5. Public Patient Route Bypass vs TenantAccessGate', () => {
    const publicPatientRoutesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/routing/publicPatientRoutes.tsx'),
      'utf-8'
    );

    it('mounts public patient forms directly via publicPatientRoutes', () => {
      expect(publicPatientRoutesSrc).toMatch(/PUBLIC_PATIENT_PATHS/);
      expect(publicPatientRoutesSrc).toMatch(/export function publicPatientRoutes/);
    });

    it('verifies public patient bypass routes allow public tokens without tenant login', async () => {
      const { isPublicPatientPath, PUBLIC_PATIENT_PATHS } = await import('@/lib/publicPatientPaths');
      expect(PUBLIC_PATIENT_PATHS.length).toBeGreaterThan(0);
      expect(isPublicPatientPath('/questionnaire/sample-token-123')).toBe(true);
      expect(isPublicPatientPath('/complete-profile/sample-token-123')).toBe(true);
      expect(isPublicPatientPath('/register/branch-uuid-456')).toBe(true);
      expect(isPublicPatientPath('/doctor/dashboard')).toBe(false);
      expect(isPublicPatientPath('/clinic-admin/billing')).toBe(false);
    });
  });
});
