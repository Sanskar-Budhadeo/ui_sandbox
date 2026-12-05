import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Mail, MessageSquare, Inbox } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { MobileCard, MobileCardRow, MobileList, MobileSectionHeader } from '@/components/ui/mobile-card';
import { SupportMessageDialog } from '@/consumer/components/SupportMessageDialog';
import { SupportLiveChatDialog } from '@/consumer/components/SupportLiveChatDialog';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

export default function Support() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [liveChatOpen, setLiveChatOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSendMessage = () => {
    if (!user) {
      toast({
        title: 'Login Required',
        description: 'Please log in to send a support message.',
        variant: 'destructive',
      });
      return;
    }
    setDialogOpen(true);
  };

  return (
    <MobilePageTemplate>
      {/* Header */}
      <div>
        <h1 className="sr-only">How Can We Help?</h1>
        <p className="text-sm text-muted-foreground">Our support team is here to assist you</p>
      </div>

      {/* Contact Methods */}
      <div>
        <MobileSectionHeader title="Contact Us" />
        <MobileCard>
          <MobileList>
            <MobileCardRow
              icon={<Mail className="h-4 w-4 text-primary" />}
              iconBg="bg-primary/10"
              label="Email Support"
              description="support@example.com · Response within 24hrs"
            />
            <MobileCardRow
              icon={<MessageSquare className="h-4 w-4 text-primary" />}
              iconBg="bg-primary/10"
              label="Live Chat"
              description="AI assistant · 24/7 instant answers"
              chevron
              onClick={() => setLiveChatOpen(true)}
            />
            <MobileCardRow
              icon={<Inbox className="h-4 w-4 text-primary" />}
              iconBg="bg-primary/10"
              label="My Tickets"
              description="View status of your submitted reports"
              chevron
              onClick={() => navigate('/support/my-tickets')}
            />
          </MobileList>
        </MobileCard>
      </div>

      {/* Common Issues */}
      <div>
        <MobileSectionHeader title="Common Issues" />
        <div className="space-y-3">
          <MobileCard>
            <h4 className="font-semibold text-sm text-foreground mb-2">Account & Profile</h4>
            <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
              <li>Profile photo upload/removal</li>
              <li>Password reset</li>
              <li>Account verification</li>
            </ul>
          </MobileCard>

          <MobileCard>
            <h4 className="font-semibold text-sm text-foreground mb-2">Scan & Analysis</h4>
            <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
              <li>Scan not processing</li>
              <li>Analysis results unclear</li>
              <li>Report generation problems</li>
            </ul>
          </MobileCard>

          <MobileCard>
            <h4 className="font-semibold text-sm text-foreground mb-2">Subscription & Billing</h4>
            <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
              <li>Payment issues</li>
              <li>Subscription cancellation</li>
              <li>Refund requests</li>
            </ul>
          </MobileCard>
        </div>
      </div>

      {/* Send Message Button */}
      <Button className="w-full" size="lg" onClick={handleSendMessage}>
        <Mail className="mr-2 h-5 w-5" />
        Send Us a Message
      </Button>

      <SupportMessageDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <SupportLiveChatDialog open={liveChatOpen} onOpenChange={setLiveChatOpen} />
    </MobilePageTemplate>
  );
}
