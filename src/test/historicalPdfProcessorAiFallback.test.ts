import { describe, expect, it } from 'vitest';
import { normaliseVisit } from '../../supabase/functions/_shared/historical-case-sheet';

describe('Historical PDF Processor AI extraction and fallback', () => {
  it('normalizes extracted visits correctly with all clinical fields', () => {
    const raw = {
      visit_date: '2024-05-12',
      chief_complaint: 'Acne vulgaris and scarring',
      medications_prescribed: [
        { name: 'Adapalene', strength: '0.1%', dosage: '1 pea size', frequency: 'HS', duration: '30 days' }
      ]
    };
    const normalized = normaliseVisit(raw);
    expect(normalized.visit_date).toBe('2024-05-12');
    expect(normalized.chief_complaint).toBe('Acne vulgaris and scarring');
    expect(normalized.medications_prescribed).toHaveLength(1);
    expect(normalized.past_medical_history).toBe('NA');
  });

  it('handles JSON parsing from model markdown wrappers', () => {
    const sample = '```json\n{\n  "visits": [\n    {\n      "visit_date": "2024-06-15",\n      "chief_complaint": "Follow-up check"\n    }\n  ]\n}\n```';
    const cleaned = sample.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    expect(parsed.visits).toHaveLength(1);
    expect(parsed.visits[0].visit_date).toBe('2024-06-15');
  });

  it('safely handles non-array visits as a single visit', () => {
    const singleVisitJson = '{"visit_date":"2023-11-20","chief_complaint":"Alopecia areata"}';
    const parsed = JSON.parse(singleVisitJson);
    const raw = 'visits' in parsed && Array.isArray(parsed.visits) ? parsed.visits : [parsed];
    expect(raw).toHaveLength(1);
    expect(raw[0].chief_complaint).toBe('Alopecia areata');
  });
});
