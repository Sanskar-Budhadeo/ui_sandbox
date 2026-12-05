import { pickBranchForService } from '@/lib/branchServiceFilter';

/** One form-local controller keeps late service responses from changing the latest choice. */
export function createServiceBranchSelection() {
  let version = 0;
  return {
    invalidate: () => { version += 1; },
    async resolve(serviceId: string, currentBranch: string | undefined, lookup: (id: string) => Promise<string[]>, apply: (branch: string, allowed: string[]) => void) {
      const request = ++version;
      if (!serviceId || serviceId === 'consultation' || serviceId === 'follow_up') return;
      const allowed = await lookup(serviceId);
      if (request !== version) return;
      const branch = pickBranchForService(allowed, currentBranch);
      if (branch) apply(branch, allowed);
    },
  };
}