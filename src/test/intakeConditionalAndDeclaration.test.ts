import { describe, it, expect } from 'vitest';
import {
  matchesCondition,
  isFollowupActive,
  visibleSections,
  missingRequired,
  type IntakeSection,
  type IntakeField,
  type IntakeAnswers,
} from '@/components/intake/TemplateIntakeForm';
import { mergeIntakeSections } from '@/clinic-admin/components/procedure-bulk/ProcedureContentBulkDialog';

describe('Intake conditional follow-up questions', () => {
  const cosmeticField: IntakeField = {
    id: 'f1',
    label: 'Have you undergone any cosmetic, laser, or dermatological procedures in the last 3 months?',
    type: 'radio',
    required: true,
    options: ['Yes', 'No'],
    followup_if: {
      equals: 'Yes',
      label: 'If yes, please specify procedure, clinic/doctor, and approximate date',
      placeholder: 'Specify details...',
    },
  };

  const sections: IntakeSection[] = [
    {
      id: 's1',
      title: 'Previous Treatments',
      fields: [cosmeticField],
    },
    {
      id: 's2',
      title: 'Procedure Followup Section',
      show_when: {
        field: 'Have you undergone any cosmetic, laser, or dermatological procedures in the last 3 months?',
        equals: 'Yes',
      },
      fields: [
        {
          id: 'f2',
          label: 'Procedure reaction or side effects',
          type: 'textarea',
          required: false,
        },
      ],
    },
  ];

  it('detects when conditional follow-up is active', () => {
    expect(isFollowupActive(cosmeticField, 'Yes')).toBe(true);
    expect(isFollowupActive(cosmeticField, 'yes')).toBe(true);
    expect(isFollowupActive(cosmeticField, 'No')).toBe(false);
    expect(isFollowupActive(cosmeticField, undefined)).toBe(false);
  });

  it('evaluates visible sections with case-insensitivity and whitespace trimming', () => {
    expect(visibleSections(sections, { [cosmeticField.label]: 'No' })).toHaveLength(1);
    expect(visibleSections(sections, { [cosmeticField.label]: 'Yes' })).toHaveLength(2);
    expect(visibleSections(sections, { [cosmeticField.label]: ' yes ' })).toHaveLength(2);
  });

  it('requires follow-up details when trigger value is selected', () => {
    const answersNo: IntakeAnswers = { [cosmeticField.label]: 'No' };
    expect(missingRequired(sections, answersNo)).toEqual([]);

    const answersYesWithoutDetails: IntakeAnswers = { [cosmeticField.label]: 'Yes' };
    expect(missingRequired(sections, answersYesWithoutDetails)).toContain(
      `${cosmeticField.label} (Details)`
    );

    const answersYesWithDetails: IntakeAnswers = {
      [cosmeticField.label]: 'Yes',
      [`${cosmeticField.label} - Details`]: 'Chemical peel 2 months ago',
    };
    expect(missingRequired(sections, answersYesWithDetails)).toEqual([]);
  });
});

describe('Intake Declaration and Signature Section', () => {
  const declSection: IntakeSection = {
    id: 's_decl',
    title: 'Patient Declaration',
    is_declaration: true,
    declaration_text: 'I hereby declare that all information provided is accurate.',
    signature_required: true,
    fields: [],
  };

  it('requires declaration agreement before allowing submission', () => {
    const sectionsWithDecl: IntakeSection[] = [declSection];

    expect(missingRequired(sectionsWithDecl, {})).toContain('Patient Declaration acceptance');

    expect(missingRequired(sectionsWithDecl, { 'Patient Declaration': 'Agreed' })).toEqual([]);
  });
});

describe('Bulk Upload Merge (mergeIntakeSections)', () => {
  it('updates modified questions in-place without creating repetitions', () => {
    const existing = [
      {
        id: 's1',
        title: 'Medical History',
        fields: [
          { id: 'f1', label: 'Allergies', type: 'text', required: true },
          { id: 'f2', label: 'Current medications', type: 'text', required: false },
        ],
      },
    ];

    const uploaded = [
      {
        id: 'new_s1',
        title: 'Medical History',
        fields: [
          // Same question with updated type and options
          { id: 'upload_f1', label: 'Allergies', type: 'checkbox', required: true, options: ['Dust', 'Pollen', 'Drugs'] },
          // Brand new question
          { id: 'upload_f3', label: 'Recent cosmetic procedures', type: 'radio', required: true, options: ['Yes', 'No'] },
        ],
      },
    ];

    const merged = mergeIntakeSections(existing, uploaded);

    expect(merged).toHaveLength(1);
    const fields = merged[0].fields;
    // Exactly 3 unique fields (Allergies updated in-place, Current medications preserved, Recent cosmetic procedures added)
    expect(fields).toHaveLength(3);
    expect(fields[0].label).toBe('Allergies');
    expect(fields[0].id).toBe('f1'); // preserves original field id
    expect(fields[0].type).toBe('checkbox');
    expect(fields[0].options).toEqual(['Dust', 'Pollen', 'Drugs']);
    expect(fields[1].label).toBe('Current medications');
    expect(fields[2].label).toBe('Recent cosmetic procedures');
  });

  it('merges new sections and declaration section without duplication', () => {
    const existing = [
      {
        id: 's1',
        title: 'General',
        fields: [{ id: 'f1', label: 'Chief Complaint', type: 'text', required: true }],
      },
    ];

    const uploaded = [
      {
        id: 's2',
        title: 'Lifestyle',
        fields: [{ id: 'f2', label: 'Smoking', type: 'radio', required: false, options: ['Yes', 'No'] }],
      },
      {
        id: 's_decl',
        title: 'Declaration',
        is_declaration: true,
        declaration_text: 'I declare that the information is true.',
        signature_required: true,
        fields: [],
      },
    ];

    const merged = mergeIntakeSections(existing, uploaded);
    expect(merged).toHaveLength(3);
    expect(merged[0].title).toBe('General');
    expect(merged[1].title).toBe('Lifestyle');
    expect(merged[2].title).toBe('Declaration');
    expect(merged[2].is_declaration).toBe(true);
  });
});
