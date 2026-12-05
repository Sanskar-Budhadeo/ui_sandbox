import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { enablePush, setPushHandlers, isPushEnabledOnThisDevice } from '@/lib/push';
import { playFirebaseNotificationSound, showDesktopNotification } from '@/lib/audioNotifications';

/** Mounted once inside the router: refreshes the device registration and routes notification taps. */
export const PushBootstrap = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    setPushHandlers(
      (n) => {
        playFirebaseNotificationSound();
        toast({ title: n.title, description: n.body });
        if (typeof document !== 'undefined' && document.hidden) {
          showDesktopNotification({
            title: n.title,
            body: n.body,
            tag: 'firebase-push',
            onClick: () => n.path && navigate(n.path),
          });
        }
      },
      (path) => navigate(path)
    );
    return () => setPushHandlers(null, null);
  }, [navigate, toast]);

  useEffect(() => {
    const refresh = () => {
      if (isPushEnabledOnThisDevice() || (typeof Notification !== 'undefined' && Notification.permission === 'granted')) {
        enablePush(false);
      }
    };
    supabase.auth.getSession().then(({ data }) => data.session && refresh());
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') refresh();
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return null;
};
