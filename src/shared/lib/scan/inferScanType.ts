// Robust mapping of appointment/procedure text -> scan type
// Returns the best match plus a human-readable reason and any alternates found.

export type ScanType = 'facial' | 'hair' | 'skin' | 'cancer' | 'prediction';

export interface ScanInferenceSource {
  /** Where the match came from */
  origin: 'appointment_type' | 'appointment_notes' | 'procedure' | 'service' | 'category';
  /** The exact text we matched against */
  text: string;
  /** The keyword(s) that fired */
  matched: string[];
  /** Resolved scan type */
  scanType: ScanType;
  /** Match strength (higher = more specific) */
  score: number;
}

export interface ScanInferenceResult {
  scanType: ScanType | null;
  /** All candidate matches (highest-score first). Useful to explain ambiguity. */
  candidates: ScanInferenceSource[];
  /** One-line human explanation of why the top scan type was chosen. */
  reason: string | null;
  /** Distinct scan types with matches — for "multiple procedures" cases. */
  alternates: ScanType[];
}

interface KeywordRule {
  type: ScanType;
  kw: string;
  score: number;
}

const RULES: KeywordRule[] = [
  // Skin cancer / lesions (highest priority to not miss malignancies)
  { type: 'cancer', kw: 'melanoma', score: 100 },
  { type: 'cancer', kw: 'carcinoma', score: 100 },
  { type: 'cancer', kw: 'bcc', score: 95 },
  { type: 'cancer', kw: 'scc', score: 95 },
  { type: 'cancer', kw: 'biopsy', score: 90 },
  { type: 'cancer', kw: 'malignan', score: 95 },
  { type: 'cancer', kw: 'atypical mole', score: 90 },
  { type: 'cancer', kw: 'dysplastic', score: 90 },
  { type: 'cancer', kw: 'dermoscopy', score: 75 },
  { type: 'cancer', kw: 'dermatoscope', score: 75 },
  { type: 'cancer', kw: 'lesion check', score: 70 },
  { type: 'cancer', kw: 'mole check', score: 70 },
  { type: 'cancer', kw: 'mole mapping', score: 85 },
  { type: 'cancer', kw: 'skin check', score: 65 },

  // Prediction / Simulation / Pre-op outcome
  { type: 'prediction', kw: 'simulation', score: 95 },
  { type: 'prediction', kw: 'outcome preview', score: 95 },
  { type: 'prediction', kw: 'procedure preview', score: 90 },
  { type: 'prediction', kw: 'treatment preview', score: 90 },
  { type: 'prediction', kw: 'prediction', score: 85 },
  { type: 'prediction', kw: 'before after preview', score: 85 },
  { type: 'prediction', kw: 'expected result', score: 80 },

  // Hair & scalp
  { type: 'hair', kw: 'trichoscopy', score: 95 },
  { type: 'hair', kw: 'alopecia', score: 95 },
  { type: 'hair', kw: 'hair transplant', score: 90 },
  { type: 'hair', kw: 'hair loss', score: 90 },
  { type: 'hair', kw: 'hair fall', score: 90 },
  { type: 'hair', kw: 'hair thinning', score: 85 },
  { type: 'hair', kw: 'scalp', score: 80 },
  { type: 'hair', kw: 'follicle', score: 75 },
  { type: 'hair', kw: 'prp hair', score: 90 },
  { type: 'hair', kw: 'hair', score: 60 },

  // Facial / Cosmetic / Acne
  { type: 'facial', kw: 'acne scar', score: 85 },
  { type: 'facial', kw: 'acne', score: 80 },
  { type: 'facial', kw: 'melasma', score: 85 },
  { type: 'facial', kw: 'pigmentation', score: 80 },
  { type: 'facial', kw: 'chemical peel', score: 85 },
  { type: 'facial', kw: 'botox', score: 85 },
  { type: 'facial', kw: 'filler', score: 85 },
  { type: 'facial', kw: 'anti-aging', score: 80 },
  { type: 'facial', kw: 'anti aging', score: 80 },
  { type: 'facial', kw: 'hydrafacial', score: 90 },
  { type: 'facial', kw: 'facial', score: 75 },
  { type: 'facial', kw: 'face', score: 60 },
  { type: 'facial', kw: 'skin glow', score: 70 },
  { type: 'facial', kw: 'skin brightening', score: 75 },

  // Targeted / General Skin (body lesions, rashes, eczema, psoriasis, etc.)
  { type: 'skin', kw: 'psoriasis', score: 85 },
  { type: 'skin', kw: 'eczema', score: 85 },
  { type: 'skin', kw: 'dermatitis', score: 85 },
  { type: 'skin', kw: 'rash', score: 80 },
  { type: 'skin', kw: 'vitiligo', score: 85 },
  { type: 'skin', kw: 'fungal', score: 80 },
  { type: 'skin', kw: 'wart', score: 80 },
  { type: 'skin', kw: 'skin tag', score: 80 },
  { type: 'skin', kw: 'cyst', score: 75 },
  { type: 'skin', kw: 'keloid', score: 80 },
  { type: 'skin', kw: 'scar', score: 70 },
  { type: 'skin', kw: 'urticaria', score: 85 },
  { type: 'skin', kw: 'allergy', score: 65 },
  { type: 'skin', kw: 'nail', score: 75 },
  { type: 'skin', kw: 'lesion', score: 60 },
  { type: 'skin', kw: 'skin', score: 40 },
];

export const inferScanType = (
  sources: Array<{ origin: ScanInferenceSource['origin']; text: string | null | undefined }>
): ScanInferenceResult => {
  const candidates: ScanInferenceSource[] = [];

  for (const { origin, text } of sources) {
    if (!text || typeof text !== 'string') continue;
    const lower = text.toLowerCase();

    for (const rule of RULES) {
      if (lower.includes(rule.kw)) {
        candidates.push({
          origin,
          text,
          matched: [rule.kw],
          scanType: rule.type,
          score: rule.score,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const best = candidates[0] ?? null;
  const alternates = Array.from(new Set(candidates.map((c) => c.scanType))).filter(
    (t) => t !== best?.scanType
  );

  let reason: string | null = null;
  if (best) {
    reason = `Matched "${best.matched.join(', ')}" from ${best.origin.replace('_', ' ')}`;
  }

  return {
    scanType: best?.scanType ?? null,
    candidates,
    reason,
    alternates,
  };
};
