export interface IntakePresetField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'textarea' | 'checkbox' | 'radio' | 'scale';
  required: boolean;
  options?: string[];
  placeholder?: string;
  min?: number;
  max?: number;
  soap_mapping?: string; // maps to CaseSheetData field
  show_when?: { field: string; equals: string };
  followup_if?: { equals: string; label?: string; placeholder?: string };
}

export interface IntakePresetSection {
  id: string;
  title: string;
  fields: IntakePresetField[];
  show_when?: { field: string; equals: string };
  is_declaration?: boolean;
  declaration_text?: string;
  signature_required?: boolean;
}

export interface DermatologyIntakePreset {
  form_name: string;
  description: string;
  form_type: 'pre_visit';
  category: string;
  icon: string; // lucide icon name
  sections: IntakePresetSection[];
}

const uid = () => crypto.randomUUID();

export const DERMATOLOGY_INTAKE_PRESETS: DermatologyIntakePreset[] = [
  // ─── 1. ACNE ──────────────────────────────────────────────
  {
    form_name: 'Acne Consultation Intake',
    description: 'Comprehensive pre-visit form for acne patients covering onset, triggers, previous treatments, and lifestyle.',
    form_type: 'pre_visit',
    category: 'Acne',
    icon: 'Droplets',
    sections: [
      {
        id: uid(),
        title: 'Chief Complaint',
        fields: [
          { id: uid(), label: 'Main skin concern', type: 'select', required: true, options: ['Active acne breakouts', 'Acne scarring', 'Both active acne and scarring', 'Post-inflammatory hyperpigmentation'], soap_mapping: 'chief_complaint' },
          { id: uid(), label: 'How long have you had this concern?', type: 'select', required: true, options: ['Less than 3 months', '3-6 months', '6-12 months', '1-3 years', 'More than 3 years'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Acne Details',
        fields: [
          { id: uid(), label: 'Areas affected', type: 'checkbox', required: true, options: ['Face – forehead', 'Face – cheeks', 'Face – chin/jawline', 'Neck', 'Chest', 'Back', 'Shoulders'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Type of lesions you notice', type: 'checkbox', required: false, options: ['Blackheads/whiteheads', 'Small red bumps', 'Pus-filled pimples', 'Large painful cysts', 'Dark marks after pimples'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Severity self-rating', type: 'scale', required: false, min: 1, max: 10, soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Previous Treatments',
        fields: [
          { id: uid(), label: 'Topical treatments tried', type: 'checkbox', required: false, options: ['Benzoyl peroxide', 'Salicylic acid', 'Retinoids (tretinoin/adapalene)', 'Topical antibiotics', 'Niacinamide', 'None'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Oral treatments tried', type: 'checkbox', required: false, options: ['Oral antibiotics (doxycycline/minocycline)', 'Isotretinoin (Accutane)', 'Hormonal therapy (OCP/spironolactone)', 'None'], soap_mapping: 'past_medical_history' },
          {
            id: uid(),
            label: 'Have you undergone any cosmetic, laser, or dermatological procedures in the last 3 months?',
            type: 'radio',
            required: true,
            options: ['Yes', 'No'],
            followup_if: {
              equals: 'Yes',
              label: 'If yes, please specify procedure, clinic/doctor, and approximate date',
              placeholder: 'e.g., Chemical peel 2 months ago, Laser toning in September...',
            },
            soap_mapping: 'past_medical_history',
          },
        ],
      },
      {
        id: uid(),
        title: 'Isotretinoin History',
        show_when: { field: 'Oral treatments tried', equals: 'Isotretinoin (Accutane)' },
        fields: [
          { id: uid(), label: 'Duration of isotretinoin course', type: 'select', required: false, options: ['Less than 3 months', '3-6 months', '6-9 months', '9-12 months', 'Multiple courses'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Side effects experienced', type: 'textarea', required: false, placeholder: 'Describe any side effects...', soap_mapping: 'past_medical_history' },
        ],
      },
      {
        id: uid(),
        title: 'Triggers & Lifestyle',
        fields: [
          { id: uid(), label: 'Known triggers', type: 'checkbox', required: false, options: ['Stress', 'Menstrual cycle', 'Diet (dairy/sugar)', 'Sweating/exercise', 'Cosmetics/skincare products', 'Mask-wearing', 'None identified'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Current skincare routine', type: 'textarea', required: false, placeholder: 'Describe your daily skincare routine (cleanser, moisturizer, sunscreen, etc.)', soap_mapping: 'social_history' },
          { id: uid(), label: 'Diet habits', type: 'select', required: false, options: ['Balanced diet', 'High dairy intake', 'High sugar/processed food', 'Vegetarian/vegan', 'Other'], soap_mapping: 'social_history' },
        ],
      },
      {
        id: uid(),
        title: 'Patient Declaration',
        is_declaration: true,
        declaration_text: 'I hereby declare that all information provided above is complete, accurate, and true to the best of my knowledge. I understand that withholding medical history or previous treatments may affect my diagnosis, treatment plan, and safety.',
        signature_required: true,
        fields: [],
      },
    ],
  },

  // ─── 2. HAIR LOSS ─────────────────────────────────────────
  {
    form_name: 'Hair Loss Consultation Intake',
    description: 'Detailed questionnaire for hair loss patients including pattern, family history, and medical history.',
    form_type: 'pre_visit',
    category: 'Hair Loss',
    icon: 'Scissors',
    sections: [
      {
        id: uid(),
        title: 'Chief Complaint',
        fields: [
          { id: uid(), label: 'Type of hair loss', type: 'select', required: true, options: ['Gradual thinning on top', 'Receding hairline', 'Patchy/circular bald spots', 'Diffuse thinning all over', 'Sudden shedding', 'Eyebrow/eyelash loss'], soap_mapping: 'chief_complaint' },
          { id: uid(), label: 'When did you first notice hair loss?', type: 'select', required: true, options: ['Less than 3 months ago', '3-6 months ago', '6-12 months ago', '1-3 years ago', 'More than 3 years ago'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Hair Loss Pattern',
        fields: [
          { id: uid(), label: 'Areas affected', type: 'checkbox', required: true, options: ['Frontal/temples', 'Crown/vertex', 'Sides', 'Diffuse (all over)', 'Patchy spots', 'Part line widening'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Rate of progression', type: 'select', required: false, options: ['Stable', 'Slowly worsening', 'Rapidly worsening', 'Improving'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Associated symptoms', type: 'checkbox', required: false, options: ['Scalp itching', 'Scalp pain/tenderness', 'Dandruff/flaking', 'Scalp redness', 'None'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Medical History',
        fields: [
          { id: uid(), label: 'Relevant medical conditions', type: 'checkbox', required: false, options: ['Thyroid disorder', 'Iron deficiency/anemia', 'PCOS', 'Autoimmune condition', 'Recent surgery/illness', 'Recent childbirth', 'None'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Current medications', type: 'textarea', required: false, placeholder: 'List all current medications and supplements', soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Previous hair loss treatments', type: 'checkbox', required: false, options: ['Minoxidil', 'Finasteride', 'PRP therapy', 'Hair transplant', 'Supplements (biotin/iron)', 'None'], soap_mapping: 'past_medical_history' },
        ],
      },
      {
        id: uid(),
        title: 'Family & Lifestyle',
        fields: [
          { id: uid(), label: 'Family history of hair loss', type: 'select', required: false, options: ['Father', 'Mother', 'Both parents', 'Siblings', 'No family history'], soap_mapping: 'family_history' },
          { id: uid(), label: 'Stress level (1-10)', type: 'scale', required: false, min: 1, max: 10, soap_mapping: 'social_history' },
          { id: uid(), label: 'Hair care practices', type: 'checkbox', required: false, options: ['Frequent heat styling', 'Chemical treatments (color/perm)', 'Tight hairstyles (ponytail/braids)', 'Harsh shampoos', 'Minimal styling'], soap_mapping: 'social_history' },
        ],
      },
    ],
  },

  // ─── 3. PIGMENTATION / MELASMA ───────────────────────────
  {
    form_name: 'Pigmentation / Melasma Intake',
    description: 'Pre-visit form for pigmentation and melasma patients covering sun exposure, hormonal factors, and treatment history.',
    form_type: 'pre_visit',
    category: 'Pigmentation',
    icon: 'Sun',
    sections: [
      {
        id: uid(),
        title: 'Chief Complaint',
        fields: [
          { id: uid(), label: 'Type of pigmentation concern', type: 'select', required: true, options: ['Dark patches (melasma)', 'Post-inflammatory dark marks', 'Sun spots/age spots', 'Under-eye darkening', 'Uneven skin tone', 'Freckles'], soap_mapping: 'chief_complaint' },
          { id: uid(), label: 'How long have you had this?', type: 'select', required: true, options: ['Less than 3 months', '3-6 months', '6-12 months', '1-3 years', 'More than 3 years'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Pigmentation Details',
        fields: [
          { id: uid(), label: 'Location of pigmentation', type: 'checkbox', required: true, options: ['Forehead', 'Cheeks', 'Upper lip', 'Nose bridge', 'Jawline', 'Neck', 'Arms/hands', 'Full face'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Does it worsen in sun?', type: 'radio', required: false, options: ['Yes, significantly', 'Slightly', 'No change', 'Not sure'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Fitzpatrick skin type (self-assessment)', type: 'select', required: false, options: ['Type I – Always burns, never tans', 'Type II – Burns easily, tans minimally', 'Type III – Burns moderately, tans gradually', 'Type IV – Burns minimally, tans well', 'Type V – Rarely burns, tans darkly', 'Type VI – Never burns, deeply pigmented'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Hormonal Factors',
        fields: [
          { id: uid(), label: 'Hormonal status', type: 'checkbox', required: false, options: ['Currently on oral contraceptives', 'Currently pregnant', 'Recent pregnancy (< 1 year)', 'Hormone replacement therapy', 'Thyroid medication', 'None of the above'], soap_mapping: 'past_medical_history' },
        ],
      },
      {
        id: uid(),
        title: 'Sun Protection & Treatment History',
        fields: [
          { id: uid(), label: 'Sunscreen use', type: 'select', required: false, options: ['Daily (SPF 30+)', 'Most days', 'Occasionally', 'Rarely/never'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Daily sun exposure', type: 'select', required: false, options: ['Less than 30 min', '30 min – 1 hour', '1-3 hours', 'More than 3 hours'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Previous treatments for pigmentation', type: 'checkbox', required: false, options: ['Hydroquinone', 'Vitamin C serum', 'Chemical peels', 'Laser treatment', 'Microneedling', 'Topical retinoids', 'None'], soap_mapping: 'past_medical_history' },
        ],
      },
    ],
  },

  // ─── 4. CONTACT DERMATITIS ────────────────────────────────
  {
    form_name: 'Contact Dermatitis Intake',
    description: 'Questionnaire for suspected contact dermatitis covering triggers, occupation, and symptom timeline.',
    form_type: 'pre_visit',
    category: 'Contact Dermatitis',
    icon: 'ShieldAlert',
    sections: [
      {
        id: uid(),
        title: 'Chief Complaint',
        fields: [
          { id: uid(), label: 'Primary symptom', type: 'select', required: true, options: ['Itchy rash', 'Red/inflamed skin', 'Blistering', 'Dry/cracked skin', 'Swelling', 'Burning sensation'], soap_mapping: 'chief_complaint' },
          { id: uid(), label: 'When did symptoms start?', type: 'select', required: true, options: ['Within 24 hours', '2-7 days ago', '1-4 weeks ago', 'More than 1 month ago', 'Recurring episodes'], soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Affected Areas & Triggers',
        fields: [
          { id: uid(), label: 'Affected body areas', type: 'checkbox', required: true, options: ['Hands', 'Face', 'Eyelids', 'Neck', 'Arms', 'Legs', 'Feet', 'Trunk', 'Widespread'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Suspected trigger', type: 'checkbox', required: false, options: ['Cosmetics/skincare', 'Jewelry/metals (nickel)', 'Cleaning products', 'Latex/rubber', 'Plants (poison ivy)', 'Fragrances', 'Hair dye', 'Workplace chemicals', 'Unknown'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'New products introduced recently', type: 'textarea', required: false, placeholder: 'List any new products (soap, detergent, cosmetics, etc.) used before symptoms started', soap_mapping: 'history_of_present_illness' },
        ],
      },
      {
        id: uid(),
        title: 'Occupation & Exposure',
        fields: [
          { id: uid(), label: 'Occupation', type: 'text', required: false, placeholder: 'Your current occupation', soap_mapping: 'social_history' },
          { id: uid(), label: 'Occupational exposures', type: 'checkbox', required: false, options: ['Chemicals/solvents', 'Wet work (frequent hand washing)', 'Metals', 'Rubber/latex gloves', 'Cement/construction materials', 'Healthcare products', 'None relevant'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Do symptoms improve on weekends/holidays?', type: 'radio', required: false, options: ['Yes', 'No', 'Not sure'], soap_mapping: 'social_history' },
        ],
      },
      {
        id: uid(),
        title: 'Medical History',
        fields: [
          { id: uid(), label: 'History of allergies', type: 'checkbox', required: false, options: ['Eczema/atopic dermatitis', 'Asthma', 'Hay fever', 'Food allergies', 'Drug allergies', 'None'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Previous patch testing done?', type: 'radio', required: false, options: ['Yes – positive results', 'Yes – negative results', 'No, never done'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Itching severity (1-10)', type: 'scale', required: false, min: 1, max: 10, soap_mapping: 'history_of_present_illness' },
        ],
      },
    ],
  },

  // ─── 5. ANTI-AGING ───────────────────────────────────────
  {
    form_name: 'Anti-Aging Consultation Intake',
    description: 'Pre-visit questionnaire for aesthetic and anti-aging consultations covering concerns, treatment history, and expectations.',
    form_type: 'pre_visit',
    category: 'Anti-Aging',
    icon: 'Sparkles',
    sections: [
      {
        id: uid(),
        title: 'Chief Complaint',
        fields: [
          { id: uid(), label: 'Primary concerns', type: 'checkbox', required: true, options: ['Fine lines/wrinkles', 'Deep wrinkles/folds', 'Loss of facial volume', 'Skin sagging/laxity', 'Under-eye hollows/bags', 'Neck aging', 'Dull/uneven skin texture'], soap_mapping: 'chief_complaint' },
          { id: uid(), label: 'Most bothersome area', type: 'select', required: false, options: ['Forehead', 'Around eyes (crow\'s feet)', 'Between eyebrows (frown lines)', 'Cheeks', 'Nasolabial folds', 'Jawline/jowls', 'Neck', 'Lips'], soap_mapping: 'chief_complaint' },
        ],
      },
      {
        id: uid(),
        title: 'Treatment History',
        fields: [
          { id: uid(), label: 'Previous aesthetic treatments', type: 'checkbox', required: false, options: ['Botox/neurotoxin', 'Dermal fillers', 'Chemical peels', 'Laser resurfacing', 'Microneedling', 'Radiofrequency (RF)', 'Thread lift', 'Surgical facelift', 'None'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'If treated before, when was your last procedure?', type: 'select', required: false, options: ['Less than 3 months ago', '3-6 months ago', '6-12 months ago', 'More than 1 year ago', 'Never treated'], soap_mapping: 'past_medical_history' },
          { id: uid(), label: 'Any complications from previous treatments?', type: 'textarea', required: false, placeholder: 'Describe any issues experienced...', soap_mapping: 'past_medical_history' },
        ],
      },
      {
        id: uid(),
        title: 'Skin History & Sun Damage',
        fields: [
          { id: uid(), label: 'Sun damage history', type: 'select', required: false, options: ['Significant (frequent sunburns, tanning)', 'Moderate (some sun exposure)', 'Minimal (always protected)', 'History of tanning beds'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Current skincare routine', type: 'textarea', required: false, placeholder: 'Describe your daily skincare (cleanser, serums, retinol, SPF, etc.)', soap_mapping: 'social_history' },
          { id: uid(), label: 'Do you use retinoids?', type: 'radio', required: false, options: ['Yes – prescription strength', 'Yes – over-the-counter', 'No', 'Previously used'], soap_mapping: 'social_history' },
        ],
      },
      {
        id: uid(),
        title: 'Lifestyle & Expectations',
        fields: [
          { id: uid(), label: 'Smoking status', type: 'select', required: false, options: ['Never smoked', 'Former smoker', 'Current smoker', 'Occasional'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Average sleep (hours/night)', type: 'select', required: false, options: ['Less than 5', '5-6', '7-8', 'More than 8'], soap_mapping: 'social_history' },
          { id: uid(), label: 'Treatment expectations', type: 'select', required: false, options: ['Natural, subtle improvement', 'Moderate visible change', 'Significant rejuvenation', 'Preventive/maintenance only'], soap_mapping: 'history_of_present_illness' },
          { id: uid(), label: 'Budget preference', type: 'select', required: false, options: ['Cost-effective options', 'Moderate investment', 'Premium treatments', 'Open to recommendations'], soap_mapping: 'social_history' },
        ],
      },
    ],
  },
];
