import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { format } from 'date-fns';
import { 
  Maximize2, 
  Minimize2, 
  Volume2, 
  VolumeX, 
  Clock, 
  Users, 
  Stethoscope, 
  Sparkles, 
  RefreshCw,
  BellRing
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface QueueItem {
  id: string;
  tokenNumber: string;
  patientMaskedName: string;
  doctorName: string;
  roomName: string;
  status: 'calling' | 'in_consultation' | 'in_procedure' | 'waiting';
  estimatedWaitMinutes?: number;
  updatedAt: string;
}

export const WaitingRoomQueueDisplay: React.FC = () => {
  const { staffProfile } = useStaffAuth();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastChimedToken, setLastChimedToken] = useState<string | null>(null);

  // Clock tick every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Web Audio Chime Synthesizer
  const playChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const playTone = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
        gain.gain.setValueAtTime(0, ctx.currentTime + start);
        gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + duration);
      };

      // 3-tone airport / clinic chime (C5 -> E5 -> G5)
      playTone(523.25, 0, 0.4);
      playTone(659.25, 0.25, 0.4);
      playTone(783.99, 0.5, 0.7);
    } catch (err) {
      console.warn('Audio chime failed to play:', err);
    }
  }, []);

  // Fullscreen toggler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => null);
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => null);
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Fetch real appointments
  const fetchQueue = useCallback(async () => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const branchId = staffProfile?.branch_id;
      const clinicId = staffProfile?.clinic_id;
      if (!clinicId) { setQueue([]); return; }

      let query = supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          status,
          tokens:clinic_tokens(token_number, token_prefix, room_number),
          checked_in_at,
          patient:patient_id (
            full_name
          ),
          doctor:doctor_id (
            full_name
          )
        `)
        .gte('appointment_date', `${today}T00:00:00`)
        .lte('appointment_date', `${today}T23:59:59`)
        .in('status', ['confirmed', 'arrived', 'in_consultation', 'in_progress', 'calling', 'completed'])
        .is('deleted_at', null)
        .eq('clinic_id', clinicId)
        .order('appointment_date', { ascending: true });

      if (branchId) {
        query = query.eq('branch_id', branchId);
      }

      const { data, error } = await query;

      if (error) throw error;
      if (!data || data.length === 0) {
        setQueue([]);
        setLoading(false);
        return;
      }

      const mapped: QueueItem[] = data.map((row: any, idx: number) => {
        const fullName = row.patient?.full_name || 'Patient';
        const parts = fullName.trim().split(' ');
        const masked = parts.length > 1 
          ? `${parts[0]} ${parts[parts.length - 1][0]}.` 
          : fullName;

        let status: QueueItem['status'] = 'waiting';
        if (row.status === 'calling') status = 'calling';
        else if (row.status === 'in_consultation' || row.status === 'in_progress') status = 'in_consultation';

        const savedToken = row.tokens?.[0];
        const token = savedToken ? `${savedToken.token_prefix || ''}${savedToken.token_number}` : '—';

        return {
          id: row.id,
          tokenNumber: token,
          patientMaskedName: masked,
          doctorName: row.doctor?.full_name ? `Dr. ${row.doctor.full_name}` : 'Attending Specialist',
          roomName: savedToken?.room_number || '—',
          status,
          estimatedWaitMinutes: status === 'waiting' ? (idx + 1) * 10 : undefined,
          updatedAt: row.checked_in_at || row.appointment_date,
        };
      });

      setQueue(mapped);
      setLoading(false);

      // Trigger audio chime if new token is actively being called
      const callingItem = mapped.find(item => item.status === 'calling');
      if (callingItem && callingItem.tokenNumber !== lastChimedToken) {
        setLastChimedToken(callingItem.tokenNumber);
        if (audioEnabled) {
          playChime();
        }
      }
    } catch (e) {
      console.warn('Queue fetch fallback:', e);
      setQueue([]);
      setLoading(false);
    }
  }, [staffProfile?.branch_id, staffProfile?.clinic_id, lastChimedToken, audioEnabled, playChime]);

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 15000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  // Split into currently serving vs upcoming
  const currentlyServing = useMemo(() => {
    return queue.filter(item => item.status === 'calling' || item.status === 'in_consultation' || item.status === 'in_procedure');
  }, [queue]);

  const upcomingQueue = useMemo(() => {
    return queue.filter(item => item.status === 'waiting');
  }, [queue]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none overflow-hidden p-6 sm:p-8">
      {/* Header Bar */}
      <header className="flex items-center justify-between border-b border-slate-800 pb-5 mb-8">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-cyan-600 to-primary flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Sparkles className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2">
              MEDSCANYLTIC
              <span className="text-cyan-400 font-semibold text-lg hidden sm:inline">| QUEUE DISPLAY</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium">
              {staffProfile?.branch_id ? 'Branch Consultation & Procedure Suites' : 'Main Center Waiting Lounge'}
            </p>
          </div>
        </div>

        {/* Live Clock & Controls */}
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <div className="text-2xl sm:text-3xl font-black tracking-wider text-cyan-300 font-mono">
              {format(currentTime, 'hh:mm:ss a')}
            </div>
            <div className="text-xs text-slate-400 font-medium uppercase tracking-widest">
              {format(currentTime, 'EEEE, dd MMMM yyyy')}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                const next = !audioEnabled;
                setAudioEnabled(next);
                if (next) playChime();
              }}
              title={audioEnabled ? 'Mute Chime' : 'Enable Audio Chime'}
              className="border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200"
            >
              {audioEnabled ? <Volume2 className="h-5 w-5 text-cyan-400" /> : <VolumeX className="h-5 w-5 text-slate-500" />}
            </Button>

            <Button
              variant="outline"
              size="icon"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200"
            >
              {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Grid: Now Serving (Left 60%) & Upcoming (Right 40%) */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: NOW SERVING */}
        <section className="lg:col-span-7 flex flex-col space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-cyan-400 font-bold uppercase tracking-wider text-sm">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
              </span>
              Now Serving / Calling
            </div>
            <Badge variant="outline" className="border-cyan-500/30 text-cyan-400 bg-cyan-950/40 text-xs px-2.5">
              Live Consultations
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {currentlyServing.length > 0 ? (
              currentlyServing.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-6 flex flex-col justify-between transition-all duration-300 shadow-2xl ${
                    item.status === 'calling'
                      ? 'border-cyan-400/80 bg-gradient-to-br from-cyan-950/60 to-slate-900 ring-2 ring-cyan-400/40 animate-pulse'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs uppercase tracking-widest font-bold text-slate-400">Token</span>
                      <Badge
                        className={`text-xs uppercase font-bold tracking-wider ${
                          item.status === 'calling'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {item.status === 'calling' ? 'Calling Now' : 'In Consultation'}
                      </Badge>
                    </div>

                    <div className="text-5xl sm:text-6xl font-black tracking-tight text-white font-mono my-2">
                      {item.tokenNumber}
                    </div>

                    <div className="text-lg font-semibold text-slate-200 truncate">
                      {item.patientMaskedName}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Stethoscope className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span className="truncate">{item.doctorName}</span>
                    </div>
                    <div className="text-cyan-400 font-bold bg-cyan-950/60 px-2 py-1 rounded text-xs">
                      {item.roomName}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-2 rounded-2xl border border-dashed border-slate-800 p-12 text-center text-slate-500">
                <Users className="h-10 w-10 mx-auto mb-2 opacity-40" />
                <p className="text-base font-semibold">No active consultation calls right now</p>
                <p className="text-xs text-slate-600 mt-1">Please relax in the waiting lounge</p>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: UPCOMING QUEUE */}
        <section className="lg:col-span-5 flex flex-col space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-300 font-bold uppercase tracking-wider text-sm">
              <Clock className="h-4 w-4 text-slate-400" />
              Next In Line
            </div>
            <span className="text-xs text-slate-500 font-medium">
              {upcomingQueue.length} Patient{upcomingQueue.length === 1 ? '' : 's'} Waiting
            </span>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 max-h-[calc(100dvh-18rem)] overflow-y-auto shadow-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4 text-right">Est. Wait</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {upcomingQueue.length > 0 ? (
                  upcomingQueue.map((item, idx) => (
                    <tr 
                      key={item.id} 
                      className={`hover:bg-slate-800/30 transition-colors ${
                        idx === 0 ? 'bg-cyan-950/20' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-cyan-300">
                        {item.tokenNumber}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-200">
                        {item.patientMaskedName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 text-xs">
                        {item.doctorName}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-400">
                        {item.estimatedWaitMinutes ? `~${item.estimatedWaitMinutes}m` : 'Next'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-600 text-xs">
                      Queue is currently clear
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Quick Notice ticker */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-xs text-slate-400 flex items-center gap-3">
            <BellRing className="h-4 w-4 text-cyan-400 shrink-0" />
            <p>
              Please keep your phone on silent and listen for your token call. Free Wi-Fi: <strong className="text-slate-200">MedscanGuest</strong>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};

export default WaitingRoomQueueDisplay;
