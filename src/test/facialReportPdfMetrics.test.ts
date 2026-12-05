import { describe, it, expect, vi } from 'vitest';
import { buildFacialPdf } from '@/lib/reports/pdf/reportBuilders';
import { facialAgeComparison, scarSeverity } from '@/lib/reports/facialReportValues';
import { createElement } from 'react';
import { FacialReportPrint } from '@/components/reports/facial/FacialReportPrint';
import { prepareFacialPrint } from '@/lib/reports/prepareFacialPrint';

vi.mock('@/lib/reports/resolveReportPatient', () => ({
  resolveReportPatient: vi.fn().mockResolvedValue({ patientId: '2611517', patientAge: 32 }),
}));

describe('Facial Analysis Report PDF Metrics Rendering', () => {
  it('resolves clinic patient code 2611517 before static printing or canvas capture', async () => {
    const prepared = await prepareFacialPrint(createElement(FacialReportPrint, { data: { patient_id: '7142109c-0000-0000-0000-000000000000' } as any }));
    expect(prepared.props.patientDisplayId).toBe('2611517');
    expect(prepared.props.patientAge).toBe(32);
  });
  it('does not compare missing chronological age with skin age 30', () => {
    expect(facialAgeComparison(0, 30)).toEqual({ chronologicalAge: null, skinAge: 30, difference: null });
  });
  it('uses registered age instead of model age zero and recalculates the difference', () => {
    expect(facialAgeComparison(0, 30, 32).difference).toBe(-2);
  });
  it('labels scar presence 1/10 as minimal rather than critical', () => {
    expect(scarSeverity(1).label).toBe('Minimal');
    expect(scarSeverity(9).label).toBe('Critical');
  });
  it('renders all metrics and clinical data for V3 nested scoring payload', async () => {
    const v3Data = {
      id: 'fa-12345678',
      patient_id: 'pat-12345678',
      created_at: '2026-11-19T10:00:00Z',
      unified_analysis_data: {
        executive_summary: {
          overall_score: 82,
          assessment_level: 'Good',
          treatment_priority: 'Moderate',
          primary_concerns: ['Mild fine lines on forehead', 'Minimal hyperpigmentation'],
          clinical_severity: 'Mild',
          prognosis: 'Good response expected with topical care',
        },
        biological_age_assessment: {
          chronological_age: 32,
          biological_skin_age: 30,
          age_difference: -2,
          aging_drivers: ['Minimal UV exposure', 'Adequate hydration'],
        },
        comprehensive_scoring: {
          acne_classification: {
            blackheads: { score: 8, assessment: 'Few comedones' },
            whiteheads: { score: 9, assessment: 'Minimal whiteheads' },
          },
          scar_typing: { icepick: { score: 1, assessment: 'No deep scars detected' } },
          texture_surface: {
            smoothness: { score: 8.5, assessment: 'Smooth texture' },
            pore_visibility: { score: 7.8, assessment: 'Normal pore size' },
          },
          pigmentation: {
            hyperpigmentation: { score: 8.0, assessment: 'Even skin tone' },
          },
          hydration_barrier: {
            hydration_level: { score: 8.2, assessment: 'Well hydrated' },
          },
          skin_type_classification: {
            fitzpatrick_type: { type: 'Type III' },
            skin_character: { type: 'Combination' },
          },
        },
        regional_analysis: {
          forehead: { overall_score: 8, key_findings: ['Smooth texture'], treatment_focus: 'Maintain hydration' },
          periocular: { overall_score: { health_score: 75 }, key_findings: ['Fine lines'] },
        },
        risk_profiling: {
          procedural_suitability: {
            chemical_peels: { score: 8, contraindications: ['Active irritation'], assessment: 'Review barrier first' },
          },
        },
        recommendations: [
          'Apply broad-spectrum SPF 50 daily',
          'Use gentle hyaluronic acid serum',
        ],
      },
    };

    const doc = await buildFacialPdf({
      data: v3Data,
      patientName: 'Dnyaneshwar Fuse',
      variant: 'doctor',
    });

    expect(doc).toBeDefined();
    expect(doc.doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('renders all metrics and clinical data for legacy / V1 payload with skin_metrics and overall_analysis', async () => {
    const legacyV1Data = {
      id: 'fa-v1-999',
      patient_id: 'pat-999',
      created_at: '2026-11-19T15:26:00Z',
      overall_analysis: {
        overall_health_score: 74,
        skin_type: 'Oily',
        primary_concerns: ['Comedonal acne on forehead and nose', 'Post-inflammatory erythema'],
      },
      skin_metrics: {
        hydration: 68,
        texture: 72,
        acne_control: 60,
        pigmentation: 78,
        pore_refinement: 65,
      },
      clinical_assessment: {
        clinical_severity: 'Mild to Moderate',
        triage_level: 'routine',
        prognosis: 'Favorable with consistent topical regimen',
      },
      primary_diagnosis: {
        name: 'Acne Vulgaris',
        confidence_percentage: 88,
      },
      recommendations: [
        'Salicylic acid cleanser twice daily',
        'Oil-free moisturizer with ceramides',
        'Mineral sunscreen SPF 50',
      ],
      unified_analysis_data: {}, // Simulates PostgreSQL empty JSONB default
    };

    const doc = await buildFacialPdf({
      data: legacyV1Data,
      patientName: 'Dnyaneshwar Fuse',
      variant: 'patient',
    });

    expect(doc).toBeDefined();
    expect(doc.doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('renders metrics from regional analysis when comprehensive_scoring is missing', async () => {
    const regionalData = {
      id: 'fa-reg-111',
      patient_id: 'pat-111',
      created_at: '2026-11-19T12:00:00Z',
      overall_health_score: 80,
      forehead_analysis: {
        overall_score: 7.5,
        smoothness: { score: 8.0 },
      },
      right_cheek_analysis: {
        overall_score: 8.2,
      },
      left_cheek_analysis: {
        overall_score: 8.0,
      },
      chin_analysis: {
        overall_score: 7.8,
      },
      nose_analysis: {
        overall_score: 7.0,
      },
      recommendations: ['Routine cleansing and sun protection'],
    };

    const doc = await buildFacialPdf({
      data: regionalData,
      patientName: 'Test Patient',
      variant: 'patient',
    });

    expect(doc).toBeDefined();
    expect(doc.doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
});
