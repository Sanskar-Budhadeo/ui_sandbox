import { beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const { mockInvoke, mockFrom } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: mockFrom,
    functions: {
      invoke: mockInvoke,
    },
  },
}));

vi.mock('@/utils/clinicLetterhead', () => ({
  fetchActiveLetterhead: vi.fn().mockResolvedValue({ url: null, margins: {} }),
  fetchClinicHeaderBranding: vi.fn().mockResolvedValue(null),
  buildClinicHeaderHtml: vi.fn().mockReturnValue(''),
  wrapHtmlWithLetterhead: vi.fn((html: string) => html),
}));

vi.mock('@/hooks/useClinicWatermarkSettings', () => ({
  fetchClinicWatermarkSettings: vi.fn().mockResolvedValue({ settings: {}, clinicLogoUrl: null, clinicName: '' }),
}));

import { buildPrescriptionDocument } from '@/lib/prescriptions/prescriptionTemplate';
import { translateHtml, translateHtmlBilingual } from '@/lib/translation/documentTranslate';

const MARATHI_MAP: Record<string, string> = {
  Medicine: 'औषध',
  Dosage: 'खुराक',
  Frequency: 'वारंवारता',
  Duration: 'कालावधी',
  Where: 'कुठे',
  Notes: 'टीप',
  Diagnosis: 'निदान',
  Advice: 'सल्ला',
  '1 tablet': '१ गोळी',
  'Morning & Night · After food': 'सकाळ व रात्री · जेवणानंतर',
  '10 days': '१० दिवस',
  'Affected area': 'प्रभावित भागावर',
  'drink only if you feel comfortable': 'फक्त तुम्हाला आरामदायी वाटल्यास प्या.',
};

function setupPrescriptionDbMocks() {
  const birthDate = new Date(Date.now() - 23.5 * 365.25 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const rxRow = {
    id: 'rx-1',
    created_at: '2026-12-03T10:30:00Z',
    prescription_number: 'RX-2026-000477',
    medications: [
      {
        brand_name: 'ASCORIL D SYRUP',
        generic_name: 'Dextromethorphan + Phenylephrine',
        strength: '100 ml',
        dosage: '1 tablet',
        frequency: '1-0-1',
        frequency_label: 'Morning & Night',
        timing: 'After food',
        duration: '10 days',
        application_method: 'Affected area',
        notes: 'drink only if you feel comfortable',
      },
    ],
    procedures: [],
    prescription_metadata: {
      follow_up_date: '2026-12-13',
      diagnosis: 'Acute cough',
    },
    prescription_html: null,
    doctor_id: null,
    patient_id: 'pat-1',
    clinic_id: 'clinic-1',
    appointment_id: null,
    validity_date: null,
  };

  const patientRow = {
    full_name: 'Harshvardhan Kamble',
    phone: '9000000001',
    gender: 'male',
    birth_date: birthDate,
  };

  mockFrom.mockImplementation((table: string) => {
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      or: () => chain,
      in: () => chain,
      limit: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: async () => {
        if (table === 'prescriptions') return { data: rxRow, error: null };
        if (table === 'profiles') return { data: patientRow, error: null };
        return { data: null, error: null };
      },
    };
    return chain;
  });
}

describe('bilingual prescription template rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupPrescriptionDbMocks();
    mockInvoke.mockImplementation(async (_fn: string, { body }: { body: { strings: string[]; context?: string } }) => ({
      data: {
        translations: body.strings.map((s) => MARATHI_MAP[s] ?? s),
      },
      error: null,
    }));
  });

  it('translates Dosage, Frequency, Duration, Where, and Notes while keeping patient name, age, contact number, dates, follow-up date, and medicine name in English', async () => {
    const doc = await buildPrescriptionDocument('rx-1', { language: 'mr' });

    // Dosage, Frequency, Duration, Where, Notes translated bilingually
    expect(doc.html).toContain('१ गोळी');
    expect(doc.html).toContain('सकाळ व रात्री · जेवणानंतर');
    expect(doc.html).toContain('१० दिवस');
    expect(doc.html).toContain('प्रभावित भागावर');
    expect(doc.html).toContain('फक्त तुम्हाला आरामदायी वाटल्यास प्या.');

    // Patient metadata, dates, follow-up, and medicine stay compact in English
    expect(doc.html).toContain('Harshvardhan Kamble');
    expect(doc.html).toContain('23 yrs · male · 9000000001');
    expect(doc.html).toContain('Date: <strong>03 Dec 2026</strong>');
    expect(doc.html).toContain('Rx No: <strong>RX-2026-000477</strong>');
    expect(doc.html).toContain('Follow-up:</strong> 13 Dec 2026');
    expect(doc.html).toContain('<strong>ASCORIL D SYRUP</strong>');
    expect(doc.html).not.toContain('१३ डिसें');
    expect(doc.html).not.toContain('०३ डिसें');
    expect(doc.html).not.toContain('९६२३३१६४८१');
    expect(doc.html).not.toContain('दिनांक:');

    // Never sends patient name, age, gender, phone, date, follow-up date, or medicine name for translation
    expect(mockInvoke).toHaveBeenCalledTimes(1);
    const sentStrings: string[] = mockInvoke.mock.calls[0][1].body.strings;
    expect(sentStrings).not.toContain('Harshvardhan Kamble');
    expect(sentStrings).not.toContain('23 yrs');
    expect(sentStrings).not.toContain('9000000001');
    expect(sentStrings).not.toContain('ASCORIL D SYRUP');
    expect(sentStrings).not.toContain('03 Dec 2026');
    expect(sentStrings).not.toContain('13 Dec 2026');
  });

  it('does not invoke translation in English-only mode', async () => {
    const doc = await buildPrescriptionDocument('rx-1', { language: 'en' });
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(doc.html).toContain('Harshvardhan Kamble');
    expect(doc.html).toContain('<strong>Follow-up:</strong> 13 Dec 2026');
  });
});

describe('translateHtmlBilingual for saved prescription HTML', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInvoke.mockImplementation(async (_fn: string, { body }: { body: { strings: string[]; context?: string } }) => ({
      data: {
        translations: body.strings.map((s) => MARATHI_MAP[s] ?? s),
      },
      error: null,
    }));
  });

  it('translates Dosage, Frequency, Duration, Where, and Notes while leaving names, age/contact, dates, follow-up date, and Rx IDs in English', async () => {
    const savedHtml = `
      <div>
        <div data-watermark-layer>Clinic Watermark</div>
        <div><strong>Harshvardhan Kamble</strong></div>
        <div>23 yrs · male · 9000000001</div>
        <div>Date: <strong>03 Dec 2026</strong></div>
        <div>Rx No: <strong>RX-2026-000477</strong></div>
        <table><tbody><tr>
          <td>1</td>
          <td><strong>ASCORIL D SYRUP</strong></td>
          <td>1 tablet</td>
          <td>1-0-1</td>
          <td>10 days</td>
          <td>Affected area</td>
          <td>drink only if you feel comfortable</td>
        </tr></tbody></table>
        <div><strong>Follow-up:</strong> <span>13 Dec 2026</span></div>
      </div>
    `;

    const out = await translateHtmlBilingual(savedHtml, 'mr');

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    const sentBody = mockInvoke.mock.calls[0][1].body;
    expect(sentBody.context).toBe('document');
    expect(sentBody.strings).not.toContain('Clinic Watermark');
    expect(sentBody.strings).not.toContain('23 yrs · male · 9000000001');
    expect(sentBody.strings).not.toContain('03 Dec 2026');
    expect(sentBody.strings).not.toContain('RX-2026-000477');
    expect(sentBody.strings).not.toContain('1-0-1');
    expect(sentBody.strings).not.toContain('Follow-up:');
    expect(sentBody.strings).not.toContain('13 Dec 2026');

    expect(out).toContain('<span lang="mr">१ गोळी</span>');
    expect(out).toContain('<span lang="mr">१० दिवस</span>');
    expect(out).toContain('<span lang="mr">प्रभावित भागावर</span>');
    expect(out).toContain('<span lang="mr">फक्त तुम्हाला आरामदायी वाटल्यास प्या.</span>');
    expect(out).not.toContain('<span lang="mr">Harshvardhan Kamble</span>');
    expect(out).not.toContain('<span lang="mr">ASCORIL D SYRUP</span>');
  });

  it('keeps translateHtml in document context', async () => {
    await translateHtml('<div>Total 9000000001</div>', 'mr');
    expect(mockInvoke).toHaveBeenCalledTimes(1);
    expect(mockInvoke.mock.calls[0][1].body.context).toBe('document');
  });
});

describe('translate-prescription edge function prompt rules', () => {
  it('instructs the model never to translate medicine names, patient names, age, contact numbers, dates, or follow-up dates', () => {
    const fnPath = path.resolve(process.cwd(), 'supabase/functions/translate-prescription/index.ts');
    const src = fs.readFileSync(fnPath, 'utf8');
    expect(src).toContain('NEVER translate medicine, product, brand, generic/salt');
    expect(src).toContain('patient/person/clinic names');
    expect(src).toContain('contact/phone numbers, follow-up dates, dates');
  });
});
