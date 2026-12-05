import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import { useSupportTickets, SupportCategory } from '@/hooks/useSupportTickets';

const supportMessageSchema = z.object({
  category: z.enum(['account', 'scan', 'billing', 'other'], {
    required_error: 'Please select a category',
  }),
  subject: z
    .string()
    .min(5, 'Subject must be at least 5 characters')
    .max(100, 'Subject must be less than 100 characters'),
  message: z
    .string()
    .min(20, 'Message must be at least 20 characters')
    .max(2000, 'Message must be less than 2000 characters'),
});

type SupportMessageFormData = z.infer<typeof supportMessageSchema>;

interface SupportMessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const categoryLabels: Record<SupportCategory, string> = {
  account: 'Account & Profile',
  scan: 'Scan & Analysis',
  billing: 'Subscription & Billing',
  other: 'Other',
};

export function SupportMessageDialog({ open, onOpenChange }: SupportMessageDialogProps) {
  const { submitTicket, isSubmitting } = useSupportTickets();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SupportMessageFormData>({
    resolver: zodResolver(supportMessageSchema),
    defaultValues: {
      category: undefined,
      subject: '',
      message: '',
    },
  });

  const selectedCategory = watch('category');
  const formId = 'support-message-form';

  const onSubmit = async (data: SupportMessageFormData) => {
    const result = await submitTicket({
      category: data.category,
      subject: data.subject,
      message: data.message,
    });

    if (result.success) {
      reset();
      onOpenChange(false);
    }
  };

  const handleClose = (open: boolean) => {
    if (open) {
      onOpenChange(true);
      return;
    }
    if (!isSubmitting) {
      reset();
      onOpenChange(false);
    }
  };

  return (
    <ConsumerSheet
      open={open}
      onOpenChange={handleClose}
      dismissible={!isSubmitting}
      title="Send Support Message"
      icon={<MessageCircle className="h-5 w-5 text-primary" />}
      description="Describe your issue and we'll get back to you within 24 hours."
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              'Send Message'
            )}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select
            value={selectedCategory}
            onValueChange={(value) => setValue('category', value as SupportCategory)}
          >
            <SelectTrigger className="w-full bg-background h-11">
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent className="bg-background">
              {Object.entries(categoryLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.category && (
            <p className="text-sm text-destructive">{errors.category.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="subject">Subject</Label>
          <Input
            id="subject"
            placeholder="Brief description of your issue"
            className="h-11"
            {...register('subject')}
            disabled={isSubmitting}
          />
          {errors.subject && (
            <p className="text-sm text-destructive">{errors.subject.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="message">Message</Label>
          <Textarea
            id="message"
            placeholder="Please provide details about your issue..."
            rows={5}
            className="min-h-[120px]"
            {...register('message')}
            disabled={isSubmitting}
          />
          {errors.message && (
            <p className="text-sm text-destructive">{errors.message.message}</p>
          )}
        </div>
      </form>
    </ConsumerSheet>
  );
}

export default SupportMessageDialog;
