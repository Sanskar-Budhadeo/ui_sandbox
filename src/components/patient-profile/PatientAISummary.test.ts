import { describe, it, expect } from 'vitest';

/**
 * Mirror of the age computation and fallback summary synthesis from
 * supabase/functions/ai-patient-summary/index.ts.
 */
function computeAge(birthDate?: string | null, age?: number | null): number | null {
  if (age != null && !isNaN(Number(age))) return Number(age);
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (isNaN(dob.getTime())) return null;
  const now = new Date();
  let calculatedAge = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    calculatedAge--;
  }
  return calculatedAge >= 0 ? calculatedAge : null;
}

function synthesizeFallbackSummary(patientData: any): string {
  const profile = patientData.profile || {};
  const age = computeAge(profile.birth_date, profile.age);
  const vitals = Array.isArray(patientData.vitals) && patientData.vitals.length > 0 ? patientData.vitals[0] : null;

  const allergiesList = (Array.isArray(profile.allergies) && profile.allergies.length > 0)
    ? profile.allergies.join(', ')
    : (vitals?.allergies_noted?.length ? vitals.allergies_noted.join(', ') : 'None documented');

  const conditionsList = (Array.isArray(profile.medical_conditions) && profile.medical_conditions.length > 0)
    ? profile.medical_conditions.join(', ')
    : 'None documented';

  const allMeds: string[] = [];
  if (Array.isArray(patientData.prescriptions)) {
    for (const rx of patientData.prescriptions) {
      if (rx.medication_name && !allMeds.includes(rx.medication_name)) allMeds.push(rx.medication_name);
      if (Array.isArray(rx.medications)) {
        for (const m of rx.medications) {
          const mName = m.medicine_name || m.name || m.medication_name || m.drug_name;
          if (mName && !allMeds.includes(mName)) allMeds.push(mName);
        }
      }
    }
  }
  const medsSummary = allMeds.length > 0 ? allMeds.slice(0, 5).join(', ') : 'No active medications recorded';

  const complaints: string[] = [];
  const diagnoses: string[] = [];
  if (Array.isArray(patientData.caseSheets)) {
    for (const cs of patientData.caseSheets) {
      if (cs.chief_complaint && !complaints.includes(cs.chief_complaint)) complaints.push(cs.chief_complaint);
      if (cs.primary_diagnosis && !diagnoses.includes(cs.primary_diagnosis)) diagnoses.push(cs.primary_diagnosis);
      if (Array.isArray(cs.differential_diagnoses)) {
        for (const d of cs.differential_diagnoses) {
          if (d && !diagnoses.includes(d)) diagnoses.push(d);
        }
      }
    }
  }
  if (Array.isArray(patientData.consultationNotes)) {
    for (const cn of patientData.consultationNotes) {
      if (cn.chief_complaint && !complaints.includes(cn.chief_complaint)) complaints.push(cn.chief_complaint);
      if (Array.isArray(cn.diagnosis)) {
        for (const d of cn.diagnosis) {
          if (d && !diagnoses.includes(d)) diagnoses.push(d);
        }
      }
    }
  }

  const recAppts = Array.isArray(patientData.recentAppointments) ? patientData.recentAppointments.length : 0;
  const procedures = Array.isArray(patientData.procedures) ? patientData.procedures : [];
  const scansCount = (Array.isArray(patientData.scanResults) ? patientData.scanResults.length : 0) +
                     (Array.isArray(patientData.scanSessions) ? patientData.scanSessions.length : 0);

  return `### Clinical Patient Overview
• **Demographics**: ${profile.full_name || 'Patient'} | Gender: ${profile.gender || 'Not specified'} | Age: ${age != null ? `${age} yrs` : 'N/A'}${profile.birth_date ? ` (DOB: ${profile.birth_date})` : ''}${profile.blood_group ? ` | Blood Group: ${profile.blood_group}` : ''}${profile.phone ? ` | Phone: ${profile.phone}` : ''}
• **Allergies & Conditions**: Allergies: ${allergiesList} | Medical Conditions: ${conditionsList}
• **Chief Complaints & History**: ${complaints.length > 0 ? complaints.join('; ') : 'No documented acute complaints in recent records.'}${diagnoses.length > 0 ? ` Diagnoses: ${diagnoses.join(', ')}.` : ''}
• **Current Medications**: ${medsSummary}
${vitals ? `• **Latest Vitals**: BP: ${vitals.blood_pressure_systolic || '—'}/${vitals.blood_pressure_diastolic || '—'} mmHg, Pulse: ${vitals.pulse_rate || '—'} bpm, Temp: ${vitals.temperature || '—'}°${vitals.temperature_unit || 'F'}, BMI: ${vitals.bmi || '—'}\n` : ''}• **Clinical Activity & Procedures**:
- Total Consultations: ${recAppts} recorded
- Procedures / Treatments: ${procedures.length > 0 ? procedures.map((p: any) => `${p.procedure_name} (${p.status || 'scheduled'})`).slice(0, 5).join(', ') : 'No procedures recorded'}
- Clinical Scans: ${scansCount} completed

*Note: Synthesized from electronic health records.*`;
}

describe('Issue 65 - AI Patient Summary Demographics & History Synthesis', () => {
  it('correctly computes age from birth_date when age is missing', () => {
    // 25 years before 2026 is around 2000
    const birthDate = '2000-12-29';
    const age = computeAge(birthDate);
    expect(age).toBeGreaterThanOrEqual(25);
  });

  it('preserves explicit age when present', () => {
    expect(computeAge('2000-12-29', 25)).toBe(25);
  });

  it('includes patient demographics, complaints, and procedures without reporting records as null', () => {
    const mockPatientData = {
      profile: {
        full_name: 'Sanskar',
        birth_date: '2000-12-29',
        age: 25,
        gender: 'Male',
        phone: '918830779864',
        blood_group: 'B+',
        allergies: ['Dust'],
        medical_conditions: ['Acne Vulgaris'],
      },
      caseSheets: [
        {
          chief_complaint: 'Facial acne breakouts and redness',
          primary_diagnosis: 'Acne Vulgaris (Grade II)',
          differential_diagnoses: ['Rosacea'],
        },
      ],
      consultationNotes: [
        {
          chief_complaint: 'Follow-up for post-inflammatory hyperpigmentation',
          diagnosis: ['PIH'],
        },
      ],
      procedures: [
        {
          procedure_name: 'Salicylic Acid Chemical Peel',
          status: 'in_progress',
        },
        {
          procedure_name: 'Carbon Laser Toning',
          status: 'scheduled',
        },
      ],
      prescriptions: [
        {
          medication_name: 'Tretinoin 0.025% Cream',
          medications: [{ medicine_name: 'Clindamycin Gel' }],
        },
      ],
      vitals: [
        {
          blood_pressure_systolic: 120,
          blood_pressure_diastolic: 80,
          pulse_rate: 74,
          temperature: 98.6,
          temperature_unit: 'F',
          bmi: 22.4,
        },
      ],
      recentAppointments: [{}, {}],
      scanResults: [{}],
      scanSessions: [{}],
    };

    const summary = synthesizeFallbackSummary(mockPatientData);

    // Verify Demographics are present and NOT null
    expect(summary).toContain('Sanskar');
    expect(summary).toContain('Gender: Male');
    expect(summary).toContain('25 yrs');
    expect(summary).toContain('DOB: 2000-12-29');
    expect(summary).toContain('Blood Group: B+');
    expect(summary).toContain('Phone: 918830779864');
    expect(summary).not.toContain("records returned 'null'");

    // Verify Allergies & Conditions
    expect(summary).toContain('Allergies: Dust');
    expect(summary).toContain('Medical Conditions: Acne Vulgaris');

    // Verify Chief Complaints & Diagnoses
    expect(summary).toContain('Facial acne breakouts and redness');
    expect(summary).toContain('Acne Vulgaris (Grade II)');
    expect(summary).toContain('Rosacea');

    // Verify Procedures & Medications
    expect(summary).toContain('Salicylic Acid Chemical Peel');
    expect(summary).toContain('Tretinoin 0.025% Cream');
    expect(summary).toContain('Clindamycin Gel');

    // Verify Vitals
    expect(summary).toContain('BP: 120/80 mmHg');
    expect(summary).toContain('Pulse: 74 bpm');
    expect(summary).toContain('BMI: 22.4');
  });
});
