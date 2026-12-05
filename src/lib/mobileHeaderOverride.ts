import { useEffect, useSyncExternalStore } from "react";

/** Lets a page temporarily replace the phone top-bar title and back action (e.g. Profile sub-sections). */
type Override = { title: string; onBack: () => void } | null;
let current: Override = null;
const listeners = new Set<() => void>();
const set = (o: Override) => { current = o; listeners.forEach(l => l()); };

export const useMobileHeaderOverride = () =>
  useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => current);

export const useSetMobileHeader = (title: string | null, onBack: () => void) => {
  useEffect(() => {
    if (!title) return;
    set({ title, onBack });
    return () => set(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);
};
