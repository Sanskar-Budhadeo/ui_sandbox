/**
 * Layer 2 — Render Smoke
 *
 * Dynamically imports every page component under src and renders it inside
 * a MemoryRouter + QueryClientProvider, with all Supabase + auth hooks mocked.
 * Asserts the page mounts without throwing.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { listPageFiles, pageNameFromPath } from './utils/route-scanner';
import { shouldSkip } from './render-skip';
import { mockSupabase } from './utils/mock-supabase';
import { relative, join } from 'path';

const ROOT = join(__dirname, '..', '..');

// ---- Mock Supabase client globally
vi.mock('@/integrations/supabase/client', () => ({ supabase: mockSupabase }));

// ---- Mock all auth hooks
const stubUser = { id: 'u1', email: 't@test.com' };
const stubAuth = {
  user: stubUser,
  loading: false,
  session: { user: stubUser },
  signOut: vi.fn(),
  isAuthenticated: true,
};
const stubClinic = {
  clinic: { id: 'clinic-1', name: 'Test Clinic', clinic_id: 'clinic-1' },
  clinicId: 'clinic-1',
  loading: false,
  error: null,
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => stubAuth,
  AuthProvider: ({ children }: any) => children,
}));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => stubClinic }));
vi.mock('@/clinic-admin/hooks/useClinicAdminAuth', () => ({
  useClinicAdminAuth: () => ({ ...stubAuth, ...stubClinic }),
}));
vi.mock('@/doctor/hooks/useDoctorAuth', () => ({
  useDoctorAuth: () => ({ ...stubAuth, doctorProfile: { id: 'd1', clinic_id: 'clinic-1' }, ...stubClinic }),
}));
vi.mock('@/staff/hooks/useStaffAuth', () => ({
  useStaffAuth: () => ({ ...stubAuth, staffProfile: { id: 's1', clinic_id: 'clinic-1' }, ...stubClinic }),
}));
vi.mock('@/gp/hooks/useGPAuth', () => ({
  useGPAuth: () => ({ ...stubAuth, ...stubClinic }),
}));
vi.mock('@/academy/hooks/useAcademyAuth', () => ({
  useAcademyAuth: () => ({ ...stubAuth, ...stubClinic }),
}));
vi.mock('@/consumer/hooks/useAuth', () => ({
  useAuth: () => stubAuth,
}));
vi.mock('@/contexts/BranchContext', () => ({
  useBranch: () => ({ branchId: 'branch-1', branches: [], setBranchId: vi.fn(), loading: false }),
  BranchProvider: ({ children }: any) => children,
}));

// Silence framer-motion / heavy chart libraries
vi.mock('recharts', () => new Proxy({}, { get: () => () => null }));
vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => (props: any) => React.createElement('div', props, props?.children) }),
  AnimatePresence: ({ children }: any) => children,
  useScroll: () => ({ scrollY: { onChange: () => {} } }),
  useTransform: () => 0,
  useInView: () => true,
  useMotionValue: () => ({ set: () => {}, get: () => 0 }),
}));

const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
  });
  return React.createElement(
    QueryClientProvider,
    { client: qc },
    React.createElement(MemoryRouter, null, children),
  );
};

const RUN = process.env.RUN_RENDER_SMOKE === '1';
describe.skipIf(!RUN)('Layer 2 — Render Smoke (set RUN_RENDER_SMOKE=1 to enable)', () => {
  const pages = listPageFiles().filter((f) => !shouldSkip(f));

  it('discovers a meaningful number of pages', () => {
    expect(pages.length).toBeGreaterThan(50);
  });

  const failures: { page: string; error: string }[] = [];
  let originalConsoleError: any;
  beforeAll(() => {
    originalConsoleError = console.error;
    console.error = () => {}; // suppress noisy React warnings
  });

  for (const file of pages) {
    const name = pageNameFromPath(file);
    const rel = relative(ROOT, file).replace(/\\/g, '/');
    it(`mounts ${name}`, async () => {
      let mod: any;
      try {
        mod = await import(/* @vite-ignore */ '/' + rel);
      } catch (e: any) {
        failures.push({ page: name, error: 'import: ' + e.message });
        // Import failure is a real defect — fail the test
        throw e;
      }
      const Cmp = mod.default ?? mod[name];
      if (!Cmp) {
        // Page has no default export — skip silently (utility files in /pages)
        return;
      }
      try {
        const { unmount } = render(React.createElement(Wrapper, null, React.createElement(Cmp)));
        unmount();
        cleanup();
      } catch (e: any) {
        failures.push({ page: name, error: e.message });
        throw new Error(`${name} crashed on mount: ${e.message}`);
      }
    });
  }
});
