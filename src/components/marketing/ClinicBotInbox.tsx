import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  Bot,
  Hand,
  Loader2,
  RefreshCw,
  Send,
  User,
  Phone,
  Search,
  Check,
  CheckCheck,
  Clock,
  AlertCircle,
  Sparkles,
  FileText,
  MapPin,
  Calendar,
  ShieldCheck,
  Smile,
  Image as ImageIcon,
  Volume2,
  VolumeX,
  Bell,
  BellRing,
  BellOff,
  X,
  Play,
  Pause,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { StaffWhisperBar } from './StaffWhisperBar';
import { InboxAlertTracker, type InboxInbound } from './inboxAlerts';
import { playIncomingMessageSound, unlockAudio } from '@/lib/audioNotifications';
import { toast } from 'sonner';
import { useWhatsAppVoip } from '@/contexts/WhatsAppVoipContext';
import { isDevEnvironment } from '@/lib/env/supabaseEnvironment';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type Conv = {
  id: string;
  phone: string;
  status: string;
  patient_name: string | null;
  pending_action: { reason?: string; type?: string } | null;
  last_message_at: string;
  unread_count?: number;
};

type Msg = {
  id: string;
  direction: string;
  text_content: string | null;
  context_sources?: { type: string; title: string }[] | null;
  kind: string;
  status: string;
  created_at: string;
  media_url?: string | null;
};

// WhatsApp Web SVG Doodle pattern as inline data URI
const WA_DOODLE_LIGHT = "radial-gradient(circle at 50% 50%, rgba(0, 168, 132, 0.03) 0%, transparent 60%)";

export function ClinicBotInbox({ clinicId, className, initialConversationId }: { clinicId: string; className?: string; initialConversationId?: string }) {
  const { session, loading: authLoading } = useAuth();
  const { dial, callsEnabled, callState } = useWhatsAppVoip();
  const [convs, setConvs] = useState<Conv[]>([]);
  const [active, setActive] = useState<Conv | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'human' | 'bot'>('all');
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef<boolean>(true);
  const prevActiveIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const prevLastMsgIdRef = useRef<string | null>(null);
  const activeRef = useRef<Conv | null>(null);
  const alertTrackerRef = useRef(new InboxAlertTracker());

  useEffect(() => { alertTrackerRef.current = new InboxAlertTracker(); setActive(null); activeRef.current = null; setConvs([]); setMsgs([]); setText(''); }, [clinicId, session?.user.id]);

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 40;
  };

  const scrollToBottom = useCallback((smooth = false) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const scroll = () => {
      if (!messagesContainerRef.current) return;
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    };
    scroll();
    requestAnimationFrame(scroll);
  }, []);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  const playMessageChime = useCallback(() => {
    if (!soundEnabled) return;
    playIncomingMessageSound();
  }, [soundEnabled]);

  const requestNotificationAccess = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Browser does not support desktop notifications');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        toast.success('WhatsApp desktop alerts & sound notifications enabled');
        playMessageChime();
      } else {
        toast.info('Notifications permission was not granted');
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const invoke = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', {
      body: { ...body, clinic_id: clinicId }
    });
    if (error) {
      let m = error.message;
      if (error instanceof FunctionsHttpError) {
        const raw = await error.context.text();
        try { m = JSON.parse(raw).error || raw; } catch { m = raw; }
      }
      throw new Error(m);
    }
    return data;
  }, [clinicId]);

  const loadList = useCallback(() => {
    const tracker = alertTrackerRef.current;
    return invoke({ action: 'inbox' })
      .then(d => {
        if (alertTrackerRef.current !== tracker) return [];
        const list = (d.conversations ?? []) as Conv[];
        const newInbound = tracker.consume((d.inbound_messages ?? []) as InboxInbound[]);
        if (newInbound.length) {
          playMessageChime();
          const latest = newInbound[newInbound.length - 1];
          const body = latest?.text_content || 'New incoming attachment';
          toast.info(`WhatsApp message: ${body}`);
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try { new Notification('Medikno WhatsApp Message', { body, icon: '/favicon.ico' }); } catch { /* Browser may disable notifications. */ }
          }
        }
        setConvs(prev => {
          if (
            prev.length === list.length &&
            prev.every((c, i) =>
              c.id === list[i]?.id &&
              c.last_message_at === list[i]?.last_message_at &&
              c.unread_count === list[i]?.unread_count &&
              c.status === list[i]?.status &&
              c.pending_action?.type === list[i]?.pending_action?.type
            )
          ) {
            return prev;
          }
          return list;
        });
        return list;
      })
      .catch(e => {
        if (alertTrackerRef.current === tracker) toast.error(e.message);
        return [];
      });
  }, [invoke, playMessageChime]);

  useEffect(() => {
    if (authLoading || !session || !initialConversationId) return;
    let cancelled = false;
    invoke({ action: 'thread', conversation_id: initialConversationId }).then(d => {
      if (cancelled) return;
      const conversation = { ...d.conversation, patient_name: d.conversation.patient_name ?? null } as Conv;
      activeRef.current = conversation;
      setActive(conversation);
      setMsgs(d.messages ?? []);
    }).catch(error => { if (!cancelled) toast.error(error.message); });
    return () => { cancelled = true; };
  }, [authLoading, session?.user.id, initialConversationId, invoke]);

  const run = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!active) return false;
    const requestedConversation = active.id;
    setBusy(true);
    try {
      const d = await invoke({ action, conversation_id: active.id, ...extra });
      if (activeRef.current?.id !== requestedConversation) return false;
      setMsgs(d.messages ?? []);
      setActive(a => a ? { ...a, ...d.conversation } : a);
      if (action === 'reply' || action === 'approve_draft') {
        setText('');
        isAtBottomRef.current = true;
        scrollToBottom(true);
        if (d.send_status === 'accepted') toast.success('Reply accepted by WhatsApp');
        else toast.warning('Send outcome uncertain. Check WhatsApp before sending again.');
      }
      if (action !== 'thread') loadList();
      return d.send_status !== 'unknown';
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed');
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Scroll to bottom only within messages container, never scrolling the page or conversation section
  useEffect(() => {
    if (!active?.id) return;

    // 1. Switched conversation: reset tracking and instant scroll to bottom
    if (active.id !== prevActiveIdRef.current) {
      prevActiveIdRef.current = active.id;
      prevMsgCountRef.current = msgs.length;
      prevLastMsgIdRef.current = msgs.length > 0 ? msgs[msgs.length - 1]?.id : null;
      isAtBottomRef.current = true;
      if (msgs.length > 0) {
        scrollToBottom(false);
      }
      return;
    }

    // 2. Initial message load for this conversation: instant scroll to bottom
    if (prevMsgCountRef.current === 0 && msgs.length > 0) {
      prevMsgCountRef.current = msgs.length;
      prevLastMsgIdRef.current = msgs[msgs.length - 1]?.id;
      isAtBottomRef.current = true;
      scrollToBottom(false);
      return;
    }

    // 3. Detect if a truly new message arrived
    const currentLastMsgId = msgs.length > 0 ? msgs[msgs.length - 1]?.id : null;
    const hasNewMessage = msgs.length > prevMsgCountRef.current || (currentLastMsgId && currentLastMsgId !== prevLastMsgIdRef.current);

    prevMsgCountRef.current = msgs.length;
    prevLastMsgIdRef.current = currentLastMsgId;

    // 4. ONLY scroll if a NEW message arrived AND the user is actively reading at the bottom
    // If the user has scrolled up to read chat history, NEVER scroll down!
    if (hasNewMessage && isAtBottomRef.current) {
      scrollToBottom(true);
    }
  }, [msgs, active?.id, scrollToBottom]);

  useEffect(() => {
    if (authLoading || !session) return;
    loadList();
    const t = setInterval(loadList, 15000);
    return () => clearInterval(t);
  }, [authLoading, session, loadList]);

  useEffect(() => {
    if (!active) return;
    run('thread');
    const t = setInterval(() => {
      invoke({ action: 'thread', conversation_id: active.id })
        .then(d => {
          const fresh = (d.messages ?? []) as Msg[];
          setMsgs(prev => {
            if (activeRef.current?.id !== active.id) return prev;
            if (prev.length === fresh.length && prev.every((m,i) => m.id === fresh[i]?.id && m.status === fresh[i]?.status)) {
              return prev; // Same messages, do not trigger re-render or scroll
            }
            return fresh;
          });
          setActive(current => current?.id === active.id ? { ...current, ...d.conversation } : current);
        })
        .catch(() => { });
    }, 8000);
    return () => clearInterval(t);
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only the RLS-protected signal is public; message history stays behind the clinic service.
  useEffect(() => {
    if (!clinicId || !session) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void loadList();
        const id = activeRef.current?.id;
        if (!id) return;
        invoke({ action: 'thread', conversation_id: id }).then(d => {
          if (disposed || activeRef.current?.id !== id) return;
          const fresh = (d.messages ?? []) as Msg[];
          setMsgs(fresh);
          setActive(current => current?.id === id ? { ...current, ...d.conversation } : current);
        }).catch(() => {});
      }, 300);
    };
    const channel = supabase
      .channel(`live-clinic-bot-${clinicId}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: `clinic_id=eq.${clinicId}` }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'clinic_bot_inquiry_signals', filter: `clinic_id=eq.${clinicId}` }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    return () => {
      disposed = true;
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [clinicId, session?.user.id, loadList, invoke, playMessageChime]);

  // Filter conversations
  const filteredConvs = useMemo(() => {
    return convs.filter(c => {
      const matchesSearch =
        (c.patient_name || '').toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search) ||
        (c.pending_action?.reason || '').toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (filterMode === 'human') return c.status === 'human';
      if (filterMode === 'bot') return c.status !== 'human';
      return true;
    });
  }, [convs, search, filterMode]);

  const needsStaffCount = useMemo(() => {
    return convs.filter(c => c.status === 'human').length;
  }, [convs]);

  const failedCount = useMemo(() => {
    return convs.filter(c =>
      c.status === 'human' &&
      (
        (c.pending_action?.reason || '').toLowerCase().includes('bot') ||
        (c.pending_action?.reason || '').toLowerCase().includes('failed') ||
        (c.pending_action?.reason || '').toLowerCase().includes('uncertain')
      )
    ).length;
  }, [convs]);

  const handleReleaseAllFailed = async () => {
    setBusy(true);
    try {
      await invoke({ action: 'release_all_failed' });
      toast.success('Reset failed conversations back to AI Bot');
      await loadList();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to return conversations to bot');
    } finally {
      setBusy(false);
    }
  };

  // Insert standard dot phrases / quick templates
  const insertTemplate = (snippet: string) => {
    setText(prev => (prev ? `${prev}\n${snippet}` : snippet));
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    } catch {
      return '';
    }
  };

  return (
    <div className={cn(
      "h-[calc(100dvh-12rem)] min-h-[520px] max-h-[860px] w-full rounded-2xl overflow-hidden grid-rows-1 border border-[#d1d7db] dark:border-[#222e35] shadow-xl grid md:grid-cols-[330px_1fr] bg-[#f0f2f5] dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef]",
      className
    )}>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* LEFT PANEL: WhatsApp Conversation Directory                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className={`${active ? 'hidden md:flex' : 'flex'} flex-col h-full min-h-0 border-r border-[#d1d7db] dark:border-[#222e35] bg-white dark:bg-[#111b21] overflow-hidden`}>

        {/* Sidebar Header */}
        <div className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between border-b border-[#e9edef] dark:border-[#222e35] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="h-9 w-9 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-sm shadow-sm">
                WA
              </div>
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#f0f2f5] dark:ring-[#202c33]" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-foreground">Clinic WhatsApp</p>
              <p className="text-[11px] text-muted-foreground">{convs.length} active threads</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  unlockAudio();
                  playMessageChime();
                }
                toast.info(next ? 'WhatsApp message sound on' : 'WhatsApp sound muted');
              }}
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
              title={soundEnabled ? 'Sound alerts on (click to mute)' : 'Sound alerts muted (click to enable)'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
            </Button>

            <Button
              size="icon"
              variant="ghost"
              onClick={requestNotificationAccess}
              className={`h-8 w-8 rounded-full transition-colors ${notifPermission === 'granted'
                ? 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700'
                : 'text-muted-foreground hover:text-foreground'
                }`}
              title={
                notifPermission === 'granted'
                  ? 'Desktop notifications active'
                  : 'Click to enable desktop notifications for new messages'
              }
            >
              {notifPermission === 'granted' ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
            </Button>

            <Button
              size="icon"
              variant="ghost"
              onClick={() => loadList()}
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
              title="Refresh messages"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* WhatsApp Search Box */}
        <div className="p-2 bg-white dark:bg-[#111b21] border-b border-[#f0f2f5] dark:border-[#202c33] space-y-2 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search or start new chat"
              className="h-8 pl-8 pr-7 text-xs bg-[#f0f2f5] dark:bg-[#202c33] border-none rounded-lg focus-visible:ring-1 focus-visible:ring-[#00a884]"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px]">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors ${filterMode === 'all'
                ? 'bg-[#00a884] text-white'
                : 'bg-[#f0f2f5] dark:bg-[#202c33] text-muted-foreground hover:bg-[#e9edef]'
                }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterMode('human')}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors flex items-center gap-1 ${filterMode === 'human'
                ? 'bg-rose-600 text-white'
                : 'bg-[#f0f2f5] dark:bg-[#202c33] text-muted-foreground hover:bg-[#e9edef]'
                }`}
            >
              Needs Staff
              {needsStaffCount > 0 && (
                <span className="h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {needsStaffCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setFilterMode('bot')}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors ${filterMode === 'bot'
                ? 'bg-emerald-700 text-white'
                : 'bg-[#f0f2f5] dark:bg-[#202c33] text-muted-foreground hover:bg-[#e9edef]'
                }`}
            >
              AI Bot
            </button>
          </div>

          {filterMode === 'human' && failedCount > 0 && (
            <div className="flex items-center justify-between bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg p-2 text-xs">
              <span className="text-amber-800 dark:text-amber-300 text-[11px] font-medium">
                {failedCount} chat{failedCount > 1 ? 's' : ''} stuck from bot error
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={handleReleaseAllFailed}
                className="h-6 text-[10px] px-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
              >
                <Bot className="h-3 w-3 mr-1" /> Return to Bot
              </Button>
            </div>
          )}
        </div>

        {/* Conversation List */}
        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#f0f2f5] dark:divide-[#202c33]">
          {filteredConvs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground space-y-2">
              <Bot className="h-8 w-8 mx-auto text-muted-foreground/50" />
              <p className="text-xs font-medium">No WhatsApp conversations found.</p>
              <p className="text-[11px] opacity-75">Incoming patient messages will automatically appear here.</p>
            </div>
          ) : (
            filteredConvs.map(c => {
              const isSelected = active?.id === c.id;
              const isHuman = c.status === 'human';
              const phoneStr = c.phone || '';
              const name = c.patient_name || (phoneStr ? (phoneStr.startsWith('+') ? phoneStr : `+${phoneStr}`) : 'Unknown');
              const initials = (name.replace(/\D/g, '').length === name.length)
                ? 'WA'
                : name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase();

              return (
                <button
                  key={c.id}
                  onClick={() => setActive(c)}
                  className={`w-full p-3 text-left flex items-start gap-3 transition-colors ${isSelected
                    ? 'bg-[#f0f2f5] dark:bg-[#2a3942]'
                    : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'
                    }`}
                >
                  {/* Contact Avatar */}
                  <div className="relative flex-shrink-0">
                    <div className="h-11 w-11 rounded-full bg-gradient-to-tr from-[#00a884] to-[#25d366] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                      {initials}
                    </div>
                    {isHuman && (
                      <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-rose-600 ring-2 ring-white dark:ring-[#111b21]" />
                    )}
                  </div>

                  {/* Conversation Meta */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-semibold text-xs truncate text-foreground">
                        {name}
                      </span>
                      <span className="text-[10px] text-muted-foreground flex-shrink-0">
                        {formatTime(c.last_message_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground truncate flex-1">
                        {c.pending_action?.reason || (isHuman ? 'Requires staff response' : 'AI Bot handling conversation')}
                      </p>

                      {isHuman ? (
                        <Badge variant="destructive" className="h-4 px-1.5 text-[9px] font-bold uppercase tracking-wider flex-shrink-0">
                          Staff
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-semibold flex-shrink-0">
                          Bot
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* RIGHT PANEL: Authentic WhatsApp Chat Room                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className={`${active ? 'flex' : 'hidden md:flex'} flex-col h-full min-h-0 bg-[#efeae2] dark:bg-[#0b141a] relative overflow-hidden`}>

        {!active ? (
          /* Empty State: WhatsApp Web Welcome Canvas */
          <div className="m-auto text-center max-w-sm p-6 space-y-4">
            <div className="h-20 w-20 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center mx-auto shadow-inner">
              <Bot className="h-10 w-10" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-foreground">Medikno WhatsApp Web</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Select a conversation on the left to review messages, talk to your patients, take over from the AI bot, or place a direct WhatsApp softphone call.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground bg-white/60 dark:bg-black/20 px-3 py-1.5 rounded-full border border-black/5 dark:border-white/5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#00a884]" />
              <span>Green-API encrypted clinical messaging</span>
            </div>
          </div>
        ) : (
          <>
            {/* Top WhatsApp Conversation Header Bar */}
            <div className="p-3 shrink-0 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db] dark:border-[#222e35] flex items-center justify-between z-10 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <button type="button" onClick={() => setActive(null)} className="md:hidden h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/5" aria-label="Back to chats">←</button>
                <div className="h-10 w-10 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-sm shadow-sm flex-shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-foreground truncate">
                    {active.patient_name || 'Patient'}
                  </h4>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {active.phone} · {active.status === 'human' ? '👤 Staff Handled' : '🤖 AI Bot Active'}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                {/* Voice Softphone Dial Button */}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!callsEnabled || callState !== 'idle'}
                  onClick={() => {
                    if (!callsEnabled) {
                      toast.info('WhatsApp VoIP calling is not enabled for this clinic. Please enable calls in Settings or contact Super Admin.');
                      return;
                    }
                    if (callState !== 'idle') {
                      toast.info('A call is already in progress');
                      return;
                    }
                    dial(active.phone, active.patient_name || undefined).catch(() => {
                      // Error is toasted with actionable explanation by useGreenApiVoip
                    });
                  }}
                  className="h-8 px-3 rounded-full border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1.5 text-xs font-semibold shadow-sm disabled:opacity-60"
                  title={!callsEnabled ? "WhatsApp calling not enabled" : callState !== 'idle' ? "Call in progress" : "Call patient on WhatsApp"}
                >
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{callState !== 'idle' ? 'Calling…' : 'Call Patient'}</span>
                </Button>

                {/* Handover / Takeover Toggle */}
                {active.status === 'human' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run('release')}
                    className="h-8 text-xs rounded-full border-[#00a884] text-[#00a884] hover:bg-[#00a884]/10 font-semibold"
                  >
                    <Bot className="h-3.5 w-3.5 mr-1" />
                    Hand back to Bot
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run('takeover')}
                    className="h-8 text-xs rounded-full border-amber-500 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 font-semibold"
                  >
                    <Hand className="h-3.5 w-3.5 mr-1" />
                    Take Over Chat
                  </Button>
                )}
              </div>
            </div>

            {/* WhatsApp Chat Messages Stream */}
            <div
              ref={messagesContainerRef}
              onScroll={handleScroll}
              onWheel={(e) => {
                if (e.deltaY < 0) {
                  // Instant lock: scrolling UP immediately disables bottom autoscroll
                  isAtBottomRef.current = false;
                }
              }}
              onTouchMove={handleScroll}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-2.5 relative"
              style={{ backgroundImage: WA_DOODLE_LIGHT }}
            >
              {/* Privacy Notice Pill */}
              <div className="text-center my-2">
                <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground bg-white/80 dark:bg-[#182229] px-3 py-1 rounded-lg shadow-sm border border-black/5 dark:border-white/5">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  Messages are delivered directly through your clinic’s WhatsApp number.
                </span>
              </div>

              {msgs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-xs">
                  Loading chat history…
                </div>
              ) : (
                msgs.map(m => {
                  const isInbound = m.direction === 'inbound';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`relative max-w-[82%] sm:max-w-[70%] px-3.5 py-2 rounded-2xl shadow-sm text-xs leading-relaxed ${isInbound
                          ? 'bg-white dark:bg-[#202c33] text-foreground rounded-tl-none border border-black/5 dark:border-white/5'
                          : 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-tr-none ml-auto'
                          }`}
                      >
                        {/* Audio Voice Note Player */}
                        {m.kind === 'audio' && (
                          <div className="flex items-center gap-2 py-1 mb-1 bg-black/5 dark:bg-black/20 px-2.5 rounded-xl">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingAudioId === m.id) {
                                  setPlayingAudioId(null);
                                } else {
                                  setPlayingAudioId(m.id);
                                  if (m.media_url) {
                                    const audio = new Audio(m.media_url);
                                    audio.play().catch(() => { });
                                    audio.onended = () => setPlayingAudioId(null);
                                  }
                                }
                              }}
                              className="h-7 w-7 rounded-full bg-[#00a884] text-white flex items-center justify-center flex-shrink-0"
                            >
                              {playingAudioId === m.id ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 ml-0.5" />
                              )}
                            </button>
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-semibold">Voice Message</p>
                              <p className="text-[9px] text-muted-foreground truncate">
                                {m.text_content ? 'AI Voice Transcribed' : 'Audio recording'}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Image Preview */}
                        {m.kind === 'image' && m.media_url && (
                          <div className="mb-2 rounded-lg overflow-hidden border border-black/10">
                            <img
                              src={m.media_url}
                              alt="WhatsApp attachment"
                              className="max-h-48 w-auto object-cover rounded-lg cursor-pointer hover:opacity-90"
                              onClick={() => window.open(m.media_url!, '_blank')}
                            />
                          </div>
                        )}

                        {/* Message Text */}
                        <p className="whitespace-pre-wrap break-words">
                          {m.text_content || `[${m.kind} message]`}
                        </p>
                        {!isInbound && Array.isArray(m.context_sources) && m.context_sources.length > 0 && (
                          <p className="mt-1 text-[10px] text-muted-foreground" title="Knowledge the bot used for this reply">
                            Based on: {m.context_sources.map(c => c.title).join(' · ')}
                          </p>
                        )}

                        {/* Timestamp & WhatsApp Status Checkmarks */}
                        <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-muted-foreground">
                          <span>{formatTime(m.created_at)}</span>
                          {!isInbound && (
                            <span>
                              {m.status === 'completed' || m.status === 'accepted' ? (
                                <CheckCheck className="h-3 w-3 text-sky-500" />
                              ) : m.status === 'sending' ? (
                                <Clock className="h-3 w-3 text-muted-foreground" />
                              ) : (
                                <Check className="h-3 w-3 text-muted-foreground" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {active && <StaffWhisperBar key={`${clinicId}:${active.id}`} clinicId={clinicId} conversationId={active.id}
              latestMessageId={msgs[msgs.length - 1]?.id} latestIsInbound={msgs[msgs.length - 1]?.direction === 'inbound'}
              staffOwned={active.status === 'human'} busy={busy} onInsert={setText} onApprove={id => run('approve_draft', { draft_id: id })} />}

            {/* Quick Templates Toolbar */}
            <div className="shrink-0 px-3 pt-2 pb-1 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#222e35] flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[10px] font-bold text-muted-foreground flex items-center gap-1 flex-shrink-0">
                <Sparkles className="h-3 w-3 text-[#00a884]" /> Quick Replies:
              </span>
              <button
                type="button"
                onClick={() => insertTemplate("Hello! How can we assist you with your appointment today?")}
                className="text-[11px] bg-white dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] px-2.5 py-0.5 rounded-full border border-black/5 dark:border-white/10 whitespace-nowrap transition-colors"
              >
                👋 Greeting
              </button>
              <button
                type="button"
                onClick={() => insertTemplate("Your appointment is scheduled. Here is our clinic map location:")}
                className="text-[11px] bg-white dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] px-2.5 py-0.5 rounded-full border border-black/5 dark:border-white/10 whitespace-nowrap transition-colors"
              >
                📍 Location
              </button>
              <button
                type="button"
                onClick={() => insertTemplate("Your care question has been sent to our clinical team for review. Please follow your doctor's saved prescription until they advise otherwise.")}
                className="text-[11px] bg-white dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] px-2.5 py-0.5 rounded-full border border-black/5 dark:border-white/10 whitespace-nowrap transition-colors"
              >
                💊 Clinical Review
              </button>
            </div>

            {/* Bottom WhatsApp Input Bar */}
            <div className="shrink-0 z-10 p-3 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#d1d7db] dark:border-[#222e35] flex items-end gap-2">
              <div className="flex-1 bg-white dark:bg-[#2a3942] rounded-2xl border border-black/5 dark:border-white/5 shadow-inner flex items-center px-3 py-1.5 focus-within:ring-1 focus-within:ring-[#00a884]">
                <Textarea
                  value={text}
                  onChange={e => setText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (text.trim() && !busy) run('reply', { text });
                    }
                  }}
                  placeholder="Type a message (pauses bot for this chat)…"
                  className="min-h-[38px] max-h-[120px] resize-none border-none bg-transparent p-0 text-xs focus-visible:ring-0 placeholder:text-muted-foreground shadow-none"
                />
              </div>

              {/* Send Button */}
              <button
                type="button"
                disabled={busy || !text.trim()}
                onClick={() => run('reply', { text })}
                className="h-10 w-10 rounded-full bg-[#00a884] hover:bg-[#008f6f] active:scale-95 disabled:opacity-50 text-white flex items-center justify-center shadow-md transition-all flex-shrink-0"
                title="Send WhatsApp message"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 ml-0.5" />
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
