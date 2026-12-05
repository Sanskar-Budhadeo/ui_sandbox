import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  Search,
  Send,
  Paperclip,
  Phone,
  Calendar,
  CreditCard,
  FileText,
  Check,
  CheckCheck,
  Clock,
  Sparkles,
  ShieldCheck,
  User,
  AlertCircle,
  ChevronRight,
  RefreshCw,
  Filter,
  MoreVertical,
  ExternalLink,
  ChevronDown,
  Info,
  CheckCircle2,
  Stethoscope
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { expandDotPhrase } from '@/hooks/useDotPhrases';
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

export interface WhatsAppMessage {
  id: string;
  sender: 'clinic' | 'patient';
  text: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
  isTemplate?: boolean;
  templateType?: 'appointment_confirmation' | 'payment_request' | 'post_care' | 'general';
  actions?: { label: string; action: string }[];
}

export interface WhatsAppConversation {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  avatar?: string;
  unreadCount: number;
  lastMessage: string;
  lastMessageTime: string;
  category: 'appointment' | 'inquiry' | 'payment' | 'post_care';
  priority: 'normal' | 'urgent';
  upcomingAppointment?: {
    date: string;
    time: string;
    doctor: string;
    procedure: string;
  };
  balanceDue?: number;
  membershipTier?: string;
  messages: WhatsAppMessage[];
}

const INITIAL_CONVERSATIONS: WhatsAppConversation[] = [
  {
    id: 'conv-1',
    patientId: 'pat-101',
    patientName: 'Pooja Hegde',
    phone: '+91 90000 00016',
    unreadCount: 2,
    lastMessage: 'Can I apply sunscreen immediately after the chemical peel?',
    lastMessageTime: '10:42 AM',
    category: 'post_care',
    priority: 'urgent',
    membershipTier: 'Gold VIP',
    balanceDue: 0,
    upcomingAppointment: {
      date: '28 Sep 2026',
      time: '11:00 AM',
      doctor: 'Dr. Alex M.',
      procedure: 'Post-Peel Review & LED Phototherapy',
    },
    messages: [
      {
        id: 'm-1',
        sender: 'clinic',
        text: 'Dear Pooja, thank you for visiting Aurora Clinic today for your Advanced Glycolic Clarifying Peel. Below are your post-care instructions.',
        timestamp: '10:15 AM',
        status: 'read',
        isTemplate: true,
        templateType: 'post_care',
        actions: [{ label: 'View Post-Care Care Sheet', action: 'view_sheet' }],
      },
      {
        id: 'm-2',
        sender: 'patient',
        text: 'Thank you doctor! My skin feels slightly warm.',
        timestamp: '10:30 AM',
        status: 'read',
      },
      {
        id: 'm-3',
        sender: 'patient',
        text: 'Can I apply sunscreen immediately after the chemical peel?',
        timestamp: '10:42 AM',
        status: 'read',
      },
    ],
  },
  {
    id: 'conv-2',
    patientId: 'pat-102',
    patientName: 'Vikram Malhotra',
    phone: '+91 90000 00017',
    unreadCount: 1,
    lastMessage: 'I would like to confirm my botox session for tomorrow.',
    lastMessageTime: '09:15 AM',
    category: 'appointment',
    priority: 'normal',
    membershipTier: 'Platinum Club',
    balanceDue: 4500,
    upcomingAppointment: {
      date: 'Tomorrow, 22 Sep',
      time: '04:30 PM',
      doctor: 'Dr. Rohan V.',
      procedure: 'Botox Forehead & Glabella (32 Units)',
    },
    messages: [
      {
        id: 'vm-1',
        sender: 'clinic',
        text: 'Hello Vikram, this is a reminder for your upcoming Botox consultation with Dr. Rohan tomorrow at 4:30 PM at Bandra West Clinic.',
        timestamp: 'Yesterday',
        status: 'read',
        isTemplate: true,
        templateType: 'appointment_confirmation',
        actions: [
          { label: 'Confirm Appointment', action: 'confirm' },
          { label: 'Reschedule', action: 'reschedule' },
        ],
      },
      {
        id: 'vm-2',
        sender: 'patient',
        text: 'I would like to confirm my botox session for tomorrow.',
        timestamp: '09:15 AM',
        status: 'read',
      },
    ],
  },
  {
    id: 'conv-3',
    patientId: 'pat-103',
    patientName: 'Sneha Rao',
    phone: '+91 90000 00018',
    unreadCount: 0,
    lastMessage: 'Payment received! Receipt #REC-8842 sent.',
    lastMessageTime: 'Yesterday',
    category: 'payment',
    priority: 'normal',
    balanceDue: 0,
    messages: [
      {
        id: 'sr-1',
        sender: 'clinic',
        text: 'Payment request for HydraFacial MD & Derma Infusion: ₹6,500. Click to pay securely via UPI/Card.',
        timestamp: 'Yesterday, 3:20 PM',
        status: 'read',
        isTemplate: true,
        templateType: 'payment_request',
        actions: [{ label: 'Pay ₹6,500 Now', action: 'pay' }],
      },
      {
        id: 'sr-2',
        sender: 'clinic',
        text: 'Payment received! Receipt #REC-8842 sent.',
        timestamp: 'Yesterday, 3:25 PM',
        status: 'read',
      },
    ],
  },
  {
    id: 'conv-4',
    patientId: 'pat-104',
    patientName: 'Aditya Verma',
    phone: '+91 90000 00019',
    unreadCount: 0,
    lastMessage: 'Do you offer laser hair reduction for beard shaping?',
    lastMessageTime: '2 days ago',
    category: 'inquiry',
    priority: 'normal',
    balanceDue: 0,
    messages: [
      {
        id: 'av-1',
        sender: 'patient',
        text: 'Hi, do you offer laser hair reduction for beard shaping?',
        timestamp: '2 days ago',
        status: 'read',
      },
      {
        id: 'av-2',
        sender: 'clinic',
        text: 'Hi Aditya, yes! We utilize the US-FDA approved Candela GentleMax Pro Plus dual-wavelength laser for precision beard shaping. Would you like a complimentary doctor consultation this Thursday?',
        timestamp: '2 days ago',
        status: 'read',
      },
    ],
  },
];

export const WhatsAppInbox: React.FC = () => {
  const navigate = useNavigate();
  const { staffProfile } = useStaffAuth();
  const { dial, callState } = useWhatsAppVoip();
  const [conversations, setConversations] = useState<WhatsAppConversation[]>(INITIAL_CONVERSATIONS);
  const [activeConvId, setActiveConvId] = useState<string>('conv-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [replyText, setReplyText] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef<boolean>(true);
  const prevActiveConvIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const prevLastMsgIdRef = useRef<string | null>(null);

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 30;
  };

  const scrollToBottom = useCallback((smooth = false) => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeConvId) || conversations[0];
  }, [conversations, activeConvId]);

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      const matchesSearch =
        c.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery) ||
        c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      if (filterCategory === 'all') return true;
      if (filterCategory === 'unread') return c.unreadCount > 0;
      return c.category === filterCategory;
    });
  }, [conversations, searchQuery, filterCategory]);

  useEffect(() => {
    if (!activeConvId) return;
    const currentMsgs = activeConversation?.messages || [];

    // 1. Switched conversation: reset tracking and instant scroll to bottom
    if (activeConvId !== prevActiveConvIdRef.current) {
      prevActiveConvIdRef.current = activeConvId;
      prevMsgCountRef.current = currentMsgs.length;
      prevLastMsgIdRef.current = currentMsgs.length > 0 ? currentMsgs[currentMsgs.length - 1]?.id : null;
      isAtBottomRef.current = true;
      if (currentMsgs.length > 0) {
        scrollToBottom(false);
      }
      return;
    }

    // 2. Initial load for the selected conversation: instant scroll to bottom
    if (prevMsgCountRef.current === 0 && currentMsgs.length > 0) {
      prevMsgCountRef.current = currentMsgs.length;
      prevLastMsgIdRef.current = currentMsgs[currentMsgs.length - 1]?.id;
      isAtBottomRef.current = true;
      scrollToBottom(false);
      return;
    }

    // 3. Detect if a truly new message arrived
    const currentLastMsgId = currentMsgs.length > 0 ? currentMsgs[currentMsgs.length - 1]?.id : null;
    const hasNewMessage = currentMsgs.length > prevMsgCountRef.current || (currentLastMsgId && currentLastMsgId !== prevLastMsgIdRef.current);

    prevMsgCountRef.current = currentMsgs.length;
    prevLastMsgIdRef.current = currentLastMsgId;

    // 4. ONLY scroll if a NEW message arrived AND the user is actively reading at the bottom
    // If user scrolled up to read history, NEVER scroll down!
    if (hasNewMessage && isAtBottomRef.current) {
      scrollToBottom(true);
    }
  }, [activeConversation?.messages, activeConvId, scrollToBottom]);

  const handleSendMessage = () => {
    if (!replyText.trim()) return;

    // Check for dot phrase expansion
    const { newText } = expandDotPhrase(replyText);

    const newMsg: WhatsAppMessage = {
      id: `msg-${Date.now()}`,
      sender: 'clinic',
      text: newText,
      timestamp: 'Just now',
      status: 'sent',
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === activeConvId) {
          return {
            ...c,
            lastMessage: newText,
            lastMessageTime: 'Just now',
            unreadCount: 0,
            messages: [...c.messages, newMsg],
          };
        }
        return c;
      })
    );

    setReplyText('');
    toast.success('Message dispatched via WhatsApp Business API');

    // Simulate delivery checkmark transition
    setTimeout(() => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id === activeConvId) {
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === newMsg.id ? { ...m, status: 'delivered' } : m
              ),
            };
          }
          return c;
        })
      );
    }, 1200);
  };

  const handleSendTemplate = (
    type: 'appointment_confirmation' | 'payment_request' | 'post_care',
    templateName: string
  ) => {
    let content = '';
    let actions: { label: string; action: string }[] = [];

    if (type === 'appointment_confirmation') {
      content = `Appointment Confirmation: Your consultation with ${activeConversation.upcomingAppointment?.doctor || 'Dr. Alex M.'} is scheduled for ${activeConversation.upcomingAppointment?.date || 'tomorrow'} at ${activeConversation.upcomingAppointment?.time || '11:00 AM'}. Location: Aurora Aesthetic Clinic.`;
      actions = [
        { label: 'Confirm Attendance', action: 'confirm' },
        { label: 'Request Reschedule', action: 'reschedule' },
        { label: 'Get Driving Directions', action: 'directions' },
      ];
    } else if (type === 'payment_request') {
      const amt = activeConversation.balanceDue || 4500;
      content = `Payment Request: Invoice for your treatment session at Aurora Clinic is ready (Amount: ₹${amt.toLocaleString()}). Please complete payment using the link below.`;
      actions = [{ label: `Pay ₹${amt.toLocaleString()} via UPI / Card`, action: 'pay' }];
    } else if (type === 'post_care') {
      content = `Post-Treatment Care Reminder: Please keep treated areas hydrated, avoid direct sunlight, apply prescribed sunscreen every 3 hours, and refrain from hot saunas for 48 hours.`;
      actions = [{ label: 'Download Detailed Post-Care PDF', action: 'pdf' }];
    }

    const newMsg: WhatsAppMessage = {
      id: `tmpl-${Date.now()}`,
      sender: 'clinic',
      text: content,
      timestamp: 'Just now',
      status: 'delivered',
      isTemplate: true,
      templateType: type,
      actions,
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === activeConvId) {
          return {
            ...c,
            lastMessage: `[Template: ${templateName}]`,
            lastMessageTime: 'Just now',
            messages: [...c.messages, newMsg],
          };
        }
        return c;
      })
    );

    toast.success(`Meta WhatsApp Template "${templateName}" sent`);
  };

  const [inboxTab, setInboxTab] = useState<'live' | 'templates'>('live');

  return (
    <div className="flex flex-col h-[calc(100dvh-4.5rem)] min-h-[480px] bg-background">
      {/* Top Banner */}
      <div className="h-14 border-b px-6 flex items-center justify-between bg-card shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-[#00a884]/10 flex items-center justify-center text-[#00a884]">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-semibold text-sm sm:text-base">WhatsApp Communication Center</h1>
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Green-API WhatsApp Connected
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground hidden sm:block">
              Two-way live patient chats, AI bot triage, instant replies & browser WhatsApp calls
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-muted p-0.5 rounded-xl flex items-center text-xs">
            <button
              onClick={() => setInboxTab('live')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${inboxTab === 'live'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Live WhatsApp Chats
            </button>
            <button
              onClick={() => setInboxTab('templates')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${inboxTab === 'templates'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              Meta Templates & Prototypes
            </button>
          </div>
        </div>
      </div>

      {inboxTab === 'live' ? (
        <div className="flex-1 min-h-0 p-3 overflow-hidden bg-background">
          {staffProfile?.clinic_id ? (
            <ClinicBotInbox clinicId={staffProfile.clinic_id} />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
              Please log in as an active clinic staff member to access WhatsApp chats.
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Pane 1: Conversations List */}
          <div className="w-80 sm:w-96 min-h-0 border-r flex flex-col bg-card shrink-0">
            <div className="p-3 border-b space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patient or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9 text-xs"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'appointment', label: 'Bookings' },
                  { id: 'post_care', label: 'Post-Care' },
                  { id: 'payment', label: 'Billing' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterCategory(f.id)}
                    className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-colors ${filterCategory === f.id
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                      }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto divide-y">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  No matching conversations found.
                </div>
              ) : (
                filteredConversations.map((c) => {
                  const isActive = c.id === activeConvId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveConvId(c.id);
                        setConversations((prev) =>
                          prev.map((item) => (item.id === c.id ? { ...item, unreadCount: 0 } : item))
                        );
                      }}
                      className={`p-3.5 cursor-pointer transition-all flex items-start gap-3 hover:bg-muted/40 ${isActive ? 'bg-muted/80 border-l-4 border-l-emerald-500' : ''
                        }`}
                    >
                      <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium shrink-0 text-sm">
                        {c.patientName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="font-semibold text-sm truncate text-foreground">
                            {c.patientName}
                          </span>
                          <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                            {c.lastMessageTime}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mb-1">{c.lastMessage}</p>
                        <div className="flex items-center gap-1.5">
                          {c.membershipTier && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              {c.membershipTier}
                            </Badge>
                          )}
                          {c.unreadCount > 0 && (
                            <Badge className="text-[10px] px-1.5 py-0 h-4 bg-emerald-500 text-white ml-auto">
                              {c.unreadCount} new
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pane 2: Message Stream */}
          <div className="flex-1 min-h-0 min-w-0 flex flex-col bg-muted/20">
            {/* Active Conversation Header */}
            <div className="h-14 border-b px-6 flex items-center justify-between bg-card shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs">
                  {activeConversation.patientName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-sm">{activeConversation.patientName}</h2>
                    <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                      {activeConversation.phone}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {activeConversation.upcomingAppointment
                      ? `Upcoming: ${activeConversation.upcomingAppointment.procedure} (${activeConversation.upcomingAppointment.date})`
                      : 'Verified Patient WhatsApp Channel'}
                  </p>
                </div>
              </div>

              {/* Quick Templates Trigger */}
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      <span>Send WhatsApp Template</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72">
                    <DropdownMenuLabel className="text-xs">Pre-Approved Meta Templates</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => handleSendTemplate('appointment_confirmation', 'Apt Confirmation w/ Buttons')}
                      className="flex flex-col items-start gap-1 py-2 cursor-pointer"
                    >
                      <div className="font-medium text-xs flex items-center gap-1 text-primary">
                        <Calendar className="h-3.5 w-3.5" /> Appointment Confirmation
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Includes interactive [Confirm] & [Reschedule] buttons
                      </span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleSendTemplate('payment_request', 'Instant Text-to-Pay Link')}
                      className="flex flex-col items-start gap-1 py-2 cursor-pointer"
                    >
                      <div className="font-medium text-xs flex items-center gap-1 text-emerald-600">
                        <CreditCard className="h-3.5 w-3.5" /> Text-to-Pay Payment Link
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        One-click Razorpay / UPI payment request card
                      </span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleSendTemplate('post_care', 'Post-Treatment Protocol')}
                      className="flex flex-col items-start gap-1 py-2 cursor-pointer"
                    >
                      <div className="font-medium text-xs flex items-center gap-1 text-amber-600">
                        <FileText className="h-3.5 w-3.5" /> Post-Care Instructions
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Immediate aftercare rules & precautions
                      </span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  variant="ghost"
                  size="icon"
                  disabled={callState !== 'idle'}
                  className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
                  onClick={() => {
                    if (!isDevEnvironment) {
                      toast.info('WhatsApp calling will be available soon');
                      return;
                    }
                    if (callState !== 'idle') {
                      toast.info('A call is already in progress');
                      return;
                    }
                    if (activeConversation?.phone) {
                      dial(activeConversation.phone, activeConversation.patientName || undefined).catch(() => { });
                    }
                  }}
                  title={callState !== 'idle' ? "Call in progress" : isDevEnvironment ? "Call on WhatsApp" : "WhatsApp calling will be available soon"}
                >
                  <Phone className="h-4 w-4" />
                </Button>
              </div>
            </div>

          {/* Chat Messages */}
          <div 
            ref={messagesContainerRef} 
            onScroll={handleScroll} 
            onWheel={(e) => {
              if (e.deltaY < 0) {
                isAtBottomRef.current = false;
              }
            }}
            onTouchMove={handleScroll}
            className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4"
          >
            <div className="flex justify-center">
              <span className="text-[11px] bg-muted/80 text-muted-foreground px-3 py-1 rounded-full flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-500" /> End-to-end encrypted official WhatsApp conversation
              </span>
            </div>

              {activeConversation.messages.map((msg) => {
                const isClinic = msg.sender === 'clinic';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isClinic ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-sm ${isClinic
                        ? 'bg-emerald-600 text-white rounded-tr-none'
                        : 'bg-card text-foreground border rounded-tl-none'
                        }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                      {/* Interactive Template Buttons */}
                      {msg.isTemplate && msg.actions && msg.actions.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-white/20 space-y-1.5">
                          {msg.actions.map((act, idx) => (
                            <div
                              key={idx}
                              className="bg-white/10 hover:bg-white/20 text-center py-1.5 px-3 rounded text-xs font-semibold cursor-pointer transition-colors"
                              onClick={() => toast.info(`Action '${act.label}' triggered`)}
                            >
                              {act.label}
                            </div>
                          ))}
                        </div>
                      )}

                      <div
                        className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${isClinic ? 'text-emerald-100' : 'text-muted-foreground'
                          }`}
                      >
                        <span>{msg.timestamp}</span>
                        {isClinic && (
                          <span>
                            {msg.status === 'read' ? (
                              <CheckCheck className="h-3 w-3 text-sky-200" />
                            ) : msg.status === 'delivered' ? (
                              <CheckCheck className="h-3 w-3 opacity-80" />
                            ) : (
                              <Check className="h-3 w-3 opacity-60" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>

            {/* Quick Macro Suggestions */}
            <div className="px-4 py-1.5 bg-card/60 border-t flex items-center gap-2 overflow-x-auto text-[11px] text-muted-foreground">
              <span className="font-medium shrink-0 flex items-center gap-1 text-primary">
                <Sparkles className="h-3 w-3" /> DOT Macros:
              </span>
              <button
                onClick={() => setReplyText((prev) => prev + ' .postpeel ')}
                className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 shrink-0 font-mono text-xs"
              >
                .postpeel
              </button>
              <button
                onClick={() => setReplyText((prev) => prev + ' .botoxconsent ')}
                className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 shrink-0 font-mono text-xs"
              >
                .botoxconsent
              </button>
              <button
                onClick={() => setReplyText((prev) => prev + ' .acnecare ')}
                className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 shrink-0 font-mono text-xs"
              >
                .acnecare
              </button>
              <button
                onClick={() => setReplyText((prev) => prev + ' .sunscreen ')}
                className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 shrink-0 font-mono text-xs"
              >
                .sunscreen
              </button>
            </div>

            {/* Message Input Box */}
            <div className="p-3 border-t bg-card flex items-end gap-2 shrink-0">
              <Textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type WhatsApp message or enter .macro (e.g. .postpeel, .sunscreen)..."
                rows={2}
                className="resize-none text-xs sm:text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
              />
              <Button
                onClick={handleSendMessage}
                size="icon"
                className="h-10 w-10 shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Pane 3: Patient Context Sidebar */}
          <div className="w-80 border-l bg-card hidden xl:flex flex-col p-4 overflow-y-auto space-y-4 shrink-0">
            <div className="text-center pb-3 border-b">
              <div className="h-16 w-16 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center font-bold text-lg mb-2">
                {activeConversation.patientName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </div>
              <h3 className="font-semibold text-base">{activeConversation.patientName}</h3>
              <p className="text-xs text-muted-foreground">{activeConversation.phone}</p>
              {activeConversation.membershipTier && (
                <Badge className="mt-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs">
                  {activeConversation.membershipTier}
                </Badge>
              )}
            </div>

            {/* Upcoming Appointment Widget */}
            <Card className="p-3 bg-muted/40 border space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-primary" /> Next Appointment
                </span>
                <Badge variant="outline" className="text-[10px]">Confirmed</Badge>
              </div>
              {activeConversation.upcomingAppointment ? (
                <div className="text-xs space-y-1">
                  <p className="font-medium text-foreground">
                    {activeConversation.upcomingAppointment.procedure}
                  </p>
                  <p className="text-muted-foreground">
                    {activeConversation.upcomingAppointment.date} at {activeConversation.upcomingAppointment.time}
                  </p>
                  <p className="text-muted-foreground flex items-center gap-1">
                    <Stethoscope className="h-3 w-3 text-primary" />
                    {activeConversation.upcomingAppointment.doctor}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No upcoming booking.</p>
              )}
            </Card>

            {/* Financials & Balance */}
            <Card className="p-3 bg-muted/40 border space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-emerald-600" /> Account Balance
                </span>
                <span
                  className={`text-xs font-bold ${(activeConversation.balanceDue || 0) > 0 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                >
                  ₹{(activeConversation.balanceDue || 0).toLocaleString()} Due
                </span>
              </div>
              {(activeConversation.balanceDue || 0) > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs h-7 border-emerald-500/40 text-emerald-600 hover:bg-emerald-50"
                  onClick={() => handleSendTemplate('payment_request', 'Instant Text-to-Pay')}
                >
                  Send WhatsApp Payment Link
                </Button>
              )}
            </Card>

            {/* Quick Shortcuts */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium text-muted-foreground">Quick Actions</p>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs h-8"
                onClick={() => navigate(`/doctor/case-sheet/${activeConversation.patientId}`)}
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-primary" /> Open DermaSheet
                </span>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs h-8"
                onClick={() => navigate(`/staff/billing`)}
              >
                <span className="flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-emerald-600" /> Open Billing Station
                </span>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-between text-xs h-8"
                onClick={() => navigate(`/staff/calendar`)}
              >
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" /> Book / Reschedule
                </span>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WhatsAppInbox;
