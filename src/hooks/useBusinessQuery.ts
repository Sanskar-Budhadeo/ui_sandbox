import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type AgentMode = "business" | "clinical" | "hybrid";

export interface QueryMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  category?: string;
  executionTime?: number;
  hasWebSearch?: boolean;
  isStreaming?: boolean;
  sources?: Array<{ url: string; title: string }>;
  feedback?: "up" | "down";
}

export interface QuerySuggestion {
  text: string;
  category: string;
  icon?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  mode: AgentMode;
  updatedAt: number;
  messages: QueryMessage[];
}

export const BUSINESS_SUGGESTIONS: QuerySuggestion[] = [
  { text: "Show top 10 treatments by revenue this month", category: "revenue", icon: "💰" },
  { text: "What's the no-show rate this month?", category: "appointments", icon: "📅" },
  { text: "Which products are running low on stock?", category: "inventory", icon: "📦" },
  { text: "Show staff productivity and revenue per doctor", category: "staff", icon: "👥" },
  { text: "What's our average ticket size trend?", category: "revenue", icon: "🎫" },
  { text: "Show revenue breakdown by treatment category", category: "revenue", icon: "📊" },
  { text: "How many new patients did we get last month?", category: "patients", icon: "🏥" },
  { text: "What are the most used consumables?", category: "inventory", icon: "💊" },
  { text: "Show our lead conversion rate by source", category: "patients", icon: "🎯" },
  { text: "Which stock items are expiring soon?", category: "inventory", icon: "⏰" },
  { text: "What's the busiest day of the week?", category: "appointments", icon: "📈" },
  { text: "Show payment method breakdown", category: "revenue", icon: "💳" },
  { text: "What are the latest trends in aesthetic dermatology?", category: "web_search", icon: "🌐" },
  { text: "Show procedure margin analysis", category: "revenue", icon: "📉" },
];

export const CLINICAL_SUGGESTIONS: QuerySuggestion[] = [
  { text: "What's the latest treatment for melasma?", category: "clinical", icon: "🔬" },
  { text: "Best protocols for acne scar treatment", category: "clinical", icon: "💉" },
  { text: "PRP vs GFC for hair loss — latest evidence", category: "clinical", icon: "🧬" },
  { text: "Chemical peel depth selection guide", category: "clinical", icon: "🧪" },
  { text: "Botox dosing for masseter reduction", category: "clinical", icon: "💊" },
  { text: "Latest guidelines on laser hair removal for dark skin", category: "clinical", icon: "⚡" },
  { text: "Dermal filler complication management protocol", category: "clinical", icon: "🏥" },
  { text: "What's new in skin cancer screening?", category: "clinical", icon: "🔍" },
];

const MAX_MESSAGES_PER_THREAD = 100;
const MAX_THREADS = 50;

const threadsKeyFor = (clinicId?: string, userId?: string) =>
  clinicId && userId ? `medikno.chat.threads.${clinicId}.${userId}` : null;

const greetingFor = (mode: AgentMode): string => {
  const map: Record<AgentMode, string> = {
    business: `👋 Hello! I'm your **Medikno AI Agent** in **Business** mode.\n\nI can analyze your clinic data, search the web for industry insights, and generate reports. Ask me about revenue, appointments, inventory, staff productivity, or industry trends.`,
    clinical: `👋 Hello! I'm your **Medikno AI Agent** in **Clinical** mode.\n\nI can help with dermatology clinical knowledge powered by Google Search. Ask me about treatments, protocols, drug information, or the latest research.`,
    hybrid: `👋 Hello! I'm your **Medikno AI Agent** in **Hybrid** mode.\n\nI combine business analytics with clinical dermatology knowledge.`,
  };
  return map[mode];
};

const makeThread = (mode: AgentMode): ChatThread => ({
  id: crypto.randomUUID(),
  title: "New chat",
  mode,
  updatedAt: Date.now(),
  messages: [
    {
      id: crypto.randomUUID(),
      role: "assistant",
      content: greetingFor(mode),
      timestamp: new Date(),
    },
  ],
});

const reviveThreads = (raw: string | null): ChatThread[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as ChatThread[];
    return parsed.map((t) => ({
      ...t,
      messages: t.messages.map((m) => ({ ...m, timestamp: new Date(m.timestamp) })),
    }));
  } catch {
    return [];
  }
};

const migrateLegacyKeys = (clinicId: string, userId: string): ChatThread[] => {
  if (typeof window === "undefined") return [];
  const out: ChatThread[] = [];
  const modes: AgentMode[] = ["business", "clinical", "hybrid"];
  for (const mode of modes) {
    const key = `medikno.chat.${clinicId}.${userId}.${mode}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;
    try {
      const msgs = (JSON.parse(raw) as QueryMessage[]).map((m) => ({
        ...m,
        timestamp: new Date(m.timestamp),
      }));
      if (msgs.length > 0) {
        out.push({
          id: crypto.randomUUID(),
          title: `Previous ${mode} chat`,
          mode,
          updatedAt: Date.now() - 1000,
          messages: msgs,
        });
      }
    } catch { /* ignore */ }
    window.localStorage.removeItem(key);
  }
  return out;
};

const loadThreads = (clinicId?: string, userId?: string): ChatThread[] => {
  if (!clinicId || !userId || typeof window === "undefined") return [];
  const key = threadsKeyFor(clinicId, userId)!;
  const existing = reviveThreads(window.localStorage.getItem(key));
  if (existing.length > 0) return existing;
  const migrated = migrateLegacyKeys(clinicId, userId);
  if (migrated.length > 0) {
    window.localStorage.setItem(key, JSON.stringify(migrated));
  }
  return migrated;
};

const persistThreads = (clinicId: string | undefined, userId: string | undefined, threads: ChatThread[]) => {
  const key = threadsKeyFor(clinicId, userId);
  if (!key || typeof window === "undefined") return;
  try {
    const sorted = [...threads].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_THREADS);
    const trimmed = sorted.map((t) => ({
      ...t,
      messages: t.messages.slice(-MAX_MESSAGES_PER_THREAD),
    }));
    window.localStorage.setItem(key, JSON.stringify(trimmed));
  } catch { /* ignore */ }
};

const deriveTitle = (messages: QueryMessage[]): string => {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New chat";
  const t = firstUser.content.replace(/\s+/g, " ").trim();
  return t.length > 40 ? t.slice(0, 40) + "…" : t;
};

export const useBusinessQuery = (
  clinicId?: string,
  userId?: string,
  activeThreadId?: string,
  onThreadCreated?: (id: string) => void,
) => {
  const [threads, setThreads] = useState<ChatThread[]>(() => loadThreads(clinicId, userId));
  const [isTyping, setIsTyping] = useState(false);
  const hydratedFor = useRef<string>("");

  // Hydrate when clinic/user identity changes
  useEffect(() => {
    const sig = `${clinicId ?? ""}::${userId ?? ""}`;
    if (hydratedFor.current === sig) return;
    hydratedFor.current = sig;
    setThreads(loadThreads(clinicId, userId));
  }, [clinicId, userId]);

  // Persist on every change
  useEffect(() => {
    if (clinicId && userId) persistThreads(clinicId, userId, threads);
  }, [clinicId, userId, threads]);

  const activeThread = useMemo<ChatThread | undefined>(
    () => threads.find((t) => t.id === activeThreadId),
    [threads, activeThreadId],
  );

  // Auto-create initial thread if none / invalid active
  useEffect(() => {
    if (!clinicId || !userId) return;
    if (threads.length === 0) {
      const t = makeThread("business");
      setThreads([t]);
      onThreadCreated?.(t.id);
      return;
    }
    if (!activeThreadId || !threads.some((t) => t.id === activeThreadId)) {
      onThreadCreated?.(threads[0].id);
    }
  }, [clinicId, userId, threads, activeThreadId, onThreadCreated]);

  const mode: AgentMode = activeThread?.mode ?? "business";
  const messages: QueryMessage[] = activeThread?.messages ?? [];

  const updateActive = useCallback(
    (updater: (t: ChatThread) => ChatThread) => {
      if (!activeThreadId) return;
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThreadId ? updater({ ...t, updatedAt: Date.now() }) : t)),
      );
    },
    [activeThreadId],
  );

  const setMode = useCallback(
    (newMode: AgentMode) => {
      updateActive((t) => {
        // If thread is fresh (only greeting), swap greeting; else just mark mode
        const onlyGreeting = t.messages.length === 1 && t.messages[0].role === "assistant";
        return {
          ...t,
          mode: newMode,
          messages: onlyGreeting
            ? [{ id: crypto.randomUUID(), role: "assistant", content: greetingFor(newMode), timestamp: new Date() }]
            : t.messages,
        };
      });
    },
    [updateActive],
  );

  const getConversationHistory = useCallback(() => {
    return messages
      .filter((m) => m.content && !m.isStreaming)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));
  }, [messages]);

  const sendQuery = useMutation({
    mutationFn: async (query: string) => {
      if (!clinicId || !userId) throw new Error("Clinic and user ID required");
      const history = getConversationHistory();
      const { data, error } = await supabase.functions.invoke("business-intelligence-agent", {
        body: { query, clinicId, userId, conversationHistory: history, mode },
      });
      if (error) {
        if ((error as any)?.status === 429) throw new Error("Rate limited — please try again shortly.");
        if ((error as any)?.status === 402) throw new Error("AI credits exhausted. Please add funds in Settings > Workspace > Usage.");
        throw error;
      }
      return data as {
        response: string;
        category?: string;
        executionTime?: number;
        hasWebSearch?: boolean;
        sources?: Array<{ url: string; title: string }>;
        error?: string;
      };
    },
    onMutate: (query) => {
      const userMessage: QueryMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: query,
        timestamp: new Date(),
      };
      updateActive((t) => ({
        ...t,
        messages: [...t.messages, userMessage],
        title: t.title === "New chat" ? deriveTitle([...t.messages, userMessage]) : t.title,
      }));
      setIsTyping(true);
    },
    onSuccess: (data) => {
      const assistantMessage: QueryMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.response,
        timestamp: new Date(),
        category: data.category,
        executionTime: data.executionTime,
        hasWebSearch: data.hasWebSearch,
        sources: data.sources,
      };
      updateActive((t) => ({ ...t, messages: [...t.messages, assistantMessage] }));
      setIsTyping(false);
    },
    onError: (error) => {
      console.error("Query error:", error);
      const errorMessage: QueryMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `⚠️ ${error.message || "I encountered an error processing your query. Please try again."}`,
        timestamp: new Date(),
      };
      updateActive((t) => ({ ...t, messages: [...t.messages, errorMessage] }));
      setIsTyping(false);
      toast.error("Query failed", { description: error.message });
    },
  });

  const regenerateLast = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser || isTyping) return;
    // Drop trailing assistant messages after last user
    updateActive((t) => {
      const lastUserIdx = (() => {
        for (let i = t.messages.length - 1; i >= 0; i--) if (t.messages[i].role === "user") return i;
        return -1;
      })();
      return { ...t, messages: lastUserIdx >= 0 ? t.messages.slice(0, lastUserIdx + 1) : t.messages };
    });
    sendQuery.mutate(lastUser.content);
  }, [messages, isTyping, sendQuery, updateActive]);

  const setMessageFeedback = useCallback(
    (messageId: string, feedback: "up" | "down" | undefined) => {
      updateActive((t) => ({
        ...t,
        messages: t.messages.map((m) => (m.id === messageId ? { ...m, feedback } : m)),
      }));
    },
    [updateActive],
  );

  const { data: queryHistory } = useQuery({
    queryKey: ["query-history", userId, clinicId],
    queryFn: async () => {
      if (!userId || !clinicId) return [];
      const { data, error } = await supabase
        .from("ai_query_logs")
        .select("*")
        .eq("user_id", userId)
        .eq("clinic_id", clinicId)
        .eq("was_successful", true)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    enabled: !!userId && !!clinicId,
  });

  // Thread CRUD
  const createThread = useCallback(
    (newMode: AgentMode = mode) => {
      const t = makeThread(newMode);
      setThreads((prev) => [t, ...prev]);
      onThreadCreated?.(t.id);
      return t.id;
    },
    [mode, onThreadCreated],
  );

  const deleteThread = useCallback(
    (id: string) => {
      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (id === activeThreadId) {
          if (next.length > 0) onThreadCreated?.(next[0].id);
          else {
            const fresh = makeThread("business");
            onThreadCreated?.(fresh.id);
            return [fresh];
          }
        }
        return next;
      });
    },
    [activeThreadId, onThreadCreated],
  );

  const renameThread = useCallback((id: string, title: string) => {
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, title: title.trim() || t.title } : t)));
  }, []);

  const clearActiveThread = useCallback(() => {
    updateActive((t) => ({
      ...t,
      title: "New chat",
      messages: [
        { id: crypto.randomUUID(), role: "assistant", content: greetingFor(t.mode), timestamp: new Date() },
      ],
    }));
  }, [updateActive]);

  const getSuggestions = useCallback(() => {
    if (mode === "clinical") return CLINICAL_SUGGESTIONS;
    if (mode === "hybrid") return [...BUSINESS_SUGGESTIONS.slice(0, 7), ...CLINICAL_SUGGESTIONS.slice(0, 5)];
    return BUSINESS_SUGGESTIONS;
  }, [mode]);

  return {
    // active state
    messages,
    mode,
    setMode,
    isTyping,
    sendQuery,
    regenerateLast,
    setMessageFeedback,
    clearActiveThread,
    suggestions: getSuggestions(),
    queryHistory,
    // threads
    threads,
    activeThread,
    createThread,
    deleteThread,
    renameThread,
  };
};
