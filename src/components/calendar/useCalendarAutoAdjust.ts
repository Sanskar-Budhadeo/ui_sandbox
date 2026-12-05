import { savedAutoAdjustPreference } from './autoAdjustGeometry';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const EVENT_NAME = 'medikno:calendar-auto-adjust';

/** Shared Auto Adjust preference synced across calendar toolbar and grid, persisted on the signed-in user. */
export function useCalendarAutoAdjust() {
  const [autoAdjust, setAutoAdjust] = useState(true);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setAutoAdjust(savedAutoAdjustPreference(data.user?.user_metadata?.calendar_auto_adjust));
    });
    const onSync = (e: Event) => {
      const next = Boolean((e as CustomEvent<boolean>).detail);
      setAutoAdjust(next);
    };
    window.addEventListener(EVENT_NAME, onSync);
    return () => {
      active = false;
      window.removeEventListener(EVENT_NAME, onSync);
    };
  }, []);

  const toggleAutoAdjust = useCallback(async () => {
    const next = !autoAdjust;
    setAutoAdjust(next);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
    const { error } = await supabase.auth.updateUser({ data: { calendar_auto_adjust: next } });
    if (error) {
      setAutoAdjust(!next);
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: !next }));
      toast.error('Could not save Auto Adjust setting');
    }
  }, [autoAdjust]);
  return { autoAdjust, toggleAutoAdjust };
}
