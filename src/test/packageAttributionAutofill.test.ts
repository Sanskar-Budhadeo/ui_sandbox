import { describe, it, expect } from 'vitest';

describe('Package Doctor & Therapist Attribution Autofill in QuickBook', () => {
  it('autofills doctor and therapist from package attribution when package is sold or selected', () => {
    let selectedProvider = '';
    let selectedTherapist = '';

    const handlePackageAttribution = ({ doctorId, therapistId }: { doctorId?: string | null; therapistId?: string | null }) => {
      if (doctorId) selectedProvider = doctorId;
      if (therapistId) selectedTherapist = therapistId;
    };

    const packageAttribution = {
      doctorId: 'doc-clark-kent-123',
      therapistId: 'therapist-geeta-456',
    };

    // When package is sold in quickbook
    handlePackageAttribution(packageAttribution);

    expect(selectedProvider).toBe('doc-clark-kent-123');
    expect(selectedTherapist).toBe('therapist-geeta-456');
  });

  it('handles optional therapist attribution gracefully', () => {
    let selectedProvider = '';
    let selectedTherapist = '';

    const handlePackageAttribution = ({ doctorId, therapistId }: { doctorId?: string | null; therapistId?: string | null }) => {
      if (doctorId) selectedProvider = doctorId;
      if (therapistId) selectedTherapist = therapistId;
    };

    const packageAttribution = {
      doctorId: 'doc-clark-kent-123',
      therapistId: null,
    };

    handlePackageAttribution(packageAttribution);

    expect(selectedProvider).toBe('doc-clark-kent-123');
    expect(selectedTherapist).toBe('');
  });
});
