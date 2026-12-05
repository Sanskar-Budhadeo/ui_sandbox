/** Per-section quick-insert template snippets. Hardcoded for now; can be moved to DB later. */
export const SECTION_TEMPLATES: Record<string, string[]> = {
  chief_complaint: [
    'Acne — face, 6 months',
    'Hair fall — diffuse, 3 months',
    'Pigmentation — cheeks',
    'Itching — generalized',
  ],
  history_of_present_illness: [
    'Gradual onset, progressively worsening over the past few weeks. No prior treatment taken.',
    'Sudden onset following exposure to a known trigger. Associated with itching and erythema.',
    'Recurrent episodes, each lasting 1-2 weeks. Improves partially with OTC creams.',
  ],
  past_medical_history: [
    'No significant past medical history.',
    'Diabetes mellitus type 2 — controlled on oral hypoglycaemics.',
    'Hypertension — on regular antihypertensives.',
    'Hypothyroidism — on thyroxine replacement.',
  ],
  family_history: [
    'No relevant family history.',
    'Family h/o atopy (asthma / allergic rhinitis / eczema).',
    'Family h/o androgenetic alopecia.',
  ],
  social_history: [
    'Non-smoker, non-alcoholic, vegetarian diet.',
    'Smoker — 10 cigarettes/day for 5 years.',
    'Occupational sun exposure, outdoor work.',
  ],
  general_examination: [
    'GC: stable. Afebrile. Vitals within normal limits.',
    'Mild pallor present. No icterus, cyanosis, clubbing or lymphadenopathy.',
  ],
  skin_examination: [
    'Fitzpatrick III. No active lesions noted.',
    'Acneiform papules and pustules over malar region and forehead.',
    'Diffuse hair thinning over crown with positive pull test.',
    'Hyperpigmented macules over malar area, symmetrical.',
  ],
  primary_diagnosis: [
    'Acne vulgaris',
    'Androgenetic alopecia',
    'Melasma',
    'Atopic dermatitis',
    'Tinea corporis',
  ],
  differential_diagnoses: [
    'Rosacea',
    'Perioral dermatitis',
    'Telogen effluvium',
    'Post-inflammatory hyperpigmentation',
  ],
  treatment_plan: [
    'Topical retinoid HS + sunscreen SPF 50 BD x 8 weeks. Review after 4 weeks.',
    'PRP — 3 sessions, monthly intervals. Minoxidil 5% BD.',
    'Triple combination cream HS + sunscreen SPF 50 BD. Review in 6 weeks.',
    'Oral antihistamine BD x 2 weeks + emollients BD.',
  ],
  patient_education: [
    'Avoid sun exposure between 10am-4pm. Apply sunscreen every 3 hours when outdoors.',
    'Maintain gentle skincare routine. Avoid harsh scrubs and over-washing.',
    'Follow prescribed regimen strictly. Results may take 8-12 weeks to be visible.',
  ],
  follow_up_instructions: [
    'Review after 4 weeks with progress photos.',
    'Return immediately if condition worsens or new symptoms develop.',
    'Continue current regimen and review in 8 weeks.',
  ],
};
