import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{url: string, title: string}>;
  citations?: Array<{text: string, url: string, title?: string, start: number, end: number}>;
  images?: Array<{url: string, description?: string}>;
  imageUrl?: string;
}

export const useMediKnoChat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const sendMessage = useCallback(async (content: string, imageData?: string) => {
    if (!content.trim() && !imageData) return;

    // Add user message
    const userMessage: Message = {
      role: 'user',
      content,
      timestamp: new Date(),
      imageUrl: imageData
    };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('medikno-assistant', {
        body: {
          message: content,
          conversationId,
          imageData
        }
      });

      if (error) throw error;

      // Add assistant message
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.content,
        timestamp: new Date(),
        sources: data.sources,
        citations: data.citations,
        images: data.images
      };
      setMessages(prev => [...prev, assistantMessage]);
      
      // Update conversation ID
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
  }, [conversationId]);

  const clearConversation = useCallback(() => {
    setMessages([]);
    setConversationId(null);
    toast({
      title: "Conversation cleared",
      description: "Starting a new conversation"
    });
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    clearConversation
  };
};
