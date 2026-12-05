import type { GpDermaPdfInput } from './gpDermaPdf';

type Block = { first_line?: string; adjuncts?: string[]; rationale?: string };

const text = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v.trim() || undefined;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return text(o.text ?? o.name ?? o.treatment ?? o.recommendation ?? o.description);
  }
  return undefined;
};
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(text).filter((s): s is string => !!s) : text(v) ? [text(v)!] : [];

const truthy = (v: unknown): boolean | undefined => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const s = v.toLowerCase();
    if (/^(yes|true|recommended|required|indicated)/.test(s)) return true;
    if (/^(no|false|not)/.test(s)) return false;
  }
  return undefined;
};

/**
 * Normalizes AI output that may use alternative keys (treatment_recommendations,
 * management_plan, barrier_repair, biopsy object) so the report always shows a
 * first-line treatment and an explicit biopsy verdict.
 */
export function normalizeGpDermaResult(raw: GpDermaPdfInput | null | undefined): GpDermaPdfInput {
  const r: any = { ...(raw ?? {}) };
  const recs = list(r.treatment_recommendations ?? r.management_plan ?? r.recommendations);
  const allo: Block = { ...(r.allopathy_treatment ?? {}) };
  if (!text(allo.first_line)) {
    allo.first_line = text(r.allopathy_treatment?.first_line) ?? recs[0] ?? text(r.first_line_treatment);
    if (!allo.adjuncts?.length && recs.length > 1) allo.adjuncts = recs.slice(1);
  }
  r.allopathy_treatment = allo;

  const barrier = list(r.barrier_repair ?? r.barrier_repair_regimen ?? r.skin_care_regimen ?? r.supportive_care);
  r.barrier_repair = barrier;

  const b = r.biopsy ?? r.biopsy_recommendation;
  if (typeof r.biopsy_recommended !== 'boolean') {
    r.biopsy_recommended =
      truthy(r.biopsy_recommended) ?? truthy(b?.recommended ?? b) ?? false;
  }
  if (!r.biopsy_rationale) r.biopsy_rationale = text(b?.rationale ?? b?.reason);
  if (!r.biopsy_urgency) r.biopsy_urgency = text(b?.urgency);
  if (!r.biopsy_type) r.biopsy_type = text(b?.type);
  return r;
}

export function biopsyVerdict(r: GpDermaPdfInput): { label: string; detail?: string } {
  const extra = [r.biopsy_type, r.biopsy_urgency].filter(Boolean).join(' · ');
  if (r.biopsy_recommended) {
    return {
      label: `BIOPSY RECOMMENDED${extra ? ` — ${extra}` : ''}`,
      detail: r.biopsy_rationale || 'Lesion features warrant histopathological confirmation.',
    };
  }
  return {
    label: 'BIOPSY NOT REQUIRED',
    detail: r.biopsy_rationale || 'No biopsy indicated now; monitor for change and review if it evolves.',
  };
}
