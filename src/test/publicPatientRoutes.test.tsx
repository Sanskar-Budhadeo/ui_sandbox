import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Navigate, Routes, Route } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { isPublicPatientPath } from '@/lib/publicPatientPaths';
import { publicPatientRoutes } from '@/components/routing/publicPatientRoutes';
import { TenantAccessGate } from '@/components/tenant/TenantAccessGate';

const { rpc, signOut } = vi.hoisted(() => ({ rpc: vi.fn(), signOut: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, auth: { signOut } } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'other-clinic-patient' }, loading: false }) }));
vi.mock('@/contexts/TenantContext', () => ({ useTenant: () => ({ tenant: { clinicId: 'clinic', clinicName: 'Clinic' }, loading: false }) }));
vi.mock('@/pages/PreVisitQuestionnaire', () => ({ default: () => <input aria-label="Chief complaint" /> }));
vi.mock('@/pages/CompleteProfile', () => ({ default: () => <input aria-label="Date of birth" /> }));
vi.mock('@/pages/PublicEnquiryForm', () => ({ default: () => <input aria-label="Enquiry" /> }));
vi.mock('@/pages/PublicPatientRegistration', () => ({ default: () => <input aria-label="Registration" /> }));
vi.mock('@/pages/ConsentSignPage', () => ({ default: () => <input aria-label="Consent" /> }));
vi.mock('@/pages/PublicCareResponse', () => ({ default: () => <input aria-label="Care response" /> }));
vi.mock('@/pages/PublicPackageConsent', () => ({ default: () => <input aria-label="Package consent" /> }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('public patient link access', () => {
  it.each([
    ['/questionnaire/' + 'a'.repeat(32), 'Chief complaint'],
    ['/complete-profile/' + 'b'.repeat(32), 'Date of birth'],
    ['/enquiry/template', 'Enquiry'],
    ['/register/branch', 'Registration'],
    ['/consent-sign/patient/template/booking', 'Consent'],
    ['/n/patient/template/booking', 'Consent'],
    ['/care/' + 'c'.repeat(48), 'Care response'],
    ['/package-consent/' + 'd'.repeat(48), 'Package consent'],
  ])('opens %s without login or clinic membership checks', (path, field) => {
    render(<MemoryRouter initialEntries={[path]}><TenantAccessGate><Routes>
      {publicPatientRoutes()}
      <Route path="/portal-login" element={<input aria-label="Password" />} />
      <Route path="*" element={<Navigate to="/portal-login" replace />} />
    </Routes></TenantAccessGate></MemoryRouter>);
    expect(screen.getByRole('textbox', { name: field })).toBeDefined();
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });
  it('does not bypass membership for portal routes or extra path segments', () => {
    for (const path of ['/clinic-admin/settings', '/doctor/patients', '/staff/calendar', '/questionnaire/token/admin', '/complete-profile', '/register']) {
      expect(isPublicPatientPath(path)).toBe(false);
    }
  });
  it.each(['public-intake', 'profile-completion'])('%s accepts link tokens without a gateway login', fn => {
    const config = readFileSync('supabase/config.toml', 'utf8');
    expect(config.match(new RegExp(`\\[functions\\.${fn}\\]\\s*verify_jwt\\s*=\\s*(\\w+)`))?.[1]).toBe('false');
  });
});