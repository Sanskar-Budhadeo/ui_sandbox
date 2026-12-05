import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  LifeBuoy,
  Mail,
  MessageSquare,
  Phone,
  Send,
  HelpCircle,
  ChevronRight,
  Bug,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { SupportMessageDialog } from '@/consumer/components/SupportMessageDialog';
import { ReportProblemDialog } from '@/consumer/components/ReportProblemDialog';
import { SupportLiveChatDialog } from '@/consumer/components/SupportLiveChatDialog';

type PillTone = 'success' | 'warning' | 'neutral';

const StatusPill = ({ label, tone = 'neutral' }: { label: string; tone?: PillTone }) => {
  const toneClass =
    tone === 'success'
      ? 'bg-scoring-excellent/10 text-scoring-excellent'
      : tone === 'warning'
      ? 'bg-scoring-average/10 text-scoring-average'
      : 'bg-muted text-muted-foreground';
  return (
    <span className={`text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full ${toneClass}`}>
      {label}
    </span>
  );
};

const SectionHeader = ({ title }: { title: string }) => (
  <div className="px-4 pt-4 pb-2 flex items-center gap-2">
    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
      {title}
    </span>
    <div className="flex-1 h-px bg-border" />
  </div>
);

interface RowProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  pill?: { label: string; tone?: PillTone };
  action?: React.ReactNode;
  onClick?: () => void;
}

const SettingRow = ({ icon, label, description, pill, action, onClick }: RowProps) => {
  const Wrapper: any = onClick ? 'button' : 'div';
  return (
    <Wrapper
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
        onClick ? 'hover:bg-muted/40 cursor-pointer' : ''
      }`}
    >
      <div className="shrink-0 h-9 w-9 rounded-xl flex items-center justify-center bg-muted text-foreground">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description && (
          <div className="text-xs text-muted-foreground mt-0.5 truncate">{description}</div>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {pill && <StatusPill label={pill.label} tone={pill.tone} />}
        {action ?? (onClick && <ChevronRight className="h-4 w-4 text-muted-foreground" />)}
      </div>
    </Wrapper>
  );
};

const SectionCard = ({
  title,
  delay = 0,
  children,
}: {
  title: string;
  delay?: number;
  children: React.ReactNode;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, delay }}
    className="rounded-2xl border border-border bg-card overflow-hidden"
  >
    <SectionHeader title={title} />
    <div className="divide-y divide-border">{children}</div>
  </motion.div>
);

const COMMON_ISSUES = [
  {
    title: 'Account & Profile',
    items: [
      'Profile photo upload or removal',
      'Password reset',
      'Account verification',
      'Updating contact details',
    ],
  },
  {
    title: 'Scan & Analysis',
    items: [
      'Scan not processing',
      'Analysis results unclear',
      'Report generation problems',
      'Photo quality issues',
    ],
  },
  {
    title: 'Subscription & Billing',
    items: [
      'Payment failures',
      'Subscription cancellation',
      'Refund requests',
      'Invoice download',
    ],
  },
];

const SupportTab: React.FC<{ user?: any }> = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [liveChatOpen, setLiveChatOpen] = useState(false);

  const handleSendMessage = () => setDialogOpen(true);
  const handleReportProblem = () => setReportOpen(true);
  const handleLiveChat = () => setLiveChatOpen(true);

  return (
    <div className="space-y-4">
      {/* Header */}
      {/* Contact us */}
      <SectionCard title="Contact us" delay={0.05}>
        <SettingRow
          icon={<Mail className="h-4 w-4" />}
          label="Email Support"
          description="support@example.com · reply within 24 hours"
          onClick={() => (window.location.href = 'mailto:support@example.com')}
        />
        <SettingRow
          icon={<MessageSquare className="h-4 w-4" />}
          label="Live Chat"
          description="AI assistant · 24/7 instant answers"
          pill={{ label: 'AI', tone: 'success' }}
          onClick={handleLiveChat}
        />
        <SettingRow
          icon={<Phone className="h-4 w-4" />}
          label="Call us"
          description="+91 80 4567 8900"
          onClick={() => (window.location.href = 'tel:+919000000000')}
        />
        <SettingRow
          icon={<Bug className="h-4 w-4 text-destructive" />}
          label="Report a problem"
          description="Send a bug report with screenshots"
          pill={{ label: 'Bug', tone: 'warning' }}
          onClick={handleReportProblem}
        />
      </SectionCard>

      {/* Send a message CTA */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-card p-5"
      >
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Send className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-foreground">Send us a message</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Describe your issue and we'll get back to you by email.
            </p>
          </div>
        </div>
        <Button className="w-full mt-4" size="lg" onClick={handleSendMessage}>
          <Send className="mr-2 h-4 w-4" />
          Open support form
        </Button>
      </motion.div>

      {/* Common issues */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="rounded-2xl border border-border bg-card overflow-hidden"
      >
        <SectionHeader title="Common issues" />
        <div className="px-4 pb-2">
          <Accordion type="single" collapsible className="w-full">
            {COMMON_ISSUES.map((group, i) => (
              <AccordionItem key={i} value={`issue-${i}`} className="border-border">
                <AccordionTrigger className="text-sm font-medium text-left hover:no-underline py-3">
                  <span className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                    {group.title}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pl-6">
                  <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside leading-relaxed">
                    {group.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </motion.div>

      <SupportMessageDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <ReportProblemDialog open={reportOpen} onOpenChange={setReportOpen} />
      <SupportLiveChatDialog open={liveChatOpen} onOpenChange={setLiveChatOpen} />
    </div>
  );
};

export default SupportTab;
