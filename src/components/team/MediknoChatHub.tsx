import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import {
  Hash,
  Users,
  Stethoscope,
  AlertTriangle,
  Send,
  Plus,
  Check,
  CheckCheck,
  Clock,
  Search,
  BellRing,
  Bot,
  User,
  Filter,
  Flame,
  Volume2,
  VolumeX,
  RefreshCw,
  ExternalLink,
  Calendar,
  Sparkles,
  Play,
  Bell,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  CHAT_CHANNELS,
  ChatChannel,
  ChatMessage,
  StaffReminderRow,
  TeamMember,
  fetchTeamMembersWithDoctors,
  fetchMessages,
  sendChatMessage,
  fetchStaffReminders,
  updateReminderStatus,
  snoozeReminder,
  getInitials,
} from '@/lib/teamChat';
import { CreateReminderDialog } from './CreateReminderDialog';
import { REMINDER_TASK_LABELS } from '@/lib/staffReminders';
import {
  isSoundNotificationEnabled,
  setSoundNotificationEnabled,
  playInternalChatMessageSound,
  playReminderDueSound,
  playUrgentAlertSound,
  unlockAudio,
  requestDesktopNotificationPermission,
  showDesktopNotification,
} from '@/lib/audioNotifications';

interface MediknoChatHubProps {
  clinicId: string;
  clinicName?: string;
  onNavigatePatient?: (patientId: string) => void;
}

type Target =
  | { kind: 'channel'; id: string; label: string; description: string }
  | { kind: 'dm'; id: string; member: TeamMember }
  | { kind: 'bot'; id: 'medikno_bot'; label: string };

function formatMessageDate(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'dd MMMM yyyy');
}

export function MediknoChatHub({
  clinicId,
  clinicName = 'Clinic',
  onNavigatePatient,
}: MediknoChatHubProps) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<{ fullName: string; role: string } | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);

  // Active chat target
  const [target, setTarget] = useState<Target>({
    kind: 'channel',
    id: 'general',
    label: 'General',
    description: 'Clinic-wide updates, discussions & announcements',
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isSoundNotificationEnabled());
  const announcedRemindersRef = useRef<Set<string>>(new Set());

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Reminders state
  const [reminders, setReminders] = useState<StaffReminderRow[]>([]);
  const [reminderFilter, setReminderFilter] = useState<'all' | 'pending' | 'due' | 'done'>('pending');
  const [reminderDialogState, setReminderDialogState] = useState<{ open: boolean; defaultAssignedTo?: string }>({
    open: false,
  });

  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const isScrolledToBottomRef = useRef(true);

  // Check for newly due reminders and play distinct reminder chime + OS notification
  useEffect(() => {
    if (!soundEnabled) return;
    const now = Date.now();
    for (const r of reminders) {
      if (
        r.status === 'pending' &&
        new Date(r.remind_at).getTime() <= now &&
        !announcedRemindersRef.current.has(r.id)
      ) {
        announcedRemindersRef.current.add(r.id);
        playReminderDueSound();
        showDesktopNotification({
          title: `⏰ Task Due: ${r.title}`,
          body: r.notes || `Scheduled clinic task due now`,
          tag: `chat-reminder-${r.id}`,
        });
      }
    }
  }, [reminders, soundEnabled]);

  // 1. Resolve current user identity
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user;
      if (!u) return;
      setCurrentUserId(u.id);

      const { data: prof } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', u.id)
        .maybeSingle();

      setCurrentUserProfile({
        fullName: prof?.full_name || 'Me',
        role: 'Team Member',
      });
    });
  }, []);

  // 2. Load team members (staff + doctors + admins)
  const reloadMembers = useCallback(async () => {
    if (!clinicId) return;
    setLoadingMembers(true);
    try {
      const list = await fetchTeamMembersWithDoctors(clinicId);
      setMembers(list);
    } catch (err) {
      console.error('[MediknoChatHub] Error loading team members:', err);
    } finally {
      setLoadingMembers(false);
    }
  }, [clinicId]);

  useEffect(() => {
    reloadMembers();
  }, [reloadMembers]);

  // 3. Load reminders
  const reloadReminders = useCallback(async () => {
    if (!clinicId) return;
    try {
      const data = await fetchStaffReminders(clinicId, reminderFilter);
      setReminders(data);
    } catch (err) {
      console.error('[MediknoChatHub] Error loading reminders:', err);
    }
  }, [clinicId, reminderFilter]);

  useEffect(() => {
    reloadReminders();
  }, [reloadReminders]);

  // 4. Load messages for active target
  const reloadMessages = useCallback(async () => {
    if (!clinicId || !currentUserId || target.kind === 'bot') return;
    setLoadingMessages(true);
    try {
      const list = await fetchMessages(clinicId, currentUserId, {
        kind: target.kind,
        id: target.id,
      });
      setMessages(list);
    } catch (err) {
      console.error('[MediknoChatHub] Error loading messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  }, [clinicId, currentUserId, target]);

  useEffect(() => {
    reloadMessages();
  }, [reloadMessages]);

  // Scroll to bottom when messages load or change
  useEffect(() => {
    if (scrollViewportRef.current && isScrolledToBottomRef.current) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages.length, target]);

  // 5. Supabase Realtime Subscription
  useEffect(() => {
    if (!clinicId) return;

    const channelName = `medikno-chat-${clinicId}-${Math.random().toString(36).slice(2)}`;
    const ch = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'team_chat_messages',
          filter: `clinic_id=eq.${clinicId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage;

          // Check if message belongs to current thread
          const isCurrentThread =
            (target.kind === 'channel' && newMsg.channel === target.id && !newMsg.recipient_id) ||
            (target.kind === 'dm' &&
              ((newMsg.sender_id === currentUserId && newMsg.recipient_id === target.id) ||
                (newMsg.sender_id === target.id && newMsg.recipient_id === currentUserId)));

          if (isCurrentThread) {
            setMessages((prev) => [...prev, newMsg]);
          }

          // Chime and notify if message is from someone else
          if (newMsg.sender_id !== currentUserId) {
            const isUrgentMsg =
              newMsg.channel === 'emergency_alerts' ||
              (typeof newMsg.body === 'string' && newMsg.body.startsWith('[URGENT]'));
            if (soundEnabled) {
              if (isUrgentMsg) {
                playUrgentAlertSound();
              } else {
                playInternalChatMessageSound();
              }
            }
            const senderName =
              members.find((m) => m.userId === newMsg.sender_id)?.fullName || 'A team member';
            showDesktopNotification({
              title: isUrgentMsg ? `🚨 Urgent Alert from ${senderName}` : `Message from ${senderName}`,
              body: newMsg.body.replace('[URGENT]', '').trim().slice(0, 100),
              tag: `msg-${newMsg.id}`,
            });
            toast.info(isUrgentMsg ? `🚨 Urgent Alert from ${senderName}` : `Message from ${senderName}`, {
              description: newMsg.body.slice(0, 80),
              duration: 4000,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'staff_reminders',
          filter: `clinic_id=eq.${clinicId}`,
        },
        (payload) => {
          reloadReminders();
          const r = payload.new as StaffReminderRow;
          if (
            r &&
            r.status === 'pending' &&
            r.assigned_to === currentUserId &&
            !announcedRemindersRef.current.has(r.id)
          ) {
            announcedRemindersRef.current.add(r.id);
            if (soundEnabled) playReminderDueSound();
            showDesktopNotification({
              title: `⏰ Task Assigned: ${r.title}`,
              body: r.notes || 'New clinic task assigned to you',
              tag: `task-${r.id}`,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [clinicId, currentUserId, target, members, soundEnabled, reloadReminders]);

  // 6. Handle send
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = text.trim();
    if (!raw || !clinicId || !currentUserId || target.kind === 'bot') return;

    const finalBody = isUrgent && !raw.startsWith('[URGENT]') ? `[URGENT] ${raw}` : raw;
    setText('');
    setIsUrgent(false);

    try {
      await sendChatMessage({
        clinicId,
        senderId: currentUserId,
        body: finalBody,
        channel: target.kind === 'channel' ? target.id : 'dm',
        recipientId: target.kind === 'dm' ? target.id : null,
      });
      // Scroll to bottom after sending
      if (scrollViewportRef.current) {
        scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
      }
    } catch (err: any) {
      console.error('[MediknoChatHub] Send error:', err);
      toast.error('Could not send message');
      setText(raw);
    }
  };

  // 7. Calculate due reminders count for bot badge
  const dueRemindersCount = useMemo(() => {
    const now = Date.now();
    return reminders.filter((r) => r.status === 'pending' && new Date(r.remind_at).getTime() <= now).length;
  }, [reminders]);

  // 8. Filter members and channels by search
  const filteredChannels = useMemo(() => {
    if (!searchQuery.trim()) return CHAT_CHANNELS;
    const q = searchQuery.toLowerCase();
    return CHAT_CHANNELS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return members;
    const q = searchQuery.toLowerCase();
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  // Group messages by date
  const groupedMessages = useMemo(() => {
    const groups: { dateLabel: string; items: ChatMessage[] }[] = [];
    let currentDate = '';
    let currentGroup: ChatMessage[] = [];

    for (const msg of messages) {
      const dateLabel = formatMessageDate(msg.created_at);
      if (dateLabel !== currentDate) {
        if (currentGroup.length > 0) {
          groups.push({ dateLabel: currentDate, items: currentGroup });
        }
        currentDate = dateLabel;
        currentGroup = [msg];
      } else {
        currentGroup.push(msg);
      }
    }

    if (currentGroup.length > 0) {
      groups.push({ dateLabel: currentDate, items: currentGroup });
    }

    return groups;
  }, [messages]);

  const nameOfUser = (uid: string) => {
    if (uid === currentUserId) return 'You';
    return members.find((m) => m.userId === uid)?.fullName || 'Team Colleague';
  };

  const roleOfUser = (uid: string) => {
    if (uid === currentUserId) return currentUserProfile?.role || 'Me';
    return members.find((m) => m.userId === uid)?.role || 'Staff';
  };

  return (
    <Card className="flex h-[calc(100vh-100px)] min-h-[560px] border border-border shadow-sm overflow-hidden bg-background">
      {/* ===================== LEFT SIDEBAR ===================== */}
      <aside className="w-80 md:w-88 shrink-0 min-h-0 border-r border-border flex flex-col bg-slate-50/60 dark:bg-slate-950/40">
        {/* User Profile Bar */}
        <div className="p-3.5 border-b border-border flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar className="h-9 w-9 bg-emerald-600 text-white font-semibold text-xs border-2 border-emerald-500/20 shadow-sm">
              <AvatarFallback className="bg-emerald-600 text-white">
                {getInitials(currentUserProfile?.fullName || 'Me')}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate leading-tight">
                {currentUserProfile?.fullName || 'Clinic Colleague'}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] text-muted-foreground truncate">{clinicName}</span>
              </div>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2.5 text-xs gap-1 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
            onClick={() => setReminderDialogState({ open: true })}
            title="Schedule a team task or reminder"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Task</span>
          </Button>
        </div>

        {/* Search Bar */}
        <div className="p-2.5 border-b border-border">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search channels or team members..."
              className="h-8 pl-8 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
            />
          </div>
        </div>

        {/* Navigation Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-4">
          {/* Automated Bot & Reminders */}
          <div>
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>Automated Stream</span>
            </div>
            <button
              onClick={() =>
                setTarget({
                  kind: 'bot',
                  id: 'medikno_bot',
                  label: 'Medikno Reminder Bot',
                })
              }
              className={cn(
                'w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-left transition-all',
                target.kind === 'bot'
                  ? 'bg-emerald-600 text-white font-medium shadow-sm'
                  : 'hover:bg-slate-200/60 dark:hover:bg-slate-900 text-foreground'
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    'h-7 w-7 rounded-md flex items-center justify-center shrink-0',
                    target.kind === 'bot'
                      ? 'bg-emerald-500/30 text-white'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  )}
                >
                  <Bot className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium truncate">Medikno Bot</p>
                  <p
                    className={cn(
                      'text-[10px] truncate',
                      target.kind === 'bot' ? 'text-emerald-100' : 'text-muted-foreground'
                    )}
                  >
                    Reminders & Tasks
                  </p>
                </div>
              </div>

              {dueRemindersCount > 0 && (
                <Badge
                  variant="destructive"
                  className={cn(
                    'h-5 px-1.5 text-[10px] font-bold shrink-0',
                    target.kind === 'bot' && 'bg-white text-destructive border-white'
                  )}
                >
                  {dueRemindersCount} due
                </Badge>
              )}
            </button>
          </div>

          {/* Channels */}
          <div>
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>Channels</span>
            </div>
            <div className="space-y-0.5">
              {filteredChannels.map((c) => {
                const isActive = target.kind === 'channel' && target.id === c.id;
                const isAlert = c.id === 'emergency_alerts';
                return (
                  <button
                    key={c.id}
                    onClick={() =>
                      setTarget({
                        kind: 'channel',
                        id: c.id,
                        label: c.label,
                        description: c.description,
                      })
                    }
                    className={cn(
                      'w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-left transition-all',
                      isActive
                        ? isAlert
                          ? 'bg-rose-600 text-white font-medium shadow-sm'
                          : 'bg-emerald-600 text-white font-medium shadow-sm'
                        : 'hover:bg-slate-200/60 dark:hover:bg-slate-900 text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={cn(
                          'h-7 w-7 rounded-md flex items-center justify-center shrink-0',
                          isActive
                            ? 'bg-black/10 text-white'
                            : isAlert
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                            : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        )}
                      >
                        {c.iconName === 'AlertTriangle' && <AlertTriangle className="h-3.5 w-3.5" />}
                        {c.iconName === 'Stethoscope' && <Stethoscope className="h-3.5 w-3.5" />}
                        {c.iconName === 'Users' && <Users className="h-3.5 w-3.5" />}
                        {c.iconName === 'Hash' && <Hash className="h-3.5 w-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate">#{c.label}</p>
                        <p
                          className={cn(
                            'text-[10px] truncate',
                            isActive ? 'text-white/80' : 'text-muted-foreground'
                          )}
                        >
                          {c.description}
                        </p>
                      </div>
                    </div>

                    {c.badge && (
                      <span
                        className={cn(
                          'text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase',
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        )}
                      >
                        {c.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Messages */}
          <div>
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>Direct Messages</span>
              <span className="text-[10px] font-normal text-muted-foreground">
                {filteredMembers.length} colleagues
              </span>
            </div>

            {loadingMembers && (
              <p className="px-3 py-2 text-xs text-muted-foreground">Loading colleagues...</p>
            )}

            {!loadingMembers && filteredMembers.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground">No team members found.</p>
            )}

            <div className="space-y-0.5">
              {filteredMembers
                .filter((m) => m.userId !== currentUserId)
                .map((m) => {
                  const isActive = target.kind === 'dm' && target.id === m.userId;
                  const isDoctor = m.role === 'Doctor';
                  const isAdmin = m.role === 'Clinic Admin';

                  return (
                    <button
                      key={m.userId}
                      onClick={() =>
                        setTarget({
                          kind: 'dm',
                          id: m.userId,
                          member: m,
                        })
                      }
                      className={cn(
                        'w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs text-left transition-all',
                        isActive
                          ? 'bg-emerald-600 text-white font-medium shadow-sm'
                          : 'hover:bg-slate-200/60 dark:hover:bg-slate-900 text-foreground'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <Avatar
                            className={cn(
                              'h-7 w-7 text-[10px] font-semibold',
                              isActive
                                ? 'bg-white text-emerald-700'
                                : isDoctor
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : isAdmin
                                ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                                : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                            )}
                          >
                            <AvatarFallback>{m.initials}</AvatarFallback>
                          </Avatar>
                          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 border border-background" />
                        </div>

                        <div className="min-w-0">
                          <p className="font-medium truncate leading-snug">{m.fullName}</p>
                          <p
                            className={cn(
                              'text-[10px] truncate',
                              isActive ? 'text-emerald-100' : 'text-muted-foreground'
                            )}
                          >
                            {m.role}
                          </p>
                        </div>
                      </div>

                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[9px] px-1 py-0 h-4 shrink-0 border-transparent',
                          isActive
                            ? 'bg-emerald-500/40 text-white'
                            : isDoctor
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : isAdmin
                            ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        )}
                      >
                        {m.role}
                      </Badge>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </aside>

      {/* ===================== CHAT CANVAS / MAIN AREA ===================== */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0 bg-white dark:bg-slate-900">
        {/* Header */}
        <header className="h-14 px-4 border-b border-border flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-slate-900/90 backdrop-blur z-10">
          <div className="flex items-center gap-3 min-w-0">
            {target.kind === 'channel' && (
              <div
                className={cn(
                  'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 text-white',
                  target.id === 'emergency_alerts' ? 'bg-rose-600' : 'bg-emerald-600'
                )}
              >
                {target.id === 'emergency_alerts' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Hash className="h-4 w-4" />
                )}
              </div>
            )}

            {target.kind === 'dm' && (
              <Avatar className="h-9 w-9 bg-emerald-600 text-white text-xs font-semibold shrink-0">
                <AvatarFallback className="bg-emerald-600 text-white">
                  {target.member.initials}
                </AvatarFallback>
              </Avatar>
            )}

            {target.kind === 'bot' && (
              <div className="h-9 w-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0 text-white shadow-sm">
                <Bot className="h-5 w-5" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold truncate">
                  {target.kind === 'channel'
                    ? `#${target.label}`
                    : target.kind === 'dm'
                    ? target.member.fullName
                    : 'Medikno Automated Reminders'}
                </h2>
                {target.kind === 'dm' && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">
                    {target.member.role}
                  </Badge>
                )}
                {target.kind === 'bot' && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-500/30">
                    Active Feed
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                {target.kind === 'channel'
                  ? target.description
                  : target.kind === 'dm'
                  ? 'Colleague in active clinic · Direct clinical communications'
                  : 'Automated staff reminders, task alerts & appointment follow-ups'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {target.kind === 'bot' ? (
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
                {(['pending', 'due', 'all', 'done'] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={reminderFilter === mode ? 'secondary' : 'ghost'}
                    className={cn(
                      'h-7 px-2.5 text-xs capitalize',
                      reminderFilter === mode && 'bg-white dark:bg-slate-700 shadow-xs font-semibold'
                    )}
                    onClick={() => setReminderFilter(mode)}
                  >
                    {mode === 'due' ? '🚨 Overdue' : mode}
                  </Button>
                ))}
              </div>
            ) : null}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  title={soundEnabled ? 'Chat audio alerts on' : 'Chat audio alerts muted'}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs">Team Chat Audio & Alerts</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    setSoundNotificationEnabled(next);
                    if (next) {
                      unlockAudio();
                      playInternalChatMessageSound();
                      requestDesktopNotificationPermission();
                      toast.success('Chat sound notifications enabled');
                    } else {
                      toast.info('Chat sound muted');
                    }
                  }}
                >
                  {soundEnabled ? <VolumeX className="h-4 w-4 mr-2" /> : <Volume2 className="h-4 w-4 mr-2" />}
                  {soundEnabled ? 'Mute chat sounds' : 'Enable chat sounds'}
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Test Sound Profiles
                </DropdownMenuLabel>

                <DropdownMenuItem
                  onClick={() => {
                    unlockAudio();
                    playInternalChatMessageSound();
                    toast.success('Playing Team Chat bell ping (D5 → A5)');
                  }}
                >
                  <Play className="h-4 w-4 mr-2 text-emerald-600 dark:text-emerald-400" />
                  Test Team Chat Ping
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={() => {
                    unlockAudio();
                    playReminderDueSound();
                    toast.success('Playing Due Reminder chime (C5 → E5 → G5)');
                  }}
                >
                  <Play className="h-4 w-4 mr-2 text-amber-500" />
                  Test Reminder Chime
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={() => {
                    unlockAudio();
                    playUrgentAlertSound();
                    toast.success('Playing Urgent Alert pulse');
                  }}
                >
                  <Play className="h-4 w-4 mr-2 text-rose-500" />
                  Test Urgent Alert
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    const perm = await requestDesktopNotificationPermission();
                    if (perm === 'granted') {
                      toast.success('Desktop push notifications active');
                    } else {
                      toast.info('Desktop notifications permission was not granted');
                    }
                  }}
                >
                  <Bell className="h-4 w-4 mr-2" />
                  Enable Desktop Alerts
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => {
                if (target.kind === 'bot') reloadReminders();
                else reloadMessages();
              }}
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </header>

        {/* Message Feed / Content Area */}
        <div
          ref={scrollViewportRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            isScrolledToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 bg-slate-50/40 dark:bg-slate-950/20"
        >
          {/* ================= BOT FEED VIEW ================= */}
          {target.kind === 'bot' && (
            <div className="max-w-3xl mx-auto space-y-3">
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-emerald-500/20 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                      Medikno Automated Reminders Stream
                    </h3>
                    <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                      Syncs with booking forms, consultation workflows, and front desk tasks.
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                  onClick={() => setReminderDialogState({ open: true })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Reminder
                </Button>
              </div>

              {reminders.length === 0 && (
                <div className="py-16 text-center text-muted-foreground">
                  <BellRing className="h-10 w-10 mx-auto mb-2 opacity-30 text-emerald-600" />
                  <p className="text-sm font-medium">No {reminderFilter} reminders found</p>
                  <p className="text-xs mt-1">All clear! New appointment reminders and clinic alerts will appear here.</p>
                </div>
              )}

              {reminders.map((r) => {
                const isOverdue = r.status === 'pending' && new Date(r.remind_at).getTime() <= Date.now();
                const isCompleted = r.status === 'done';
                const assigneeName = nameOfUser(r.assigned_to);
                const creatorName = nameOfUser(r.created_by);
                const taskLabel = REMINDER_TASK_LABELS[r.task_type as keyof typeof REMINDER_TASK_LABELS] || r.task_type;

                return (
                  <Card
                    key={r.id}
                    className={cn(
                      'p-4 transition-all border shadow-xs',
                      isOverdue
                        ? 'border-destructive/40 bg-destructive/5 dark:bg-destructive/10'
                        : isCompleted
                        ? 'border-slate-200 dark:border-slate-800 opacity-60 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant={isOverdue ? 'destructive' : isCompleted ? 'outline' : 'secondary'}
                            className="text-[10px] h-4 px-1.5"
                          >
                            {isCompleted ? '✓ Completed' : isOverdue ? '🚨 Overdue' : '⏰ Scheduled'}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-muted-foreground">
                            {taskLabel}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {format(new Date(r.remind_at), 'dd MMM yyyy, h:mm a')}
                          </span>
                        </div>

                        <p className={cn('text-sm leading-snug', isOverdue && 'font-semibold text-destructive')}>
                          {r.title}
                        </p>

                        {r.notes && (
                          <p className="text-xs text-muted-foreground bg-slate-50 dark:bg-slate-800/60 p-2 rounded-md whitespace-pre-wrap">
                            {r.notes}
                          </p>
                        )}

                        <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                          <span>
                            For: <strong className="text-foreground">{assigneeName}</strong>
                          </span>
                          <span>·</span>
                          <span>By: {creatorName}</span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-1.5 shrink-0 items-end">
                        {!isCompleted ? (
                          <>
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                              onClick={async () => {
                                await updateReminderStatus(r.id, 'done');
                                toast.success('Task marked completed');
                                reloadReminders();
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Done
                            </Button>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-6 px-1.5 text-[10px]"
                                onClick={async () => {
                                  await snoozeReminder(r.id, 60);
                                  toast.info('Snoozed 1 hour');
                                  reloadReminders();
                                }}
                              >
                                +1h
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-6 px-1.5 text-[10px]"
                                onClick={async () => {
                                  await snoozeReminder(r.id, 1440);
                                  toast.info('Snoozed to tomorrow');
                                  reloadReminders();
                                }}
                              >
                                +24h
                              </Button>
                            </div>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 text-[10px] text-muted-foreground"
                            onClick={async () => {
                              await updateReminderStatus(r.id, 'pending');
                              reloadReminders();
                            }}
                          >
                            Reopen
                          </Button>
                        )}

                        {r.patient_id && onNavigatePatient && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 text-[10px] text-primary gap-1 p-0 hover:bg-transparent hover:underline"
                            onClick={() => onNavigatePatient(r.patient_id!)}
                          >
                            <ExternalLink className="h-3 w-3" />
                            Open Patient
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* ================= CHAT MESSAGES VIEW ================= */}
          {target.kind !== 'bot' && (
            <div className="max-w-3xl mx-auto space-y-5">
              {loadingMessages && (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Loading chat history...
                </div>
              )}

              {!loadingMessages && messages.length === 0 && (
                <div className="py-16 text-center text-muted-foreground">
                  <div className="h-10 w-10 mx-auto mb-2 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-muted-foreground">
                    <Hash className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold">Start of conversation</p>
                  <p className="text-xs mt-1">
                    Send a message to {target.kind === 'channel' ? `#${target.label}` : target.member.fullName}.
                  </p>
                </div>
              )}

              {groupedMessages.map((group) => (
                <div key={group.dateLabel} className="space-y-3">
                  {/* Date divider */}
                  <div className="flex items-center justify-center my-4">
                    <span className="px-3 py-1 text-[10px] font-semibold tracking-wide uppercase bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-full shadow-2xs">
                      {group.dateLabel}
                    </span>
                  </div>

                  {group.items.map((m) => {
                    const isMe = m.sender_id === currentUserId;
                    const msgBody = m.body || '';
                    const isUrgentMsg = m.isUrgent || msgBody.startsWith('[URGENT]');
                    const cleanBody = isUrgentMsg && msgBody.startsWith('[URGENT]') ? msgBody.replace('[URGENT]', '').trim() : msgBody;
                    const senderName = nameOfUser(m.sender_id);
                    const senderRole = roleOfUser(m.sender_id);
                    const timeStr = format(new Date(m.created_at), 'h:mm a');

                    return (
                      <div
                        key={m.id}
                        className={cn(
                          'flex items-end gap-2',
                          isMe ? 'justify-end' : 'justify-start'
                        )}
                      >
                        {!isMe && (
                          <Avatar className="h-7 w-7 text-[10px] font-semibold shrink-0 mb-1">
                            <AvatarFallback className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                              {getInitials(senderName)}
                            </AvatarFallback>
                          </Avatar>
                        )}

                        <div
                          className={cn(
                            'relative max-w-[82%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 shadow-xs transition-all',
                            isMe
                              ? isUrgentMsg
                                ? 'bg-gradient-to-r from-rose-600 to-rose-700 text-white rounded-br-xs'
                                : 'bg-emerald-600 dark:bg-emerald-700 text-white rounded-br-xs'
                              : isUrgentMsg
                              ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-400/50 text-foreground rounded-bl-xs'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-foreground rounded-bl-xs'
                          )}
                        >
                          {/* Sender title on incoming messages */}
                          {!isMe && (
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="text-[11px] font-bold text-foreground">
                                {senderName}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-muted-foreground font-normal">
                                {senderRole}
                              </span>
                            </div>
                          )}

                          {isUrgentMsg && (
                            <div
                              className={cn(
                                'flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider mb-1',
                                isMe ? 'text-rose-100' : 'text-rose-600 dark:text-rose-400'
                              )}
                            >
                              <Flame className="h-3 w-3" />
                              Urgent Clinical Alert
                            </div>
                          )}

                          {/* Message Body */}
                          <p className="text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {cleanBody}
                          </p>

                          {/* Message Footer */}
                          <div
                            className={cn(
                              'flex items-center justify-end gap-1 text-[10px] mt-1',
                              isMe ? 'text-emerald-100/80' : 'text-muted-foreground'
                            )}
                          >
                            <span>{timeStr}</span>
                            {isMe && <CheckCheck className="h-3 w-3 inline text-white/80" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chat Input Bar (hidden in Bot view) */}
        {target.kind !== 'bot' && (
          <footer className="p-3 border-t border-border bg-white dark:bg-slate-900 shrink-0">
            <form onSubmit={handleSend} className="max-w-3xl mx-auto flex flex-col gap-2">
              {isUrgent && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-300">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Flame className="h-3.5 w-3.5" />
                    Urgent message mode activated
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsUrgent(false)}
                    className="text-[11px] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={isUrgent ? 'destructive' : 'ghost'}
                  size="icon"
                  className={cn(
                    'h-9 w-9 shrink-0',
                    !isUrgent && 'text-muted-foreground hover:text-foreground'
                  )}
                  onClick={() => setIsUrgent(!isUrgent)}
                  title="Toggle urgent clinical escalation"
                >
                  <Flame className="h-4 w-4" />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={() =>
                    setReminderDialogState({
                      open: true,
                      defaultAssignedTo: target.kind === 'dm' ? target.member.userId : undefined,
                    })
                  }
                  title="Schedule a task for this conversation"
                >
                  <BellRing className="h-4 w-4" />
                </Button>

                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    target.kind === 'channel'
                      ? `Message #${target.label}...`
                      : `Message ${target.member.fullName}...`
                  }
                  maxLength={4000}
                  className="h-10 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus-visible:ring-emerald-500"
                />

                <Button
                  type="submit"
                  size="icon"
                  disabled={!text.trim()}
                  className="h-10 w-10 shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </footer>
        )}
      </section>

      {/* Task / Reminder Scheduling Modal */}
      {clinicId && currentUserId && (
        <CreateReminderDialog
          open={reminderDialogState.open}
          onOpenChange={(open) => setReminderDialogState({ open })}
          clinicId={clinicId}
          members={members}
          currentUserId={currentUserId}
          defaultAssignedTo={reminderDialogState.defaultAssignedTo}
          onCreated={() => {
            reloadReminders();
          }}
        />
      )}
    </Card>
  );
}
