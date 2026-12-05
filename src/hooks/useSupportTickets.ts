import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export type SupportCategory = 'account' | 'scan' | 'billing' | 'other';
export type TicketStatus = 'pending' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high';

export interface SupportTicket {
  id: string;
  user_id: string;
  category: SupportCategory;
  subject: string;
  message: string;
  status: TicketStatus;
  priority: TicketPriority;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

interface SubmitTicketParams {
  category: SupportCategory;
  subject: string;
  message: string;
}

export function useSupportTickets() {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const submitTicket = async ({ category, subject, message }: SubmitTicketParams) => {
    if (!user) {
      toast({
        title: 'Authentication Required',
        description: 'Please log in to submit a support request.',
        variant: 'destructive',
      });
      return { success: false, error: 'Not authenticated' };
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('support_tickets')
        .insert({
          user_id: user.id,
          category,
          subject,
          message,
          status: 'pending',
          priority: 'medium',
        });

      if (error) {
        console.error('Error submitting support ticket:', error);
        toast({
          title: 'Error',
          description: 'Failed to submit your message. Please try again.',
          variant: 'destructive',
        });
        return { success: false, error: error.message };
      }

      toast({
        title: 'Message Sent!',
        description: "We'll respond within 24 hours.",
      });
      return { success: true, error: null };
    } catch (err) {
      console.error('Unexpected error:', err);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred. Please try again.',
        variant: 'destructive',
      });
      return { success: false, error: 'Unexpected error' };
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchUserTickets = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching tickets:', error);
        return;
      }

      setTickets(data as SupportTicket[]);
    } catch (err) {
      console.error('Unexpected error fetching tickets:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return {
    submitTicket,
    fetchUserTickets,
    tickets,
    isSubmitting,
    isLoading,
  };
}
