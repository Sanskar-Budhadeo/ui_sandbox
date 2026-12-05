import { describe, it, expect, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { invalidateClinicState } from './clinicStateInvalidation';

describe('invalidateClinicState', () => {
  it('invalidates core clinic queries without throwing errors', async () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateClinicState(queryClient, 'test-clinic-id');

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-bootstrap'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-settings'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-branding'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-branches'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-doctors'] });
  });

  it('respects optional filter exclusions to avoid unneeded invalidations', async () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateClinicState(queryClient, 'test-clinic-id', {
      includeDoctors: false,
      includeBranches: false,
      includeSettings: false,
      includeBooking: false,
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-bootstrap'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-settings'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['clinic-branding'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['clinic-doctors'] });
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['clinic-branches'] });
  });
});
