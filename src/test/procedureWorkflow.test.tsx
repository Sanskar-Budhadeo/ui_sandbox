import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { checkInPageEnabled, DEFAULT_CHECKIN_CONFIG, resolveCheckInConfig } from '@/lib/procedureCheckInConfig';
import { activeProtocolSteps, protocolReady, reorderProtocol, type ProtocolStep } from '@/lib/procedureProtocol';
import { ClinicProtocolChecklist } from '@/components/procedures/ClinicProtocolChecklist';
const steps: ProtocolStep[] = [
  { id: 'prep', label: 'Preparation', required: true, is_active: true, order: 0 },
  { id: 'photo', label: 'Photo', required: false, is_active: true, order: 1 },
  { id: 'off', label: 'Disabled', required: true, is_active: false, order: 2 },
];
afterEach(cleanup);
it('inherits clinic defaults when there is no procedure override', () => {
  expect(resolveCheckInConfig(DEFAULT_CHECKIN_CONFIG, null)).toEqual(DEFAULT_CHECKIN_CONFIG);
});
it('disables a procedure gate without changing clinic defaults', () => {
  const cfg = resolveCheckInConfig(DEFAULT_CHECKIN_CONFIG, { steps: { ...DEFAULT_CHECKIN_CONFIG.steps, otp: false } });
  expect(checkInPageEnabled(cfg, 3)).toBe(false);
  expect(DEFAULT_CHECKIN_CONFIG.steps.otp).toBe(true);
});
it('keeps vitals and contraindications reachable independently of their parent gates', () => {
  const cfg = resolveCheckInConfig(DEFAULT_CHECKIN_CONFIG, { steps: { ...DEFAULT_CHECKIN_CONFIG.steps, safety: false, verify: false } });
  expect(checkInPageEnabled(cfg, 1)).toBe(true);
  expect(checkInPageEnabled(cfg, 2)).toBe(true);
});
it('keeps completion reachable when signoff is disabled', () => {
  const cfg = resolveCheckInConfig(DEFAULT_CHECKIN_CONFIG, { steps: { ...DEFAULT_CHECKIN_CONFIG.steps, signoff: false } });
  expect(checkInPageEnabled(cfg, 9)).toBe(false);
  expect(checkInPageEnabled(cfg, 10)).toBe(true);
});
it('disabled consent cannot retain a blocking flag', () => {
  const cfg = resolveCheckInConfig(DEFAULT_CHECKIN_CONFIG, { steps: { ...DEFAULT_CHECKIN_CONFIG.steps, consent: false }, block_without_consent: true });
  expect(cfg.block_without_consent).toBe(false);
});
it('requires enabled mandatory steps, not disabled or optional steps', () => {
  expect(protocolReady(steps, {})).toBe(false);
  expect(protocolReady(steps, { prep: true })).toBe(true);
  expect(activeProtocolSteps(steps).map(step => step.id)).toEqual(['prep', 'photo']);
});
it('reorders protocol steps without changing identities or requirements', () => {
  const reordered = reorderProtocol(steps, 1, -1);
  expect(reordered.map(step => step.id)).toEqual(['photo', 'prep', 'off']);
  expect(reordered.map(step => step.order)).toEqual([0, 1, 2]);
  expect(reordered[1]?.required).toBe(true);
});
it('records checked mandatory steps and optional skip notes before continuing', () => {
  const done = vi.fn(); render(<ClinicProtocolChecklist steps={steps} onComplete={done} />);
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Preparation/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Skip note: Photo' }), { target: { value: 'Patient declined photo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(done).toHaveBeenCalledWith({ prep: true }, { photo: 'Patient declined photo' });
});