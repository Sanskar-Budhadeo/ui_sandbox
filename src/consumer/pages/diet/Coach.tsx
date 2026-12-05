import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Send, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useDietProfile } from "@/consumer/hooks/useDietProfile";
import { useDietToday } from "@/consumer/hooks/useDietToday";
import { DietTabBar } from "@/consumer/components/diet/DietTabBar";
import ReactMarkdown from "react-markdown";

interface Msg { role: "user" | "assistant"; content: string; }

const QUICK = [
  "What should I eat now?",
  "Is dosa okay tonight?",
  "Suggest a 300 kcal snack",
  "Can I have sweets today?",
];

const Coach = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile } = useDietProfile();
  const { data: today } = useDietToday();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // Load history
  useEffect(() => {
    if (!user?.id) return;
    supabase.from("diet_coach_messages").select("role, content").eq("user_id", user.id).order("created_at").limit(40)
      .then(({ data }) => { if (data?.length) setMessages(data as Msg[]); });
  }, [user?.id]);

  const send = async (text: string) => {
    if (!text.trim() || !user?.id) return;
    const userMsg: Msg = { role: "user", content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      await supabase.from("diet_coach_messages").insert({ user_id: user.id, role: "user", content: text });
      const context = {
        profile: { goal_kcal: profile.daily_kcal_goal, diet: profile.diet_type, region: profile.region, dislikes: profile.dislikes, allergies: profile.allergies, language: profile.language_pref },
        today_log: { meals: today?.meals?.length || 0, kcal: today?.totals.kcal || 0, remaining: profile.daily_kcal_goal - (today?.totals.kcal || 0) },
        time_local: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
        location: "India",
      };
      const { data, error } = await supabase.functions.invoke("diet-coach", {
        body: { messages: next.map(m => ({ role: m.role, content: m.content })), context },
      });
      if (error) throw error;
      const reply = (data as any)?.reply || "Sorry, try again.";
      setMessages([...next, { role: "assistant", content: reply }]);
      await supabase.from("diet_coach_messages").insert({ user_id: user.id, role: "assistant", content: reply, context_snapshot: context });
    } catch (e: any) {
      setMessages([...next, { role: "assistant", content: `_Error: ${e.message}_` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full bg-background flex flex-col pb-24">
      <div className="px-5 pt-6 flex items-center gap-3">
        <button onClick={() => navigate("/diet")} className="p-2 -ml-2"><ArrowLeft className="h-5 w-5" /></button>
        <div>
          <h1 className="sr-only">Coach</h1>
          <p className="text-xs text-muted-foreground">English • Hindi • Hinglish</p>
        </div>
      </div>

      <div className="flex-1 px-5 pt-4 space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            Hi! Ask me anything about food, portions, or what to eat next. I know your day's log and goal.
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={m.role === "user"
              ? "rounded-2xl bg-category-hair text-foreground px-4 py-2 max-w-[80%] text-sm"
              : "rounded-2xl bg-card border border-border px-4 py-2 max-w-[85%] text-sm prose prose-sm dark:prose-invert prose-p:my-1"}>
              {m.role === "assistant" ? <ReactMarkdown>{m.content}</ReactMarkdown> : m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-card border border-border px-4 py-2 text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-3 w-3 animate-spin" /> thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {messages.length === 0 && (
        <div className="px-5 pb-2 flex flex-wrap gap-2">
          {QUICK.map(q => (
            <button key={q} onClick={() => send(q)} className="text-xs rounded-full border border-border bg-card px-3 py-1.5 text-muted-foreground hover:text-foreground">
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="px-5 py-3 border-t border-border bg-background">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(input)}
            placeholder="Ask in English, Hindi, or Hinglish…"
            className="flex-1 rounded-full bg-muted/50 border border-border px-4 py-2 text-sm focus:outline-none focus:border-category-hair"
          />
          <Button size="icon" onClick={() => send(input)} disabled={sending || !input.trim()} className="rounded-full">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <DietTabBar />
    </div>
  );
};

export default Coach;
