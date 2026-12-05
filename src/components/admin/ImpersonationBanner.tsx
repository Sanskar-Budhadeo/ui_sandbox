import { useCallback, useEffect, useState } from 'react';
import { Eye, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import {
  clearImpersonation,
  getImpersonation,
  subscribeImpersonation,
  type ImpersonationState,
} from '@/admin/lib/impersonation';

const formatRemaining = (expiresAt: string) => {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return '0:00';
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Persistent banner shown while a platform admin is viewing a clinic portal
 * through an audited "view as" session.
 */
export const ImpersonationBanner = () => {
  const [session, setSession] = useState<ImpersonationState | null>(() => getImpersonation());
  const [remaining, setRemaining] = useState(() =>
    session ? formatRemaining(session.expiresAt) : '0:00'
  );
  const queryClient = useQueryClient();

  useEffect(() => subscribeImpersonation(() => setSession(getImpersonation())), []);

  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const next = getImpersonation();
      if (!next) {
        setSession(null);
        return;
      }
      setRemaining(formatRemaining(next.expiresAt));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [session]);

  const exit = useCallback(async () => {
    const current = getImpersonation();
    clearImpersonation();
    setSession(null);
    if (current?.sessionId) {
      await supabase
        .from('impersonation_sessions' as any)
        .update({ ended_at: new Date().toISOString() } as any)
        .eq('id', current.sessionId);
    }
    await queryClient.invalidateQueries();
    window.location.href = '/admin/tenant-ops';
  }, [queryClient]);

  if (!session) return null;

  return (
    <div className="sticky top-0 z-[60] w-full bg-[#0a0a0a] text-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30">
            <Eye className="h-3.5 w-3.5 text-emerald-400" />
          </span>
          <p className="text-body-xs truncate">
            Viewing as <span className="font-semibold text-emerald-400">{session.clinicName}</span>
            <span className="text-white/60"> · audited session, ends in {remaining}</span>
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-8 border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-400"
          onClick={() => void exit()}
        >
          <LogOut className="h-3.5 w-3.5 mr-1.5" /> Exit view-as
        </Button>
      </div>
    </div>
  );
};
