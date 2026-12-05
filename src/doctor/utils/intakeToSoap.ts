import type { CaseSheetData } from '@/doctor/components/DermaSheet/index';

interface IntakeResponse {
  [fieldLabel: string]: string | string[] | number;
}

interface IntakeSection {
  title: string;
  fields: Array<{
    label: string;
    soap_mapping?: string;
    type?: string;
  }>;
}

/**
 * Transforms intake form responses into Partial<CaseSheetData> using the
 * soap_mapping defined in each field. Concatenates multiple fields that map
 * to the same SOAP section with line breaks.
 */
export function mapIntakeToSoap(
  responses: IntakeResponse,
  sections: IntakeSection[]
): Partial<CaseSheetData> {
  const soapBuckets: Record<string, string[]> = {};

  for (const section of sections) {
    for (const field of section.fields) {
      const mapping = field.soap_mapping;
      if (!mapping) continue;

      const value = responses[field.label];
      if (value === undefined || value === null || value === '') continue;

      let formatted: string;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        formatted = `${field.label}: ${value.join(', ')}`;
      } else if (typeof value === 'number') {
        formatted = `${field.label}: ${value}/10`;
      } else {
        formatted = `${field.label}: ${value}`;
      }

      if (!soapBuckets[mapping]) soapBuckets[mapping] = [];
      soapBuckets[mapping].push(formatted);
    }
  }

  const result: Partial<CaseSheetData> = {};
  const validKeys: Array<keyof CaseSheetData> = [
    'chief_complaint',
    'history_of_present_illness',
    'past_medical_history',
    'family_history',
    'social_history',
  ];

  for (const key of validKeys) {
    const lines = soapBuckets[key as string];
    if (lines && lines.length > 0) {
      (result as any)[key] = lines.join('\n');
    }
  }

  return result;
}
