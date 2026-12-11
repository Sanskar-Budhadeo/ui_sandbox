export interface DummyReportListItem {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_email: string;
  report_type: 'facial' | 'hair' | 'skin';
  created_at: string;
  session_id?: string;
  session_type?: string;
  analysis_summary: string;
  confidence_score?: number;
  overall_health_score?: number;
  treatment_plan_id?: string;
  is_dummy?: boolean;
}

const daysAgoIso = (daysAgo: number, hoursOffset = 10): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hoursOffset, 30, 0, 0);
  return d.toISOString();
};

const DUMMY_PATIENTS = [
  { name: 'Aarav Sharma', email: 'aarav.sharma@example.com' },
  { name: 'Priya Patel', email: 'priya.patel@example.com' },
  { name: 'Rohan Mehta', email: 'rohan.mehta@example.com' },
  { name: 'Ananya Iyer', email: 'ananya.iyer@example.com' },
  { name: 'Vikram Nair', email: 'vikram.nair@example.com' },
  { name: 'Sneha Kulkarni', email: 'sneha.kulkarni@example.com' },
  { name: 'Kabir Verma', email: 'kabir.verma@example.com' },
  { name: 'Meera Krishnan', email: 'meera.krishnan@example.com' },
  { name: 'Arjun Deshmukh', email: 'arjun.deshmukh@example.com' },
  { name: 'Divya Menon', email: 'divya.menon@example.com' },
  { name: 'Siddharth Joshi', email: 'siddharth.joshi@example.com' },
  { name: 'Neha Kapoor', email: 'neha.kapoor@example.com' },
  { name: 'Aditya Rao', email: 'aditya.rao@example.com' },
  { name: 'Kavya Reddy', email: 'kavya.reddy@example.com' },
  { name: 'Rahul Malhotra', email: 'rahul.malhotra@example.com' },
  { name: 'Pooja Bhat', email: 'pooja.bhat@example.com' },
  { name: 'Nikhil Gupta', email: 'nikhil.gupta@example.com' },
  { name: 'Ishita Banerjee', email: 'ishita.banerjee@example.com' },
];

const FACIAL_DIAGNOSES = [
  'Comprehensive Facial Analysis — Mild Inflammatory Acne',
  'Comprehensive Facial Analysis — Melasma & Hyperpigmentation',
  'Comprehensive Facial Analysis — Combination Seborrheic Skin',
  'Comprehensive Facial Analysis — Early Photoaging & Fine Lines',
  'Comprehensive Facial Analysis — Post-Acne Erythema',
  'Comprehensive Facial Analysis — Barrier Dehydration & Sensitivity',
];

const HAIR_DIAGNOSES = [
  'Comprehensive Hair Analysis — Early Androgenetic Alopecia',
  'Comprehensive Hair Analysis — Telogen Effluvium',
  'Comprehensive Hair Analysis — Mild Seborrheic Scalp',
  'Comprehensive Hair Analysis — Crown Thinning (Grade II)',
  'Comprehensive Hair Analysis — Diffuse Follicular Miniaturization',
  'Comprehensive Hair Analysis — Healthy Follicular Density',
];

const SKIN_REGIONS_AND_DIAGNOSES = [
  { region: 'Left Cheek', diagnosis: 'Melasma (Epidermal)', confidence: 91 },
  { region: 'Forehead', diagnosis: 'Acne Vulgaris (Papulopustular)', confidence: 94 },
  { region: 'Upper Back', diagnosis: 'Tinea Versicolor', confidence: 88 },
  { region: 'Right Forearm', diagnosis: 'Atopic Dermatitis Flare', confidence: 89 },
  { region: 'Malar Region', diagnosis: 'Post-Inflammatory Hyperpigmentation', confidence: 92 },
  { region: 'Neck', diagnosis: 'Seborrheic Keratosis (Benign)', confidence: 86 },
];

const makeId = (prefix: string, idx: number) =>
  `${prefix}-0000-4000-a000-${String(idx + 1).padStart(12, '0')}`;

export const DUMMY_DOCTOR_REPORTS: DummyReportListItem[] = DUMMY_PATIENTS.map((patient, idx) => {
  const reportType: 'facial' | 'hair' | 'skin' =
    idx % 3 === 0 ? 'facial' : idx % 3 === 1 ? 'hair' : 'skin';
  const typeIndex = Math.floor(idx / 3);
  const id = makeId('d0000001', idx);
  const patientId = makeId('d0000002', idx);
  const sessionId = makeId('d0000003', idx);
  const createdAt = daysAgoIso(idx % 14, 9 + (idx % 8));

  if (reportType === 'facial') {
    return {
      id,
      patient_id: patientId,
      patient_name: patient.name,
      patient_email: patient.email,
      report_type: 'facial',
      created_at: createdAt,
      session_id: sessionId,
      session_type: 'comprehensive_facial',
      analysis_summary: FACIAL_DIAGNOSES[typeIndex % FACIAL_DIAGNOSES.length],
      overall_health_score: 74 + ((idx * 3) % 18),
      is_dummy: true,
    };
  }

  if (reportType === 'hair') {
    return {
      id,
      patient_id: patientId,
      patient_name: patient.name,
      patient_email: patient.email,
      report_type: 'hair',
      created_at: createdAt,
      session_id: sessionId,
      session_type: 'comprehensive_hair',
      analysis_summary: HAIR_DIAGNOSES[typeIndex % HAIR_DIAGNOSES.length],
      overall_health_score: 68 + ((idx * 5) % 24),
      is_dummy: true,
    };
  }

  const skin = SKIN_REGIONS_AND_DIAGNOSES[typeIndex % SKIN_REGIONS_AND_DIAGNOSES.length];
  return {
    id,
    patient_id: patientId,
    patient_name: patient.name,
    patient_email: patient.email,
    report_type: 'skin',
    created_at: createdAt,
    session_id: sessionId,
    session_type: 'targeted_skin',
    analysis_summary: `${skin.region} Analysis - ${skin.diagnosis}`,
    confidence_score: skin.confidence,
    is_dummy: true,
  };
});

export function isDummyDoctorReportId(id?: string | null): boolean {
  return Boolean(id && id.startsWith('d0000001-0000-4000-a000-'));
}

function buildDummyHairRegion(score: number, label: string) {
  return {
    region_health_score: score,
    hair_density: {
      follicles_per_cm2: 120 + (score % 40),
      density_status: score >= 78 ? 'Normal' : 'Mild Thinning',
      density_score: score,
    },
    hair_thickness: {
      average_thickness_microns: 62 + (score % 15),
      thickness_uniformity: 'Moderate',
    },
    scalp_health: {
      hydration_score: 72,
      scalp_condition: 'Balanced with mild dryness',
      dandruff_flakes_present: score < 74,
      redness_or_scaling: false,
    },
    follicular_health: {
      visible_follicles_per_cm2: 120 + (score % 40),
      miniaturized_hairs_count: score < 75 ? 14 : 6,
      blocked_follicles: 3,
      empty_follicle_count: 2,
      follicle_inflammation_detected: false,
      dormant_follicles_visible: score < 75,
    },
    hair_shedding: {
      visible_shedding_hairs: score < 75 ? 9 : 4,
      early_signs_of_alopecia: score < 75 ? 'Mild miniaturization' : 'Minimal',
    },
    growth_cycle: {
      anagen_to_telogen_ratio: 5.2,
      growth_phase_distribution: '84% Anagen / 16% Telogen',
    },
    oil_sebum: {
      sebum_level_score: 54,
      shine_detected: false,
    },
    scalp_sensitivity: {
      scalp_sensitivity_score: 18,
      painful_zones_on_touch: [],
    },
    vascularity: {
      capillary_visibility: 'Normal',
      vascular_issues_suspected: false,
    },
    hair_breakage: {
      hair_breakage_signs: false,
      split_ends_ratio: 4,
    },
    infection_signs: {
      fungal_pattern_detected: false,
      scalp_infection_signs: false,
      seborrheic_dermatitis_risk: 'low',
    },
    zone_map: {
      thinning_zones: score < 75 ? [label] : [],
      blocked_follicles_zones: [],
      dandruff_zones: [],
      painful_zones_on_touch: [],
    },
    summary: `${label} region shows ${score >= 78 ? 'healthy follicular density' : 'early miniaturization with preserved scalp barrier'}.`,
    recommended_actions: [
      'Continue gentle sulfate-free scalp cleansing',
      'Re-evaluate trichoscopy density in 12 weeks',
    ],
  };
}

export function getDummyDoctorReportDetail(type: string, id: string) {
  const item = DUMMY_DOCTOR_REPORTS.find((r) => r.id === id && r.report_type === type);
  if (!item) return null;

  if (type === 'facial') {
    const score = item.overall_health_score ?? 82;
    const diagnosisTitle = item.analysis_summary.replace('Comprehensive Facial Analysis — ', '');
    const chronologicalAge = 26 + (Number(id.slice(-2)) % 14);
    const biologicalSkinAge = Math.max(20, chronologicalAge - (score >= 82 ? 2 : -1));
    const dateStr = item.created_at.slice(0, 10);

    return {
      record: {
        id: item.id,
        patient_id: item.patient_id,
        session_id: item.session_id,
        created_at: item.created_at,
        updated_at: item.created_at,
        analysis_version: 'v3_clinical',
        primary_image_url: '/dummy-reports/facial-scan.svg',
        forehead_image_url: '/dummy-reports/facial-scan.svg',
        right_cheek_image_url: '/dummy-reports/facial-scan.svg',
        left_cheek_image_url: '/dummy-reports/facial-scan.svg',
        chin_image_url: '/dummy-reports/facial-scan.svg',
        nose_image_url: '/dummy-reports/facial-scan.svg',
        overall_analysis: {
          overall_skin_health_score: score,
          summary: item.analysis_summary,
        },
        unified_analysis_data: {
          report_metadata: {
            patient_id: item.patient_id,
            analysis_date: dateStr,
            image_quality: 8.8,
            confidence_percentage: 91,
            chronological_age: chronologicalAge,
            biological_skin_age: biologicalSkinAge,
          },
          executive_summary: {
            overall_score: score,
            assessment_level: score >= 82 ? 'Good' : 'Moderate',
            primary_concerns: [
              diagnosisTitle,
              'Mild T-zone sebum congestion',
              'Early UV-induced malar pigmentation',
            ],
            treatment_priority: score >= 82 ? 'Low' : 'Moderate',
            prognosis: 'Favorable with consistent topical care and daily photoprotection.',
            gags_score: score >= 82 ? 8 : 14,
            iga_score: score >= 82 ? 1 : 2,
            clinical_severity: score >= 82 ? 'Mild' : 'Moderate',
          },
          biological_age_assessment: {
            chronological_age: chronologicalAge,
            biological_skin_age: biologicalSkinAge,
            age_difference: biologicalSkinAge - chronologicalAge,
            aging_drivers: ['Cumulative UV exposure', 'Mild barrier dehydration'],
            photoaging_score: 28,
            elasticity_decline_score: 24,
            volume_loss_score: 18,
            clinical_implications: 'Skin elasticity and dermal volume remain well preserved for chronological age.',
          },
          differential_diagnosis: {
            primary: {
              condition: diagnosisTitle,
              confidence: 89,
              criteria_met: [
                'Characteristic regional distribution',
                'Consistent surface texture and pigment findings',
              ],
              criteria_not_met: ['No nodulocystic or scarring lesions'],
              recommended_tests: ['Wood’s lamp examination if pigment deepens'],
            },
            secondary: {
              condition: 'Mild Seborrheic Congestion',
              confidence: 62,
              criteria_met: ['T-zone pore prominence and mild shine'],
            },
          },
          red_flag_indicators: {
            urgent_alerts: [],
            malignancy_risk: { score: 8, suspicious_lesions: [] },
            infection_risk: { score: 12, indicators: [] },
            contraindications: [],
          },
          comprehensive_scoring: {
            texture_surface: {
              smoothness: { score: 7.6, assessment: 'Generally smooth with minor forehead irregularity', confidence: 'High' },
              pore_visibility: { score: 6.4, assessment: 'Mildly enlarged pores across nasal bridge and medial cheeks', confidence: 'High' },
              fine_lines_wrinkles: { score: 8.1, assessment: 'Minimal dynamic lines', confidence: 'High' },
              scarring_irregularities: { score: 8.5, assessment: 'No significant atrophic scarring', confidence: 'High' },
            },
            pigmentation: {
              hyperpigmentation: { score: 6.8, assessment: 'Mild patchy hyperpigmentation over malar cheeks', confidence: 'High' },
              uneven_tone: { score: 7.0, assessment: 'Subtle tone variation in sun-exposed zones', confidence: 'Moderate' },
              melasma: { score: 6.5, assessment: 'Early superficial pigmentary pattern', confidence: 'Moderate' },
            },
            acne_classification: {
              blackheads: { score: 6.9, assessment: 'Scattered open comedones on nose and chin', confidence: 'High' },
              whiteheads: { score: 7.4, assessment: 'Occasional closed comedones on forehead', confidence: 'High' },
              papules: { score: 7.8, assessment: 'Few scattered inflammatory papules', confidence: 'High' },
              pustules: { score: 9.0, assessment: 'Minimal pustular activity', confidence: 'High' },
              nodules_cysts: { score: 9.8, assessment: 'None observed', confidence: 'High' },
              scarring_risk: { score: 8.6, assessment: 'Low risk of post-acne scarring', confidence: 'High' },
            },
            sebum_inflammation: {
              oil_shine: { score: 6.6, assessment: 'Moderate T-zone sebum output', confidence: 'High' },
              redness_erythema: { score: 7.5, assessment: 'Mild localized erythema around active lesions', confidence: 'High' },
            },
            aging_elasticity: {
              dynamic_wrinkles: { score: 8.2, assessment: 'Minimal expression lines', confidence: 'High' },
              static_wrinkles: { score: 8.7, assessment: 'No deep static rhytids', confidence: 'High' },
              elasticity_firmness: { score: 8.0, assessment: 'Good dermal snap and firmness', confidence: 'High' },
            },
            hydration_barrier: {
              hydration_level: { score: 7.4, assessment: 'Adequate epidermal hydration', confidence: 'High' },
              barrier_integrity: { score: 7.8, assessment: 'Intact stratum corneum barrier', confidence: 'High' },
            },
            skin_type_classification: {
              fitzpatrick_type: { type: 'Fitzpatrick IV', assessment: 'Moderate melanin content with moderate PIH propensity', confidence: 'High' },
              skin_character: { type: 'Combination', assessment: 'Oily T-zone with balanced cheeks', confidence: 'High' },
            },
          },
          regional_analysis: {
            forehead: {
              overall_score: score - 2,
              key_findings: ['Mild comedonal congestion', 'Minimal expression lines'],
              treatment_focus: 'Gentle salicylic acid exfoliation',
            },
            right_cheek: {
              overall_score: score,
              key_findings: ['Subtle malar hyperpigmentation', 'Good elasticity'],
              treatment_focus: 'Niacinamide & broad-spectrum SPF',
            },
            left_cheek: {
              overall_score: score - 1,
              key_findings: ['Mild pigmentary unevenness', 'Intact barrier'],
              treatment_focus: 'Antioxidant serum & photoprotection',
            },
            chin_region: {
              overall_score: score - 3,
              key_findings: ['Occasional closed comedones', 'Mild erythema'],
              treatment_focus: 'Targeted evening retinoid',
            },
            nose_profile: {
              overall_score: score - 4,
              key_findings: ['Visible sebaceous filaments', 'Mild T-zone shine'],
              treatment_focus: 'Non-comedogenic oil control',
            },
            periocular: {
              overall_score: score + 2,
              key_findings: ['Mild periorbital shadowing', 'Preserved skin thickness'],
              treatment_focus: 'Hydrating peptide eye care',
            },
          },
          risk_profiling: {
            pih_risk: { score: 45, assessment: 'Moderate PIH risk; avoid aggressive ablative settings' },
            keloid_risk: { score: 15, assessment: 'Low keloid propensity' },
            photosensitivity_risk: { score: 30, assessment: 'Standard sun-protection counseling advised' },
            procedural_suitability: {
              chemical_peels: { score: 82, contraindications: [], assessment: 'Suitable for superficial glycolic or mandelic peels' },
              microneedling: { score: 74, contraindications: ['Active inflammatory papules'], assessment: 'Suitable once active lesions settle' },
              laser_therapies: { score: 65, contraindications: ['Moderate PIH risk'], assessment: 'Use conservative Fitzpatrick IV parameters' },
              comedone_extraction: { score: 85, contraindications: [], assessment: 'Well suited for T-zone comedones' },
              isotretinoin: { score: 20, contraindications: ['Mild presentation'], assessment: 'Not indicated for current severity' },
            },
          },
          ai_confidence_indicators: {
            overall_confidence: 'High (91%)',
            image_quality_limitations: 'None — standardized lighting and framing',
            section_confidence: {
              texture_analysis: 'High',
              pigmentation_assessment: 'High',
              acne_classification: 'High',
              aging_assessment: 'High',
              conditions_screening: 'Moderate',
            },
          },
          follow_up_plan: {
            short_term_followup: {
              timing: '4 weeks',
              clinical_focus: 'Assess tolerance to topical regimen and comedone clearance',
              escalation_triggers: ['Persistent erythema', 'New nodulocystic lesions'],
            },
            medium_term_followup: {
              timing: '12 weeks',
              clinical_focus: 'Evaluate pigmentation fading and repeat standardized scan',
              escalation_triggers: ['Inadequate response after 12 weeks'],
            },
          },
          treatment_recommendations: {
            immediate_management: {
              items: [
                'Gentle non-comedogenic cleanser twice daily',
                'Broad-spectrum SPF 50+ PA++++ every morning',
              ],
              timeline: 'Start immediately',
            },
            short_term: {
              items: [
                'Niacinamide 5% serum in the morning for tone & barrier',
                'Adapalene 0.1% gel 3 nights/week at bedtime',
              ],
              timeline: 'Weeks 1–4',
            },
            medium_term: {
              items: [
                'Consider superficial mandelic/salicylic peel series if needed',
              ],
              timeline: 'Weeks 4–12',
            },
            long_term_maintenance: {
              items: [
                'Continue daily photoprotection and maintenance retinoid',
              ],
              timeline: 'Ongoing',
            },
            procedural_options: ['Superficial Chemical Peel', 'Medical Comedone Extraction'],
            referral_triggers: [],
          },
        },
      },
      patientName: item.patient_name,
      patientPhone: '+91 98765 43210',
    };
  }

  if (type === 'hair') {
    const score = item.overall_health_score ?? 76;
    return {
      record: {
        id: item.id,
        patient_id: item.patient_id,
        session_id: item.session_id,
        created_at: item.created_at,
        updated_at: item.created_at,
        is_active: true,
        overall_health_score: score,
        frontal_image_url: '/dummy-reports/hair-scan.svg',
        crown_image_url: '/dummy-reports/hair-scan.svg',
        left_side_image_url: '/dummy-reports/hair-scan.svg',
        right_side_image_url: '/dummy-reports/hair-scan.svg',
        back_image_url: '/dummy-reports/hair-scan.svg',
        macro_image_url: '/dummy-reports/hair-scan.svg',
        frontal_analysis: buildDummyHairRegion(score - 2, 'Frontal'),
        crown_analysis: buildDummyHairRegion(score - 4, 'Crown'),
        left_side_analysis: buildDummyHairRegion(score + 3, 'Left Temporal'),
        right_side_analysis: buildDummyHairRegion(score + 2, 'Right Temporal'),
        back_analysis: buildDummyHairRegion(score + 6, 'Occipital'),
        macro_analysis: buildDummyHairRegion(score, 'Macro Trichoscopy'),
        overall_analysis: {
          primary_diagnosis: {
            name: item.analysis_summary.replace('Comprehensive Hair Analysis — ', ''),
            diagnostic_confidence_percent: 87,
            severity_level: 'Mild to Moderate',
            rationale: 'Dummy trichoscopy preview showing mild follicular miniaturization in the frontal/crown zones with preserved occipital donor density.',
            norwood_hamilton_stage: 'Stage II',
            region_most_affected: 'Crown & Frontal',
          },
          differential_diagnoses: [
            {
              name: 'Telogen Effluvium',
              confidence_percent: 42,
              rationale: 'Consider if acute shedding onset occurred within the past 3 months.',
            },
          ],
          primary_concerns: ['Mild crown thinning', 'Early temple recession'],
          treatment_priority: 'Routine clinical follow-up',
          recommended_follow_up: '12 weeks with repeat trichoscopy',
          overall_health_score: score,
          professional_consultation_needed: true,
        },
      },
      patientName: item.patient_name,
      patientPhone: '+91 98765 43210',
    };
  }

  const confidence = item.confidence_score ?? 90;
  const diagnosis = item.analysis_summary.split(' - ')[1] || item.analysis_summary;
  const region = item.analysis_summary.split(' Analysis')[0] || 'Target Region';

  return {
    record: {
      id: item.id,
      patient_id: item.patient_id,
      session_id: item.session_id,
      created_at: item.created_at,
      updated_at: item.created_at,
      diagnosis_name: diagnosis,
      confidence_score: confidence,
      region,
      image_url: '/dummy-reports/skin-scan.svg',
      additional_image_urls: ['/dummy-reports/skin-scan.svg'],
      primary_diagnosis: {
        name: diagnosis,
        diagnostic_confidence_percent: confidence,
      },
      clinical_scores: {
        diagnostic_confidence_score: confidence,
        severity_score: 38,
        risk_composite_score: 22,
        treatment_urgency_score: 35,
      },
      doctor_summary: {
        one_line_diagnosis: diagnosis,
        key_finding: `Localized ${region.toLowerCase()} presentation with well-demarcated borders and uniform pigment distribution.`,
        prognosis_outlook: 'Favorable with targeted topical therapy and strict photoprotection.',
        action_required: 'Routine dermatologic management',
      },
      clinical_assessment: {
        primary_diagnosis: {
          condition: diagnosis,
          confidence_percent: confidence,
          clinical_rationale: `Consistent dermoscopic pattern on ${region.toLowerCase()} with uniform pigment network and absence of atypical vascular structures.`,
        },
        severity_grading: {
          overall_severity: 'Mild to Moderate',
          triage_category: 'Routine',
        },
      },
      differential_diagnoses: [
        {
          name: diagnosis,
          confidence_percent: confidence,
          clinical_rationale: 'Primary match based on border regularity, distribution, and chromatic profile.',
          key_differentiator: 'Uniform pigment network without atypical globules',
        },
        {
          name: 'Solar Lentigo',
          confidence_percent: 48,
          clinical_rationale: 'Consider in chronically sun-exposed areas with well-circumscribed macules.',
          key_differentiator: 'Sharp demarcation and homogeneous light-brown pigment',
        },
        {
          name: 'Early Seborrheic Keratosis',
          confidence_percent: 29,
          clinical_rationale: 'Low probability given flat macular morphology without milia-like cysts.',
          key_differentiator: 'Absence of cerebriform surface or comedo-like openings',
        },
      ],
      risk_stratification: {
        malignancy_risk: 'Low (8%)',
        infection_risk: 'Low (10%)',
        progression_risk: 'Moderate without UV protection (32%)',
      },
      skin_type_considerations: {
        fitzpatrick_type: 'Fitzpatrick IV',
        pih_risk: 'Moderate',
        guidance: 'Favor non-irritating tyrosinase inhibitors and gentle barrier support to minimize post-inflammatory hyperpigmentation.',
      },
      image_quality_assessment: {
        overall_score: 88,
        lighting: 'Standardized Polarized',
        focus: 'Sharp',
        artifacts: 'Minimal surface glare',
      },
      special_assessments: {
        abcde_melanoma_criteria: {
          asymmetry: 'Symmetric',
          border: 'Regular, well-demarcated',
          color: 'Uniform tan-brown',
          diameter: '6 mm',
          evolution: 'Stable per history',
        },
      },
      clinical_recommendations: {
        immediate: [
          'Broad-spectrum tinted mineral SPF 50+ daily',
          'Avoid mechanical friction or harsh physical exfoliants on target site',
        ],
        topical_regimen: [
          'Azelaic acid 10–15% or Kojic/Niacinamide serum once nightly',
          'Ceramide-rich barrier moisturizer twice daily',
        ],
        procedural_options: [
          'Consider superficial mandelic peel after 4 weeks of priming if persistent',
        ],
        follow_up: 'Re-evaluate with repeat dermoscopy in 6–8 weeks',
      },
      html_report: `
        <div style="font-family: system-ui, sans-serif; line-height: 1.6; color: #334155;">
          <p><strong>Clinical Summary:</strong> Dermoscopic evaluation of the <strong>${region}</strong> demonstrates features consistent with <strong>${diagnosis}</strong> (${confidence}% AI diagnostic confidence). Borders are well-defined with homogeneous pigment distribution and no high-risk vascular or atypical structural markers.</p>
          <p style="margin-top: 8px;"><strong>Recommended Next Step:</strong> Initiate barrier-safe topical management with strict daily photoprotection and schedule follow-up dermoscopy in 6–8 weeks.</p>
        </div>
      `,
    },
    patientName: item.patient_name,
    patientPhone: '+91 98765 43210',
  };
}
