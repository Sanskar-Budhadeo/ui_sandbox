/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, User, Bell } from 'lucide-react';

interface Token {
  id: string;
  token_number: number;
  token_prefix: string;
  status: string;
  room_number: string | null;
  patient: {
    full_name: string;
  } | null;
}

export default function WaitingRoomDisplay() {
  const [searchParams] = useSearchParams();
  const clinicId = searchParams.get('clinic');
  const [tokens, setTokens] = useState<Token[]>([]);
  const [currentToken, setCurrentToken] = useState<Token | null>(null);
  const [waitingTokens, setWaitingTokens] = useState<Token[]>([]);
  const [clinicName, setClinicName] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [announcement, setAnnouncement] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (clinicId) {
      fetchClinicInfo();
      fetchTokens();
      setupRealtime();
      const interval = setInterval(fetchTokens, 30_000);
      return () => clearInterval(interval);
    }
  }, [clinicId]);

  const fetchClinicInfo = async () => {
    const { data } = await supabase
      .from('clinics')
      .select('clinic_name')
      .eq('id', clinicId)
      .single();
    
    if (data) setClinicName(data.clinic_name);
  };

  const fetchTokens = async () => {
    if (!clinicId) return;

    const today = format(new Date(), 'yyyy-MM-dd');
    const { data } = await supabase
      .from('clinic_tokens')
      .select(`
        id,
        token_number,
        token_prefix,
        status,
        room_number,
        patient:profiles!clinic_tokens_patient_id_fkey(full_name)
      `)
      .eq('clinic_id', clinicId)
      .eq('token_date', today)
      .in('status', ['waiting', 'called', 'in_consultation'])
      .order('token_number', { ascending: true });

    if (data) {
      setTokens(data);
      
      // Current token is the one being called or in consultation
      const current = data.find(t => t.status === 'called' || t.status === 'in_consultation');
      setCurrentToken(current || null);
      
      // Waiting tokens
      const waiting = data.filter(t => t.status === 'waiting').slice(0, 10);
      setWaitingTokens(waiting);
      
      // Announce when token is called
      if (current?.status === 'called') {
        setAnnouncement(`Token ${current.token_prefix || ''}${current.token_number}`);
        setTimeout(() => setAnnouncement(null), 5000);
      }
    }
  };

  const setupRealtime = () => {
    const channel = supabase
      .channel(`waiting-room-display-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'clinic_tokens',
          filter: `clinic_id=eq.${clinicId}`,
        },
        () => {
          fetchTokens();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  if (!clinicId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-2xl text-muted-foreground">
          Please provide a clinic ID in the URL: ?clinic=YOUR_CLINIC_ID
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white overflow-hidden">
      {/* Header */}
      <header className="bg-black/30 backdrop-blur-sm border-b border-white/10 px-8 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{clinicName || 'Clinic'}</h1>
            <p className="text-white/60">Queue Display</p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-mono font-bold">
              {format(currentTime, 'HH:mm:ss')}
            </div>
            <div className="text-white/60">
              {format(currentTime, 'EEEE, MMMM d, yyyy')}
            </div>
          </div>
        </div>
      </header>

      {/* Announcement Banner */}
      <AnimatePresence>
        {announcement && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className="bg-primary text-primary-foreground py-4 px-8 flex items-center justify-center gap-4"
          >
            <Bell className="h-8 w-8 animate-pulse" />
            <span className="text-3xl font-bold">{announcement} - Please proceed to consultation</span>
            <Bell className="h-8 w-8 animate-pulse" />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex h-[calc(100vh-100px)]">
        {/* Current Token - Left Panel */}
        <div className="w-1/2 p-8 flex items-center justify-center">
          <div className="text-center">
            <p className="text-2xl text-white/60 mb-4">Now Serving</p>
            {currentToken ? (
              <motion.div
                key={currentToken.id}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="space-y-6"
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/30 rounded-3xl blur-3xl animate-pulse" />
                  <div className="relative bg-gradient-to-br from-primary to-primary/80 rounded-3xl p-12 shadow-2xl">
                    <div className="text-9xl font-bold font-mono">
                      {currentToken.token_prefix}{currentToken.token_number}
                    </div>
                  </div>
                </div>
                {currentToken.room_number && (
                  <div className="text-3xl text-white/80">
                    Room: {currentToken.room_number}
                  </div>
                )}
                <div className="flex items-center justify-center gap-3 text-2xl text-white/60">
                  <User className="h-8 w-8" />
                  <span>{currentToken.patient?.full_name || 'Patient'}</span>
                </div>
              </motion.div>
            ) : (
              <div className="bg-white/5 rounded-3xl p-12">
                <p className="text-6xl text-white/40">---</p>
                <p className="text-xl text-white/40 mt-4">No patient being called</p>
              </div>
            )}
          </div>
        </div>

        {/* Waiting Queue - Right Panel */}
        <div className="w-1/2 p-8 border-l border-white/10">
          <div className="h-full min-h-0 flex flex-col">
            <div className="flex items-center gap-3 mb-6">
              <Clock className="h-8 w-8 text-white/60" />
              <h2 className="text-2xl font-semibold">Waiting Queue</h2>
              <span className="ml-auto bg-white/10 px-4 py-2 rounded-full text-lg">
                {waitingTokens.length} waiting
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-4">
                <AnimatePresence mode="popLayout">
                  {waitingTokens.map((token, index) => (
                    <motion.div
                      key={token.id}
                      initial={{ opacity: 0, x: 50 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -50 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-white/5 hover:bg-white/10 rounded-xl p-6 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-4xl font-bold font-mono">
                          {token.token_prefix}{token.token_number}
                        </div>
                        <div className="text-white/40 text-sm">
                          #{index + 1}
                        </div>
                      </div>
                      <div className="text-white/60 mt-2 truncate">
                        {token.patient?.full_name || 'Patient'}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {waitingTokens.length === 0 && (
                <div className="flex items-center justify-center h-64 text-white/40">
                  <div className="text-center">
                    <Clock className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p className="text-xl">No patients waiting</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Ticker */}
      <footer className="absolute bottom-0 left-0 right-0 bg-black/50 py-3 overflow-hidden">
        <motion.div
          animate={{ x: [1920, -1920] }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          className="whitespace-nowrap text-lg text-white/70"
        >
          Welcome to {clinicName}. Please wait for your token number to be called. Have your documents ready. 
          For any assistance, please contact the reception desk. Thank you for your patience.
        </motion.div>
      </footer>
    </div>
  );
}
