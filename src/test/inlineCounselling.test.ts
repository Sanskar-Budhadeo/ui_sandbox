import { describe, it, expect } from 'vitest';
import {
  buildRecommendationPayload,
  buildRecommendationProcedurePayload,
} from '@/doctor/components/DermaSheet/InlineCounsellingTool';

describe('InlineCounsellingTool payload builders', () => {
  it('constructs a doctor_recommendations payload without non-existent columns (case_sheet_id, etc.)', () => {
    const payload = buildRecommendationPayload({
      doctorId: 'doc-123',
      patientId: 'pat-456',
      clinicId: 'clinic-789',
      priority: 'high',
      notes: 'Patient interested in full peel cycle.',
    });

    expect(payload).toEqual({
      doctor_id: 'doc-123',
      patient_id: 'pat-456',
      clinic_id: 'clinic-789',
      priority: 'high',
      status: 'pending',
      notes: 'Patient interested in full peel cycle.',
    });

    // Ensure non-existent columns are strictly absent
    expect(payload).not.toHaveProperty('case_sheet_id');
    expect(payload).not.toHaveProperty('recommendation_type');
    expect(payload).not.toHaveProperty('recommendation_notes');
    expect(payload).not.toHaveProperty('procedure_id');
  });

  it('generates fallback notes when doctor leaves notes blank', () => {
    const payload = buildRecommendationPayload({
      doctorId: 'doc-123',
      patientId: 'pat-456',
      clinicId: 'clinic-789',
      priority: 'normal',
      diagnosis: 'Acne Vulgaris',
    });

    expect(payload.notes).toBe('Counselling for: Acne Vulgaris');
  });

  it('builds recommendation_procedures payload correctly when procedure is provided', () => {
    const procPayload = buildRecommendationProcedurePayload({
      recommendationId: 'rec-001',
      selectedProcedureId: 'proc-1',
      matchedProcedureName: 'Black Peel',
      clinicalNotes: 'Avoid sun exposure',
    });

    expect(procPayload).toEqual({
      recommendation_id: 'rec-001',
      procedure_id: 'proc-1',
      procedure_name: 'Black Peel',
      suggested_sessions: 1,
      clinical_notes: 'Avoid sun exposure',
      sort_order: 0,
    });
  });

  it('falls back to procedureName when no procedure was selected from the dropdown', () => {
    const procPayload = buildRecommendationProcedurePayload({
      recommendationId: 'rec-001',
      procedureName: 'BLACK PEEL',
    });

    expect(procPayload).toEqual({
      recommendation_id: 'rec-001',
      procedure_id: null,
      procedure_name: 'BLACK PEEL',
      suggested_sessions: 1,
      clinical_notes: null,
      sort_order: 0,
    });
  });

  it('returns null when no procedure info is present', () => {
    const procPayload = buildRecommendationProcedurePayload({
      recommendationId: 'rec-001',
    });

    expect(procPayload).toBeNull();
  });
});

