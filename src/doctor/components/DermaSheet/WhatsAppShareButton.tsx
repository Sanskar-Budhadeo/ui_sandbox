import React from 'react';
import { Button } from '@/components/ui/button';
import { MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface WhatsAppShareButtonProps {
  phone?: string | null;
  text: string;
  label?: string;
  iconOnly?: boolean;
  size?: 'sm' | 'icon' | 'default' | 'lg';
  variant?: 'outline' | 'ghost' | 'default' | 'secondary';
  className?: string;
  title?: string;
}

/**
 * Lightweight WhatsApp share button — opens wa.me deep link with the supplied
 * text pre-filled. If a phone number is provided, the conversation opens
 * directly with that contact; otherwise the user picks a recipient.
 */
export const WhatsAppShareButton: React.FC<WhatsAppShareButtonProps> = ({
  phone,
  text,
  label = 'WhatsApp',
  iconOnly,
  size = 'sm',
  variant = 'outline',
  className,
  title = 'Send via WhatsApp',
}) => {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text || !text.trim()) {
      toast.error('Nothing to send yet');
      return;
    }
    const cleaned = (phone || '').replace(/\D/g, '');
    const base = cleaned ? `https://wa.me/${cleaned}` : 'https://wa.me/';
    const url = `${base}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={iconOnly ? 'icon' : size}
      onClick={handleClick}
      title={title}
      className={cn(
        'text-scoring-excellent hover:text-scoring-excellent hover:bg-scoring-excellent/10 border-scoring-excellent/30',
        !iconOnly && 'gap-1.5',
        iconOnly && 'h-7 w-7',
        className,
      )}
    >
      <MessageCircle className={cn(iconOnly ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
      {!iconOnly && <span>{label}</span>}
    </Button>
  );
};
