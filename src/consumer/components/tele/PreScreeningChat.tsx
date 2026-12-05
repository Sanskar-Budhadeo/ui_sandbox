import { useState, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Send, Bot, User, CheckCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface PreScreeningChatProps {
  virtualConsultationId: string;
  patientName: string;
  onComplete: () => void;
}

export function PreScreeningChat({ virtualConsultationId, patientName, onComplete }: PreScreeningChatProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: `Hello ${patientName}! I'm your AI pre-screening assistant. Before your virtual consultation, I'd like to understand your concerns better so the doctor can be well-prepared.\n\nWhat brings you to this consultation today? Please describe your primary concern.` }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: 'user', content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('tele-prescreening-chatbot', {
        body: { messages: newMessages, patient_name: patientName },
      });

      if (error) throw error;

      if (data.message) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.message }]);
      }

      if (data.prescreening_complete && data.summary) {
        setComplete(true);

        // Save to virtual_consultations
        await (supabase.from('virtual_consultations') as any)
          .update({
            prescreening_summary: data.summary,
            prescreening_completed: true,
          })
          .eq('id', virtualConsultationId);

        // Save conversation
        await (supabase.from('prescreening_conversations') as any).insert({
          virtual_consultation_id: virtualConsultationId,
          patient_id: user?.id,
          messages: newMessages.concat(data.message ? [{ role: 'assistant', content: data.message }] : []),
          summary: data.summary,
          completed_at: new Date().toISOString(),
        });

        setTimeout(onComplete, 2000);
      }
    } catch (err) {
      console.error('Chat error:', err);
      setMessages(prev => [...prev, { role: 'assistant', content: "I'm sorry, I encountered an error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="flex flex-col h-[500px]">
      <CardContent className="flex flex-col flex-1 min-h-0 p-0">
        {/* Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
              )}
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                msg.role === 'user' 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-muted text-foreground'
              }`}>
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  msg.content
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-1">
                  <User className="h-4 w-4 text-primary" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4 text-primary" />
              </div>
              <div className="bg-muted rounded-2xl px-4 py-2.5 text-sm text-muted-foreground">
                <div className="flex gap-1">
                  <span className="animate-bounce" style={{ animationDelay: '0ms' }}>●</span>
                  <span className="animate-bounce" style={{ animationDelay: '150ms' }}>●</span>
                  <span className="animate-bounce" style={{ animationDelay: '300ms' }}>●</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Complete Banner */}
        {complete && (
          <div className="mx-4 mb-2 p-3 rounded-xl bg-scoring-excellent/10 border border-scoring-excellent/20 flex items-center gap-2 text-sm text-scoring-excellent">
            <CheckCircle className="h-4 w-4" />
            Pre-screening complete! Your doctor will review this before the consultation.
          </div>
        )}

        {/* Input */}
        <div className="p-3 border-t border-border">
          <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={complete ? 'Pre-screening complete' : 'Type your response...'}
              disabled={loading || complete}
              className="flex-1"
            />
            <Button aria-label="Send" type="submit" size="icon" disabled={loading || complete || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
