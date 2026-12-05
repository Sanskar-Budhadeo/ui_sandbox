// Robust mapping of appointment/procedure text -> scan type
// Returns the best match plus a human-readable reason and any alternates found.

export type ScanType = 'facial' | 'hair' | 'skin' | 'cancer' | 'prediction' | 'leprosy';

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

// Keyword table. Longer/more specific phrases score higher so "skin cancer
// screening" wins over the plain "skin" bucket.
interface Rule {
  scanType: ScanType;
  patterns: { kw: string; score: number }[];
}

const RULES: Rule[] = [
  {
    scanType: 'leprosy',
    patterns: [
      { kw: 'leprosy', score: 100 },
      { kw: 'hansen', score: 100 },
      { kw: 'hypopigmented patch', score: 90 },
      { kw: 'numb patch', score: 90 },
    ],
  },
  {
    scanType: 'cancer',
    patterns: [
      { kw: 'skin cancer', score: 100 },
      { kw: 'mole check', score: 95 },
      { kw: 'mole map', score: 95 },
      { kw: 'melanoma', score: 95 },
      { kw: 'lesion screen', score: 90 },
      { kw: 'cancer screen', score: 90 },
      { kw: 'dermoscopy screen', score: 85 },
      { kw: 'mole', score: 60 },
      { kw: 'cancer', score: 60 },
    ],
  },
  {
    scanType: 'hair',
    patterns: [
      { kw: 'trichoscopy', score: 100 },
      { kw: 'trichoscop', score: 95 },
      { kw: 'hair analysis', score: 95 },
      { kw: 'scalp analysis', score: 95 },
      { kw: 'hair loss', score: 85 },
      { kw: 'alopecia', score: 85 },
      { kw: 'dandruff', score: 70 },
      { kw: 'scalp', score: 65 },
      { kw: 'hair', score: 55 },
    ],
  },
  {
    scanType: 'facial',
    patterns: [
      { kw: 'facial analysis', score: 100 },
      { kw: 'face analysis', score: 100 },
      { kw: 'facial scan', score: 95 },
      { kw: 'face scan', score: 95 },
      { kw: 'facial assessment', score: 90 },
      { kw: 'facial', score: 65 },
      { kw: 'face', score: 55 },
      { kw: 'acne assessment', score: 80 },
    ],
  },
  {
    scanType: 'skin',
    patterns: [
      { kw: 'targeted skin', score: 100 },
      { kw: 'targeted analysis', score: 95 },
      { kw: 'lesion analysis', score: 90 },
      { kw: 'patch analysis', score: 85 },
      { kw: 'spot analysis', score: 85 },
      { kw: 'pigmentation', score: 75 },
      { kw: 'vitiligo', score: 80 },
      { kw: 'melasma', score: 80 },
      { kw: 'eczema', score: 75 },
      { kw: 'psoriasis', score: 75 },
      { kw: 'rash', score: 65 },
      { kw: 'lesion', score: 60 },
      { kw: 'patch', score: 50 },
      { kw: 'spot', score: 45 },
      { kw: 'skin scan', score: 90 },
      { kw: 'skin analysis', score: 90 },
      { kw: 'dermatoscop', score: 55 },
    ],
  },
  {
    scanType: 'prediction',
    patterns: [
      { kw: 'ai prediction', score: 100 },
      { kw: 'prediction scan', score: 95 },
      { kw: 'prediction', score: 70 },
    ],
  },
];

const SCAN_LABELS: Record<ScanType, string> = {
  facial: 'Facial Analysis',
  hair: 'Hair Analysis',
  skin: 'Targeted Skin Analysis',
  cancer: 'Skin Cancer Screening',
  prediction: 'AI Prediction',
  leprosy: "Hansen's Disease Screening",
};

const ORIGIN_LABEL: Record<ScanInferenceSource['origin'], string> = {
  appointment_type: 'appointment type',
  appointment_notes: 'appointment notes',
  procedure: 'linked procedure',
  service: 'appointment service',
  category: 'procedure category',
};

const matchOne = (
  text: string | null | undefined,
  origin: ScanInferenceSource['origin']
): ScanInferenceSource[] => {
  if (!text) return [];
  const t = text.toLowerCase();
  const hits: ScanInferenceSource[] = [];
  for (const rule of RULES) {
    let best: { kw: string; score: number } | null = null;
    for (const p of rule.patterns) {
      if (t.includes(p.kw) && (!best || p.score > best.score)) best = p;
    }
    if (best) {
      hits.push({
        origin,
        text,
        matched: [best.kw],
        scanType: rule.scanType,
        score: best.score,
      });
    }
  }
  return hits;
};

export interface InferInput {
  appointmentType?: string | null;
  appointmentNotes?: string | null;
  procedures?: Array<{ name?: string | null; category?: string | null }>;
  services?: Array<{ name?: string | null }>;
}

export const inferScanType = (input: InferInput): ScanInferenceResult => {
  const all: ScanInferenceSource[] = [];
  all.push(...matchOne(input.appointmentType, 'appointment_type'));
  all.push(...matchOne(input.appointmentNotes, 'appointment_notes'));
  for (const p of input.procedures || []) {
    all.push(...matchOne(p.name, 'procedure'));
    all.push(...matchOne(p.category, 'category'));
  }
  for (const s of input.services || []) {
    all.push(...matchOne(s.name, 'service'));
  }

  if (all.length === 0) {
    return { scanType: null, candidates: [], reason: null, alternates: [] };
  }

  // Rank: score desc, then origin priority (procedure/service specificity > free text)
  const originWeight: Record<ScanInferenceSource['origin'], number> = {
    procedure: 4,
    service: 3,
    category: 2,
    appointment_type: 3,
    appointment_notes: 1,
  };
  all.sort(
    (a, b) => b.score - a.score || originWeight[b.origin] - originWeight[a.origin]
  );

  const top = all[0];
  const distinct = Array.from(new Set(all.map((c) => c.scanType))) as ScanType[];
  const alternates = distinct.filter((s) => s !== top.scanType);

  const many = input.procedures && input.procedures.length > 1;
  let reason = `Auto-selected ${SCAN_LABELS[top.scanType]} from ${ORIGIN_LABEL[top.origin]} "${top.text}" (matched "${top.matched[0]}")`;
  if (many && alternates.length > 0) {
    reason += ` — other procedures also suggested ${alternates
      .map((s) => SCAN_LABELS[s])
      .join(', ')}`;
  }

  return { scanType: top.scanType, candidates: all, reason, alternates };
};

export { SCAN_LABELS };
