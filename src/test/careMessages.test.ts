import { describe, it, expect } from 'vitest';
import { careStepLabel, sortCareSteps } from '@/lib/careMessages';

describe('care message steps', () => {
  it('labels pre and post days', () => {
    expect(careStepLabel('pre', 3)).toBe('3 days before');
    expect(careStepLabel('pre', 1)).toBe('1 day before');
    expect(careStepLabel('post', 2)).toBe('Day 2 after');
  });
  it('orders pre (furthest first) before post (earliest first)', () => {
    const s = sortCareSteps([{ phase: 'post', offset_days: 3 }, { phase: 'pre', offset_days: 1 }, { phase: 'post', offset_days: 1 }, { phase: 'pre', offset_days: 3 }] as const as any);
    expect(s.map((x: any) => `${x.phase}${x.offset_days}`)).toEqual(['pre3', 'pre1', 'post1', 'post3']);
  });
});
