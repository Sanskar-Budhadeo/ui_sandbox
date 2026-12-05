import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { LogOut, Loader2 } from 'lucide-react';
import MyAttendance from '@/shared/components/attendance/MyAttendance';

/** Standalone "Medikno Attendance" phone app: sign-in + own punch in/out + own history only. */
export default function AttendanceApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!session) return <Navigate to="/portal-login" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-[#0a0a0a] px-4 py-3">
        <span className="font-semibold text-emerald-400">Medikno Attendance</span>
        <Button size="sm" variant="ghost" className="text-emerald-400" onClick={() => supabase.auth.signOut()}>
          <LogOut className="h-4 w-4 mr-1" /> Sign out
        </Button>
      </header>
      <main className="p-4 max-w-xl mx-auto"><MyAttendance /></main>
    </div>
  );
}
