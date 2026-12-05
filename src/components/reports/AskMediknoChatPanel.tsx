import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  MessageCircle,
  Send,
  Loader2,
  ExternalLink,
  Sparkles,
  User,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export type AskMediknoCategory =
  | "medicine"
  | "cosmetic"
  | "skin"
  | "hair"
  | "hair_product";

export interface AskMediknoChatPanelProps {
  productName: string;
  category: AskMediknoCategory;
  medicineAnalysisId?: string;
  cosmeticAnalysisId?: string;
  skinAnalysisId?: string;
  hairAnalysisId?: string;
  /** Optional trigger — falls back to a default outlined button. */
  trigger?: React.ReactNode;
  /** Render only an icon in the default trigger. */
  iconOnly?: boolean;
}

interface Citation {
  title: string;
  uri: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  streaming?: boolean;
}

const QUICK_QUESTIONS: Record<AskMediknoCategory, string[]> = {
  medicine: [
    "What are the common side effects?",
    "Can I take this with food?",
    "What drug interactions should I know about?",
    "Are there generic alternatives?",
  ],
  cosmetic: [
    "Is this safe for sensitive skin?",
    "How often should I use this?",
    "Which ingredients should I avoid mixing with this?",
    "Can I use this during pregnancy?",
  ],
  hair_product: [
    "Is this good for my hair type?",
    "How often should I use it?",
    "Any known allergens?",
    "Can I combine it with other treatments?",
  ],
  skin: [
    "What's driving my top concerns?",
    "Which ingredients should I add to my routine?",
    "How can I improve my hydration?",
    "How can I reduce signs of aging?",
  ],
  hair: [
    "What's causing my hair damage?",
    "How can I improve my scalp health?",
    "Which treatments would help most?",
    "How do I reduce breakage?",
  ],
};

function newId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const AskMediknoChatPanel: React.FC<AskMediknoChatPanelProps> = ({
  productName,
  category,
  medicineAnalysisId,
  cosmeticAnalysisId,
  skinAnalysisId,
  hairAnalysisId,
  trigger,
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { toast } = useToast();

  // Auto-scroll to bottom as messages/streams update.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Cancel in-flight stream when panel closes.
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setIsStreaming(false);
    }
  }, [open]);

  const send = useCallback(
    async (questionRaw: string) => {
      const question = questionRaw.trim();
      if (!question || isStreaming) return;

      const userMsg: ChatMessage = {
        id: newId(),
        role: "user",
        content: question,
      };
      const assistantId = newId();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        streaming: true,
      };

      const history = [...messages, userMsg];
      setMessages([...history, assistantMsg]);
      setInput("");
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const { data } = await supabase.functions.invoke('ask-medikno', {
          body: {
            productName,
            category,
            medicineAnalysisId,
            cosmeticAnalysisId,
            skinAnalysisId,
            hairAnalysisId,
            messages: history.map(({ role, content }) => ({ role, content })),
          },
        });
        const replyText =
          (data as any)?.reply ||
          (data as any)?.message ||
          'Offline sandbox mode: no live AI backend is connected.';
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: replyText, streaming: false } : m)),
        );
      } catch (err: any) {
        if (err?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, streaming: false } : m,
            ),
          );
        } else {
          console.error("Ask Medikno chat failed:", err);
          toast({
            title: "Ask Medikno unavailable",
            description:
              err instanceof Error
                ? err.message
                : "Could not reach the assistant. Please try again.",
            variant: "destructive",
          });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    streaming: false,
                    content:
                      m.content ||
                      "I couldn't reach the assistant just now. Please try again in a moment.",
                  }
                : m,
            ),
          );
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [
      messages,
      isStreaming,
      productName,
      category,
      medicineAnalysisId,
      cosmeticAnalysisId,
      skinAnalysisId,
      hairAnalysisId,
      toast,
    ],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const quickQuestions = QUICK_QUESTIONS[category] || QUICK_QUESTIONS.skin;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm" className={iconOnly ? "px-2.5" : ""}>
            <MessageCircle className="h-4 w-4" />
            {!iconOnly && <span className="ml-2">Ask Medikno</span>}
          </Button>
        )}
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md md:max-w-lg p-0 flex flex-col"
      >
        <SheetHeader className="px-4 py-3 border-b bg-card">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Ask Medikno
          </SheetTitle>
          <SheetDescription className="truncate text-xs">
            Grounded in <span className="font-medium">{productName}</span>
          </SheetDescription>
        </SheetHeader>

        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4 bg-background"
        >
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Ask a question about this report. Answers use the report context
                and may include cited web sources.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickQuestions.map((q) => (
                  <Button
                    key={q}
                    variant="outline"
                    size="sm"
                    className="h-auto py-1.5 px-2.5 text-xs whitespace-normal text-left"
                    onClick={() => void send(q)}
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex gap-2",
                m.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              {m.role === "assistant" && (
                <div className="mt-0.5 h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-muted text-foreground rounded-bl-sm",
                )}
              >
                {m.role === "assistant" ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5">
                    {m.content ? (
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    ) : m.streaming ? (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Thinking…
                      </span>
                    ) : null}
                    {m.streaming && m.content && (
                      <span className="inline-block w-1.5 h-3.5 align-middle bg-foreground/60 ml-0.5 animate-pulse" />
                    )}
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-border/60">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                          Sources
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {m.citations.map((c, i) => (
                            <a
                              key={c.uri + i}
                              href={c.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-background border hover:bg-accent transition-colors max-w-full"
                              title={c.title}
                            >
                              <span className="truncate max-w-[180px]">
                                {i + 1}. {c.title}
                              </span>
                              <ExternalLink className="h-3 w-3 flex-shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                )}
              </div>
              {m.role === "user" && (
                <div className="mt-0.5 h-6 w-6 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your report…"
              rows={1}
              className="resize-none min-h-[40px] max-h-32 text-sm"
              disabled={isStreaming}
            />
            {isStreaming ? (
              <Button
                variant="outline"
                size="sm"
                onClick={stop}
                className="h-10 px-3"
              >
                Stop
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => void send(input)}
                disabled={!input.trim()}
                className="h-10 px-3"
              >
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            Medikno AI provides educational information — not a substitute for
            professional medical advice.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default AskMediknoChatPanel;
