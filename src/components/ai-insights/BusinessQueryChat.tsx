import React, { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Send, Loader2, Trash2, Bot, Sparkles,
  BarChart3, Stethoscope, Layers,
} from "lucide-react";
import { useBusinessQuery, AgentMode } from "@/hooks/useBusinessQuery";
import { ChatMessageBubble } from "./ChatMessageBubble";
import { ChatThreadList } from "./ChatThreadList";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface BusinessQueryChatProps {
  clinicId: string;
  userId: string;
}

const modeConfig: Record<AgentMode, { label: string; icon: React.ReactNode }> = {
  business: { label: "Business", icon: <BarChart3 className="h-3.5 w-3.5" /> },
  clinical: { label: "Clinical", icon: <Stethoscope className="h-3.5 w-3.5" /> },
  hybrid: { label: "All", icon: <Layers className="h-3.5 w-3.5" /> },
};

export const BusinessQueryChat: React.FC<BusinessQueryChatProps> = ({ clinicId, userId }) => {
  const [input, setInput] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const activeThreadId = searchParams.get("c") ?? undefined;
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const setActiveThreadId = useCallback(
    (id: string) => {
      setSearchParams((p) => {
        const next = new URLSearchParams(p);
        next.set("c", id);
        return next;
      }, { replace: true });
    },
    [setSearchParams],
  );

  const {
    messages, isTyping, sendQuery, suggestions, mode, setMode,
    threads, createThread, deleteThread, renameThread,
    clearActiveThread, regenerateLast, setMessageFeedback,
  } = useBusinessQuery(clinicId, userId, activeThreadId, setActiveThreadId);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      const sc = scrollRef.current.querySelector("[data-radix-scroll-area-viewport]");
      if (sc) sc.scrollTop = sc.scrollHeight;
    }
  }, [messages, isTyping, activeThreadId]);

  // Keep textarea focused
  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeThreadId, isTyping]);

  const handleSend = () => {
    if (!input.trim() || isTyping) return;
    sendQuery.mutate(input.trim());
    setInput("");
  };

  const handleSuggestionClick = (text: string) => {
    setInput(text);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleNewThread = () => {
    const id = createThread(mode);
    setActiveThreadId(id);
  };

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const visibleSuggestions = suggestions.slice(0, 6);

  return (
    <Card className="flex flex-row h-[calc(100vh-20rem)] min-h-[600px] border shadow-sm bg-card text-card-foreground overflow-hidden">
      {/* Thread rail */}
      <div className="hidden lg:flex w-64 shrink-0">
        <ChatThreadList
          threads={threads}
          activeId={activeThreadId}
          onSelect={setActiveThreadId}
          onCreate={handleNewThread}
          onDelete={deleteThread}
          onRename={renameThread}
        />
      </div>

      {/* Chat column */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-category-medicine/5 to-category-cosmetic/5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-gradient-to-br from-category-medicine to-category-cosmetic shrink-0">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground truncate">Medikno AI Agent</h3>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-scoring-excellent animate-pulse" />
                <span className="text-xs text-muted-foreground">{isTyping ? "Analyzing..." : "Ready"}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <div className="flex items-center bg-muted rounded-lg p-0.5 mr-1">
              {(Object.entries(modeConfig) as [AgentMode, typeof modeConfig.business][]).map(([key, config]) => (
                <button
                  key={key}
                  onClick={() => setMode(key)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all ${
                    mode === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={config.label}
                >
                  {config.icon}
                  <span className="hidden sm:inline">{config.label}</span>
                </button>
              ))}
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button aria-label="Clear chat"
                  variant="ghost" size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  title="Clear chat"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear this conversation?</AlertDialogTitle>
                  <AlertDialogDescription>
                    All messages in this thread will be removed. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => clearActiveThread()}>Clear</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 min-h-0 px-4" ref={scrollRef}>
          <div className="space-y-4 py-4">
            {messages.map((message) => (
              <ChatMessageBubble
                key={message.id}
                message={message}
                onRegenerate={message.id === lastAssistantId ? regenerateLast : undefined}
                onFeedback={setMessageFeedback}
                isLast={message.id === lastAssistantId}
              />
            ))}

            <AnimatePresence>
              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-category-medicine to-category-cosmetic flex items-center justify-center">
                    <Bot className="h-4 w-4 text-white" />
                  </div>
                  <div className="bg-secondary text-secondary-foreground border border-border/50 rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-category-medicine animate-pulse" />
                      <span className="text-sm text-muted-foreground">
                        {mode === "clinical" ? "Researching..." : "Analyzing your data"}
                      </span>
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-category-medicine animate-bounce [animation-delay:0ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-category-medicine animate-bounce [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-category-medicine animate-bounce [animation-delay:300ms]" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>

        {/* Suggestions strip (always visible) */}
        <div className="px-3 pt-2 border-t bg-background/60">
          <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
            {visibleSuggestions.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleSuggestionClick(s.text)}
                disabled={isTyping}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-muted/40 hover:bg-muted text-[11px] text-foreground transition-colors disabled:opacity-50"
                title={s.text}
              >
                <span>{s.icon}</span>
                <span className="max-w-[180px] truncate">{s.text}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <CardContent className="border-t p-3 bg-background/80 backdrop-blur-sm">
          <div className="flex gap-2 items-end">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === "clinical"
                  ? "Ask about treatments, protocols, skin conditions... (Shift+Enter for newline)"
                  : mode === "hybrid"
                  ? "Ask about business data or clinical knowledge..."
                  : "Ask about revenue, appointments, inventory, or industry trends..."
              }
              disabled={isTyping}
              rows={1}
              className="flex-1 min-h-[40px] max-h-[160px] resize-none rounded-xl border-border/50 focus-visible:ring-category-medicine/30"
            />
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              size="icon"
              className="h-10 w-10 rounded-xl bg-gradient-to-br from-category-medicine to-category-cosmetic hover:opacity-90 transition-opacity shrink-0"
            >
              {isTyping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
          {input.length > 500 && (
            <div className="text-[10px] text-muted-foreground mt-1 text-right">{input.length} chars</div>
          )}
        </CardContent>
      </div>
    </Card>
  );
};

export default BusinessQueryChat;
