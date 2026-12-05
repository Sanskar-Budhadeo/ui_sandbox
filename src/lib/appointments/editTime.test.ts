import { describe, it, expect } from 'vitest';
import { buildEditedStart } from './editTime';
const now = new Date(2026, 10, 24, 10, 0);
describe('buildEditedStart', () => {
  it('allows any custom minute like 11:10', () => {
    expect(buildEditedStart('2026-11-24', '11:10', now)?.getMinutes()).toBe(10);
  });
  it('blocks past times', () => {
    expect(buildEditedStart('2026-11-24', '09:50', now)).toBeNull();
  });
});
