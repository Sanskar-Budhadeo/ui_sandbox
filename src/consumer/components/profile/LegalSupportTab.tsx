import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  ShieldCheck,
  RefreshCw,
  XCircle,
  BadgeCheck,
  Info,
  Star,
  Share2,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { LEGAL_DOCS, type LegalDocId } from './legalContent';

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
  danger?: boolean;
}

const SettingRow = ({ icon, label, description, pill, action, onClick, danger }: RowProps) => {
  const Wrapper: any = onClick ? 'button' : 'div';
  return (
    <Wrapper
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
        onClick ? 'hover:bg-muted/40 cursor-pointer' : ''
      }`}
    >
      <div
        className={`shrink-0 h-9 w-9 rounded-xl flex items-center justify-center ${
          danger ? 'bg-destructive/10 text-destructive' : 'bg-muted text-foreground'
        }`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className={`text-sm font-medium ${danger ? 'text-destructive' : 'text-foreground'}`}>
          {label}
        </div>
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

const LegalSupportTab: React.FC = () => {
  const appVersion = (import.meta.env.VITE_APP_VERSION as string) || '2.4.1';
  const buildTag = '2026.04';
  const [openDoc, setOpenDoc] = useState<LegalDocId | null>(null);

  const comingSoon = (feature: string) =>
    toast({ title: `${feature} coming soon`, description: 'We are working on this feature.' });

  // ----- Inline legal document view (no navigation) -----
  if (openDoc) {
    const doc = LEGAL_DOCS[openDoc];
    return (
      <div className="space-y-3">
        <div className="sticky top-0 z-10 -mx-4 px-4 py-2.5 bg-background/95 backdrop-blur border-b border-border flex items-center gap-2">
          <button
            onClick={() => setOpenDoc(null)}
            className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors -ml-1.5 px-1.5 py-1 rounded-md"
          >
            <ChevronLeft className="h-4 w-4" />
            Legal
          </button>
          <span className="text-sm text-muted-foreground">·</span>
          <span className="text-sm font-semibold text-foreground truncate">{doc.title}</span>
        </div>

        <motion.div
          key={openDoc}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl border border-border bg-card overflow-hidden"
        >
          <div className="px-4 pt-4 pb-3 border-b border-border">
            <h3 className="text-base font-semibold text-foreground">{doc.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Updated {doc.updated}</p>
          </div>
          <div className="p-4 space-y-5">
            {doc.sections.map((section, i) => (
              <section key={i}>
                <h4 className="text-sm font-semibold text-foreground mb-1.5">{section.title}</h4>
                {section.body && (
                  <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-line">
                    {section.body}
                  </p>
                )}
                {section.bullets && (
                  <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                    {section.bullets.map((b, j) => (
                      <li key={j} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 rounded-full bg-muted-foreground shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* LEGAL DOCUMENTS */}
      <SectionCard title="Legal Documents" delay={0.15}>
        <SettingRow
          icon={<ShieldCheck className="h-4 w-4" />}
          label="Privacy Policy"
          description="Updated March 2026"
          onClick={() => setOpenDoc('privacy')}
        />
        <SettingRow
          icon={<FileText className="h-4 w-4" />}
          label="Terms & Conditions"
          description="Service terms and acceptable use"
          onClick={() => setOpenDoc('terms')}
        />
        <SettingRow
          icon={<RefreshCw className="h-4 w-4" />}
          label="Refund Policy"
          description="Refund eligibility and timelines"
          onClick={() => setOpenDoc('refund')}
        />
        <SettingRow
          icon={<XCircle className="h-4 w-4" />}
          label="Cancellation Policy"
          description="How to cancel a subscription or appointment"
          onClick={() => setOpenDoc('cancellation')}
        />
        <SettingRow
          icon={<BadgeCheck className="h-4 w-4" />}
          label="Compliance & Certifications"
          description="HIPAA-aligned · ISO 27001"
          pill={{ label: 'Verified', tone: 'success' }}
          onClick={() => setOpenDoc('compliance')}
        />
      </SectionCard>

      {/* ABOUT */}
      <SectionCard title="About Medikno" delay={0.2}>
        <SettingRow
          icon={<Info className="h-4 w-4" />}
          label="App version"
          description={`v${appVersion} · build ${buildTag}`}
          action={<StatusPill label="Latest" tone="success" />}
        />
        <SettingRow
          icon={<FileText className="h-4 w-4" />}
          label="Open-source licenses"
          description="Acknowledgements"
          onClick={() => comingSoon('Licenses page')}
        />
        <SettingRow
          icon={<Star className="h-4 w-4" />}
          label="Rate the app"
          description="Tell us what you think"
          onClick={() => comingSoon('Rate the app')}
        />
        <SettingRow
          icon={<Share2 className="h-4 w-4" />}
          label="Share Medikno"
          description="Invite friends and family"
          onClick={() => {
            if (navigator.share) {
              navigator.share({
                title: 'Medikno',
                text: 'Check out Medikno for AI-powered skin and hair care.',
                url: window.location.origin,
              });
            } else {
              comingSoon('Share');
            }
          }}
        />
      </SectionCard>

      <p className="text-center text-[11px] text-muted-foreground/70 pt-2 pb-4">
        © {new Date().getFullYear()} Medikno · Made with care
      </p>
    </div>
  );
};

export default LegalSupportTab;
