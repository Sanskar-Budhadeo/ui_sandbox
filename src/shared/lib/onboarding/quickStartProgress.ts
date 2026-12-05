import { CHECKLIST_ITEMS, QUICK_START_STEPS } from '@/shared/lib/onboarding/onboardingChecklist';

/** Minimal shape shared with useMasterOnboardingStatus's ChecklistCount. */
export interface QuickStartCount {
  done: boolean;
}

export interface QuickStartProgress {
  /** Steps completed out of QUICK_START_STEPS.length. */
  done: number;
  total: number;
  percent: number;
  ready: boolean;
  /** Plain-language title of the first incomplete step, if any. */
  blockedOn: string | null;
}

/** Turns checklist counts into the 10-step Quick Start progress summary. */
export const computeQuickStartProgress = (
  counts: Record<string, QuickStartCount | undefined>
): QuickStartProgress => {
  const steps = QUICK_START_STEPS.map((step) => {
    const items = step.itemIds
      .map((id) => CHECKLIST_ITEMS.find((i) => i.id === id))
      .filter((i): i is (typeof CHECKLIST_ITEMS)[number] => !!i);
    const complete = items.length > 0 && items.every((i) => counts[i.id]?.done);
    return { title: step.title, complete };
  });

  const done = steps.filter((s) => s.complete).length;
  const total = steps.length;
  return {
    done,
    total,
    percent: total ? Math.round((done / total) * 100) : 0,
    ready: total > 0 && done === total,
    blockedOn: steps.find((s) => !s.complete)?.title ?? null,
  };
};
