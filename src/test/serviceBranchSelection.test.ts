import { expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { createServiceBranchSelection } from '@/lib/booking/serviceBranchSelection';
it('KAN-168 ignores an old service lookup after another service is selected', async () => {
  let resolveOld: (branches: string[]) => void = () => {};
  const old = new Promise<string[]>(resolve => { resolveOld = resolve; });
  const controller = createServiceBranchSelection();
  const apply = vi.fn();
  const first = controller.resolve('old', 'A', () => old, apply);
  await controller.resolve('new', 'A', async () => ['C'], apply);
  resolveOld(['B']); await first;
  expect(apply).toHaveBeenCalledTimes(1);
  expect(apply).toHaveBeenCalledWith('C', ['C']);
});
it('KAN-168 consultation and unmount cancel a pending branch switch', async () => {
  let resolve: (branches: string[]) => void = () => {};
  const controller = createServiceBranchSelection();
  const apply = vi.fn();
  const pending = controller.resolve('old', 'A', () => new Promise(r => { resolve = r; }), apply);
  await controller.resolve('consultation', 'A', async () => ['B'], apply);
  resolve(['B']); await pending;
  expect(apply).not.toHaveBeenCalled();
  const after = controller.resolve('other', 'A', async () => ['C'], apply);
  controller.invalidate(); await after;
  expect(apply).not.toHaveBeenCalled();
});