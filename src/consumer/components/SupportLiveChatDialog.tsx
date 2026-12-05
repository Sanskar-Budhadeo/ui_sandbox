import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Loader2,
  Trash2,
  Mail,
  Phone,
  Bug,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { ReportProblemDialog } from '@/consumer/components/ReportProblemDialog';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  action?: 'report_problem' | 'human_support' | null;
  timestamp: number;
}

interface SupportLiveChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const QUICK_REPLIES = [
  'How do I cancel my subscription?',
  'Why is my scan not processing?',
  'How do I download an invoice?',
  'How do I reset my password?',
];

export const SupportLiveChatDialog: React.FC<SupportLiveChatDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const { user } = useAuth();
  const firstName: string | undefined =
    (user?.user_metadata as any)?.first_name ||
    (user?.user_metadata as any)?.full_name?.split(' ')?.[0] ||
    undefined;

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Greeting on first open
  useEffect(() => {
    if (!open) return;
    if (messages.length === 0) {
      setMessages([
        {
          role: 'assistant',
          content:
            (firstName ? `Hi ${firstName}! ` : 'Hi! ') +
            "I'm **Medikno Support**. Ask me anything about your account, scans, plans, or appointments — or pick a quick question below.",
          timestamp: Date.now(),
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, [messages, isLoading]);

  const sendMessage = async (content: string) => {
    const text = content.trim();
    if (!text || isLoading) return;

    const userMsg: Message = { role: 'user', content: text, timestamp: Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('support-chat', {
        body: {
          messages: next.map((m) => ({ role: m.role, content: m.content })),
          userName: firstName,
          pageUrl: typeof window !== 'undefined' ? window.location.pathname : undefined,
        },
      });

      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: (data as any)?.content ?? "Sorry, I couldn't process that.",
          action: (data as any)?.action ?? null,
          timestamp: Date.now(),
        },
      ]);
    } catch (err: any) {
      console.error('[SupportLiveChat] error:', err);
      const msg =
        err?.message ||
        'Could not reach support right now. Please try again or email support@example.com.';
      toast({ title: 'Live chat issue', description: msg, variant: 'destructive' });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            "I couldn't reach the assistant just now. You can email **support@example.com** or tap **Report a problem** below.",
          action: 'report_problem',
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const showQuickReplies = messages.filter((m) => m.role === 'user').length === 0;

  if (!open) return null;

  return (
    <>
      <AnimatePresence>
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-sheet bg-foreground/40 backdrop-blur-sm"
          onClick={() => onOpenChange(false)}
        />
        <motion.div
          key="panel"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ type: 'spring', damping: 24, stiffness: 240 }}
          className="fixed z-sheet inset-x-0 bottom-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[420px] sm:h-[640px] h-[90vh] flex flex-col bg-card border border-border rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
            <div className="relative h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-scoring-excellent border-2 border-card" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-foreground">Medikno Support</div>
              <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
                AI assistant · online
              </div>
            </div>
            {messages.length > 1 && (
              <Button aria-label="Clear conversation"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground"
                onClick={handleClear}
                title="Clear conversation"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 min-h-0">
            <div ref={scrollRef} className="px-4 py-4 space-y-3">
              {messages.map((m, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-md'
                        : 'bg-muted text-foreground rounded-bl-md'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <div className="prose prose-sm max-w-none dark:prose-invert prose-p:my-1 prose-ol:my-1 prose-ul:my-1 prose-li:my-0">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    )}
                  </div>
                </motion.div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Typing…</span>
                  </div>
                </div>
              )}

              {/* Escalation CTA */}
              {!isLoading && lastAssistant?.action === 'report_problem' && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-border bg-card p-3 flex items-center gap-3"
                >
                  <div className="h-9 w-9 rounded-xl bg-scoring-poor/10 text-scoring-poor flex items-center justify-center shrink-0">
                    <Bug className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-foreground">
                      Need a human to look at this?
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      File a bug report with screenshots and device info.
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      setReportOpen(true);
                    }}
                  >
                    Report
                  </Button>
                </motion.div>
              )}

              {!isLoading && lastAssistant?.action === 'human_support' && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-border bg-card p-3 space-y-2"
                >
                  <div className="text-xs font-medium text-foreground">Talk to a human</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => (window.location.href = 'mailto:support@example.com')}
                    >
                      <Mail className="h-3.5 w-3.5 mr-1.5" />
                      Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => (window.location.href = 'tel:+919000000000')}
                    >
                      <Phone className="h-3.5 w-3.5 mr-1.5" />
                      Call
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* Quick replies */}
              {showQuickReplies && !isLoading && (
                <div className="pt-1 flex flex-wrap gap-2">
                  {QUICK_REPLIES.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      className="text-xs rounded-full border border-border bg-background hover:bg-muted px-3 py-1.5 text-foreground transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="border-t border-border bg-card p-3">
            <div className="flex items-end gap-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your question…"
                rows={1}
                disabled={isLoading}
                className="flex-1 min-h-[40px] max-h-32 resize-none text-sm"
              />
              <Button
                size="icon"
                onClick={() => sendMessage(input)}
                disabled={isLoading || !input.trim()}
                className="h-10 w-10 shrink-0"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <div className="text-[10px] text-muted-foreground mt-1.5 text-center">
              AI replies may be inaccurate. For urgent issues, email support@example.com.
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <ReportProblemDialog open={reportOpen} onOpenChange={setReportOpen} />
    </>
  );
};

export default SupportLiveChatDialog;
