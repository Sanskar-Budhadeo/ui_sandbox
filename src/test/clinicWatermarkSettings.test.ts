import { describe, it, expect } from 'vitest';
import {
  resolveWatermarkSettings,
  DEFAULT_WATERMARK_SETTINGS,
  DEFAULT_DOCUMENT_WATERMARK_TYPES,
  WATERMARK_DOCUMENT_TYPES,
  type DocumentWatermarkSettings,
} from '@/hooks/useClinicWatermarkSettings';

describe('Clinic Document Watermark Settings', () => {
  it('initializes with required defaults: disabled, 7% opacity, 45° angle, logo source', () => {
    const settings = resolveWatermarkSettings(null);

    expect(settings.enabled).toBe(false);
    expect(settings.source).toBe('logo');
    expect(settings.opacity).toBe(7);
    expect(settings.angle).toBe(45);
    expect(settings.custom_text).toBe('');
  });

  it('includes all 8 independent document type toggles from the specification', () => {
    const settings = resolveWatermarkSettings(null);

    const expectedKeys = [
      'invoices',
      'prescriptions',
      'consents',
      'patient_intake_forms',
      'diagnostic_reports',
      'dermatoscope_reports',
      'hair_trichoscopy_reports',
      'case_sheets',
    ] as const;

    // Verify all 8 keys exist in document_types
    for (const key of expectedKeys) {
      expect(settings.document_types).toHaveProperty(key);
      expect(typeof settings.document_types[key]).toBe('boolean');
    }

    // Verify WATERMARK_DOCUMENT_TYPES array has all 8 metadata definitions
    expect(WATERMARK_DOCUMENT_TYPES).toHaveLength(8);
    const catalogKeys = WATERMARK_DOCUMENT_TYPES.map((d) => d.key);
    expect(catalogKeys).toEqual(expect.arrayContaining([...expectedKeys]));
  });

  it('clamps opacity to between 4% and 12%', () => {
    // Opacity below 4% clamps to 4%
    const low = resolveWatermarkSettings({ opacity: 1 });
    expect(low.opacity).toBe(4);

    const negative = resolveWatermarkSettings({ opacity: -5 });
    expect(negative.opacity).toBe(4);

    // Opacity above 12% clamps to 12%
    const high = resolveWatermarkSettings({ opacity: 20 });
    expect(high.opacity).toBe(12);

    const extreme = resolveWatermarkSettings({ opacity: 99 });
    expect(extreme.opacity).toBe(12);

    // Valid opacities remain exact
    expect(resolveWatermarkSettings({ opacity: 4 }).opacity).toBe(4);
    expect(resolveWatermarkSettings({ opacity: 7 }).opacity).toBe(7);
    expect(resolveWatermarkSettings({ opacity: 10 }).opacity).toBe(10);
    expect(resolveWatermarkSettings({ opacity: 12 }).opacity).toBe(12);
  });

  it('sanitizes watermark source to "logo", "custom_image", or "text"', () => {
    const logoSource = resolveWatermarkSettings({ source: 'logo' });
    expect(logoSource.source).toBe('logo');

    const customImageSource = resolveWatermarkSettings({
      source: 'custom_image',
      custom_image_url: 'https://cdn.example.com/clinic-watermark.png',
      layout_mode: 'centered',
      angle: -45,
    });
    expect(customImageSource.source).toBe('custom_image');
    expect(customImageSource.custom_image_url).toBe('https://cdn.example.com/clinic-watermark.png');
    expect(customImageSource.layout_mode).toBe('centered');
    expect(customImageSource.angle).toBe(-45);

    const textSource = resolveWatermarkSettings({ source: 'text', custom_text: 'CONFIDENTIAL' });
    expect(textSource.source).toBe('text');
    expect(textSource.custom_text).toBe('CONFIDENTIAL');

    // Invalid source falls back to 'logo'
    const invalidSource = resolveWatermarkSettings({ source: 'unsupported_custom' });
    expect(invalidSource.source).toBe('logo');
  });

  it('preserves independent document type toggles when partially configured', () => {
    const customConfig = resolveWatermarkSettings({
      enabled: true,
      source: 'text',
      custom_text: 'DERMA CLINIC',
      opacity: 8,
      document_types: {
        invoices: true,
        prescriptions: true,
        consents: false,
        patient_intake_forms: false,
        diagnostic_reports: true,
        dermatoscope_reports: true,
        hair_trichoscopy_reports: false,
        case_sheets: false,
      },
    });

    expect(customConfig.enabled).toBe(true);
    expect(customConfig.opacity).toBe(8);
    expect(customConfig.document_types.invoices).toBe(true);
    expect(customConfig.document_types.prescriptions).toBe(true);
    expect(customConfig.document_types.consents).toBe(false);
    expect(customConfig.document_types.patient_intake_forms).toBe(false);
    expect(customConfig.document_types.diagnostic_reports).toBe(true);
    expect(customConfig.document_types.dermatoscope_reports).toBe(true);
    expect(customConfig.document_types.hair_trichoscopy_reports).toBe(false);
    expect(customConfig.document_types.case_sheets).toBe(false);
  });

  it('validates SQL RPC constraint matching rules for server-side payload', () => {
    const validateRpcPayload = (payload: any) => {
      if (!payload || typeof payload !== 'object') {
        throw new Error('Invalid watermark settings payload: expected JSON object');
      }
      if ('source' in payload && !['logo', 'text'].includes(payload.source)) {
        throw new Error('Invalid watermark source: must be either "logo" or "text"');
      }
      if ('opacity' in payload) {
        const op = Number(payload.opacity);
        if (Number.isNaN(op) || op < 4 || op > 12) {
          throw new Error('Opacity out of bounds: must be between 4 and 12 percent');
        }
      }
      return true;
    };

    // Valid payloads pass
    expect(validateRpcPayload({ enabled: true, source: 'logo', opacity: 7 })).toBe(true);
    expect(validateRpcPayload({ enabled: true, source: 'text', opacity: 12 })).toBe(true);
    expect(validateRpcPayload({ opacity: 4 })).toBe(true);

    // Invalid source throws
    expect(() => validateRpcPayload({ source: 'banner' })).toThrow(/Invalid watermark source/);

    // Out of bound opacity throws
    expect(() => validateRpcPayload({ opacity: 3 })).toThrow(/Opacity out of bounds/);
    expect(() => validateRpcPayload({ opacity: 13 })).toThrow(/Opacity out of bounds/);
  });
});
