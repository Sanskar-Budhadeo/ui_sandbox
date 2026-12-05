import { getReportLanguage } from '@/lib/reportLanguage';
import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Loader2, Trash2, MessageCircle, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { VoiceQuestionButton } from '@/components/consumer-voice/VoiceQuestionButton';
import { ListenButton } from '@/components/consumer-voice/ListenButton';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const CONSUMER_QUICK_QUESTIONS = [
  "What's best for my skin type?",
  "How can I improve my hair health?",
  "Is this ingredient safe for sensitive skin?",
  "What vitamins help with skin/hair?",
  "How often should I do skin/hair analysis?",
  "What products should I avoid?"
];

interface ConsumerAskMediknoProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ConsumerAskMedikno: React.FC<ConsumerAskMediknoProps> = ({
  isOpen,
  onClose
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [spokenLanguage, setSpokenLanguage] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (content: string) => {
    if (!content.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('consumer-medikno-assistant', {
        body: {
          message: content,
          conversationId,
          language: spokenLanguage || getReportLanguage()
        }
      });

      if (error) throw error;

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.content,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMessage]);

      if (!conversationId) {
        setConversationId(data.conversationId);
      }
    } catch (error: any) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to send message. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const clearConversation = () => {
    setMessages([]);
    setConversationId(null);
    toast({
      title: "Conversation cleared",
      description: "Starting a new conversation"
    });
  };

  const handleSend = () => {
    if (input.trim() && !isLoading) {
      sendMessage(input);
      setInput('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-sheet"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-sheet h-[85vh] bg-background rounded-t-2xl flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b bg-muted/30 rounded-t-2xl">
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-primary" />
                  Ask Medikno
                </h2>
                <p className="text-xs text-muted-foreground">Your health assistant</p>
              </div>
              <div className="flex gap-2">
                <Button aria-label="Clear conversation"
                  variant="ghost"
                  size="icon"
                  onClick={clearConversation}
                  title="Clear conversation"
                  className="h-8 w-8"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button aria-label="Close"
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  className="h-8 w-8"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {/* Disclaimer Banner */}
            <div className="px-4 py-2 bg-scoring-average/10 border-b border-scoring-average/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-scoring-average flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">For general health advice only.</span>{' '}
                  For diagnosis or treatment, please consult a doctor.
                </p>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea ref={scrollRef} className="flex-1 min-h-0 p-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="text-center py-6">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                      <MessageCircle className="h-7 w-7 text-primary" />
                    </div>
                    <h3 className="font-medium text-foreground mb-1">Hi! I'm Medikno</h3>
                    <p className="text-sm text-muted-foreground">
                      Ask me about skincare, haircare, products, or general health tips.
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">Quick Questions:</p>
                    <div className="space-y-2">
                      {CONSUMER_QUICK_QUESTIONS.map((question, idx) => (
                        <button
                          key={idx}
                          onClick={() => sendMessage(question)}
                          className="w-full text-left p-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors text-sm border border-border"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                          msg.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted border border-border'
                        }`}
                      >
                        {msg.role === 'assistant' ? (
                          <div className="prose prose-sm max-w-none text-foreground">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                            <ListenButton text={msg.content} label="Listen to answer" />
                          </div>
                        ) : (
                          <p className="text-sm">{msg.content}</p>
                        )}
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">Medikno is thinking...</span>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t bg-background safe-area-bottom">
              <div className="flex gap-2">
                <VoiceQuestionButton disabled={isLoading} onText={(text, language) => { setInput(text); setSpokenLanguage(language?.split('-')[0] || null); }} />
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask a health question..."
                  disabled={isLoading}
                  className="flex-1 rounded-xl"
                />
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  size="icon"
                  className="rounded-xl"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ConsumerAskMedikno;
