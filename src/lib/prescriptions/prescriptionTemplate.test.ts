import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  printHtmlDocument: vi.fn().mockReturnValue(true),
  fetchActiveLetterhead: vi.fn(),
  fetchClinicHeaderBranding: vi.fn(),
  selectedCols: '' as string,
  appointmentQueried: false,
}));

vi.mock('@/utils/printHtmlDocument', () => ({
  printHtmlDocument: (...args: any[]) => mocks.printHtmlDocument(...args),
}));

vi.mock('@/utils/clinicLetterhead', () => ({
  fetchActiveLetterhead: (...args: any[]) => mocks.fetchActiveLetterhead(...args),
  fetchClinicHeaderBranding: (...args: any[]) => mocks.fetchClinicHeaderBranding(...args),
  buildClinicHeaderHtml: (branding: any) => `<div class="default-header">${branding?.name}</div>`,
  wrapHtmlWithLetterhead: (html: string) => `<div class="rx-letterhead-page">${html}</div>`,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      select: (cols: string) => {
        if (table === 'prescriptions') {
          mocks.selectedCols = cols;
        }
        const makeQuery = (val?: any) => ({
          eq: (_f: string, v: any) => makeQuery(v ?? val),
          maybeSingle: async () => {
            if (table === 'prescriptions') {
              return {
                data: {
                  id: 'rx-test-1',
                  created_at: '2026-11-06T10:00:00Z',
                  prescription_number: 'RX-2026-000452',
                  medications: [{ name: 'Paracetamol', dosage: '500mg', frequency: '1-0-1' }],
                  procedures: [],
                  prescription_metadata: { diagnosis: 'Fever' },
                  prescription_html: null,
                  doctor_id: 'doc-user-1',
                  patient_id: 'patient-1',
                  clinic_id: 'clinic-1',
                  appointment_id: 'appt-1',
                  validity_date: '2026-12-06',
                },
                error: null,
              };
            }
            if (table === 'appointments') {
              mocks.appointmentQueried = true;
              return {
                data: {
                  clinic_id: 'clinic-1',
                  branch_id: 'branch-hadapsar',
                },
                error: null,
              };
            }
            if (table === 'profiles') {
              return {
                data: {
                  full_name: val === 'patient-1' ? 'Patient Two' : 'Dr. Demo Demo',
                  phone: '9876543210',
                  gender: 'female',
                  birth_date: '1996-01-01',
                },
                error: null,
              };
            }
            if (table === 'doctor_profiles') {
              return {
                data: {
                  id: 'doc-1',
                  user_id: 'doc-user-1',
                  clinic_id: 'clinic-1',
                  medical_license_number: 'MMC-2020-1234',
                  specialization: ['Dermatologist'],
                  credentials: ['MBBS', 'MD'],
                  signature_image_url: 'https://cdn.example.com/sig.png',
                  registration_details: { council: 'Maharashtra Medical Council' },
                },
                error: null,
              };
            }
            return { data: null, error: null };
          },
        });
        return {
          eq: (field: string, val: any) => makeQuery(val),
          or: () => ({
            maybeSingle: async () => ({
              data: {
                id: 'doc-1',
                user_id: 'doc-user-1',
                clinic_id: 'clinic-1',
                medical_license_number: 'MMC-2020-1234',
                specialization: ['Dermatologist'],
                credentials: ['MBBS', 'MD'],
                signature_image_url: 'https://cdn.example.com/sig.png',
                registration_details: { council: 'Maharashtra Medical Council' },
              },
              error: null,
            }),
          }),
        };
      },
    }),
  },
}));

import { buildPrescriptionDocument, printPrescriptionDocument } from './prescriptionTemplate';

describe('prescriptionTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.appointmentQueried = false;
    mocks.fetchActiveLetterhead.mockResolvedValue({
      url: null,
      margins: {
        top: 50,
        bottom: 30,
        left: 15,
        right: 15,
        show_header: true,
        show_footer: true,
        preprinted_stationery: true,
      },
    });
    mocks.fetchClinicHeaderBranding.mockResolvedValue({
      name: 'Medikno Wellness Clinic',
      logoUrl: 'https://cdn.example.com/logo.png',
      address: 'Hadapsar, Pune',
      phone: '+919999999999',
      email: 'contact@example.com',
      headerHtml: '<div class="custom-header"><h1>{{clinic_name}}</h1><p>Doctor: {{doctor_name}} ({{specialization}})</p><span>Reg: {{registration_number}} ({{council}})</span></div>',
      footerHtml: '<div class="custom-footer"><span>Signed by Dr. {{doctor_name}}</span><img src="{{signature_url}}" /></div>',
    });
  });

  it('queries prescriptions table without nonexistent branch_id and resolves branch from appointment', async () => {
    const doc = await buildPrescriptionDocument('rx-test-1');

    // Verify prescriptions column select does NOT include branch_id
    expect(mocks.selectedCols).not.toContain('branch_id');
    expect(mocks.selectedCols).toContain('appointment_id');
    // Verify appointments table was queried to resolve branch_id
    expect(mocks.appointmentQueried).toBe(true);
    // Verify fetchActiveLetterhead was called with the resolved branch
    expect(mocks.fetchActiveLetterhead).toHaveBeenCalledWith('clinic-1', 'branch-hadapsar');

    expect(doc.patientName).toBe('Patient Two');
  });

  it('replaces all {{tokens}} in custom header and custom footer correctly', async () => {
    const doc = await buildPrescriptionDocument('rx-test-1');

    expect(doc.html).toContain('Medikno Wellness Clinic');
    expect(doc.html).toContain('Doctor: Dr. Demo Demo (Dermatologist)');
    expect(doc.html).toContain('Reg: MMC-2020-1234 (Maharashtra Medical Council)');
    expect(doc.html).toContain('Signed by Dr. Dr. Demo Demo');
    expect(doc.html).toContain('https://cdn.example.com/sig.png');
    // Ensure no raw unreplaced tokens remain in header
    expect(doc.html).not.toContain('{{clinic_name}}');
    expect(doc.html).not.toContain('{{doctor_name}}');
    expect(doc.html).not.toContain('{{specialization}}');
    expect(doc.html).not.toContain('{{registration_number}}');
  });

  it('exports stationery settings and printPrescriptionDocument passes them to printHtmlDocument', async () => {
    const doc = await printPrescriptionDocument('rx-test-1');

    expect(doc.stationery).toEqual({
      enabled: true,
      topMm: 50,
    });
    expect(mocks.printHtmlDocument).toHaveBeenCalledWith(
      doc.html,
      doc.filename,
      { enabled: true, topMm: 50 },
      expect.anything(),
    );
  });
});

