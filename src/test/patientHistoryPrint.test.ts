import { describe, it, expect } from 'vitest';
import { generatePatientHistoryHtml } from '@/lib/patientHistory/patientHistoryPrint';
import { resolveHistoryTemplate } from '@/lib/patientHistory/historyTemplate';

describe('generatePatientHistoryHtml', () => {
  it('generates complete patient history html with clinic header, patient details, and medical records', () => {
    const html = generatePatientHistoryHtml({
      clinic: {
        clinic_name: 'Aurora Clinic',
        address: 'MG Road, Pune',
        phone: '+91 9876543210',
      },
      patient: {
        full_name: 'Aarav Verma',
        patient_code: 'PAT-2026-001',
        phone: '+91 90000 00001',
        gender: 'female',
        date_of_birth: '2004-02-20',
      },
      data: {
        caseSheets: [
          {
            id: 'cs-1',
            visit_date: '2026-02-20T10:00:00Z',
            chief_complaint: 'Recurring breakouts on face',
            history_of_present_illness: 'Mild erythema and pustules',
            primary_diagnosis: 'L70.0 Acne vulgaris',
            skin_examination: 'Multiple open and closed comedones on T-zone',
            treatment_plan: 'Topical retinoid + gentle cleanser',
            follow_up_instructions: 'Review in 4 weeks',
          },
        ],
        prescriptions: [
          {
            id: 'rx-1',
            created_at: '2026-07-31T09:00:00Z',
            medications: [
              { name: 'Face Wash Salicylic Acid 2%', dose: 'Small amount', frequency: '1-0-1', duration: '6 weeks' },
              { name: 'Gel Clindamycin 1%', dose: 'Pea-sized', frequency: '1-0-0', duration: '6 weeks' },
            ],
          },
        ],
        notes: [],
        procedures: [
          {
            id: 'pb-1',
            start_date: '2026-09-06T11:00:00Z',
            total_sessions: 6,
            completed_sessions: 2,
            booking_status: 'in_progress',
            clinic_procedures: { procedure_name: 'TATTOO REMOVAL' },
          },
        ],
        invoices: [
          {
            id: 'inv-1',
            invoice_number: 'INV-2026-001',
            created_at: '2026-09-06T12:00:00Z',
            total_amount: 15000,
            paid_amount: 10000,
            balance_amount: 5000,
            status: 'partial',
          },
        ],
        appointments: [
          {
            id: 'app-1',
            appointment_date: '2026-11-06T10:00:00Z',
            appointment_type: 'consultation',
            status: 'scheduled',
            doctor: { full_name: 'Dr. Patel' },
          },
        ],
        template: resolveHistoryTemplate(null),
      },
    });

    expect(html).toContain('Aurora Clinic');
    expect(html).toContain('Dnyaneshwar I Ravindra More');
    expect(html).toContain('PAT-2026-001');
    expect(html).toContain('Complete Patient Medical History');
    expect(html).toContain('Recurring breakouts on face');
    expect(html).toContain('L70.0 Acne vulgaris');
    expect(html).toContain('Face Wash Salicylic Acid 2%');
    expect(html).toContain('TATTOO REMOVAL');
    expect(html).toContain('INV-2026-001');
    expect(html).toContain('Dr. Patel');
  });
});

