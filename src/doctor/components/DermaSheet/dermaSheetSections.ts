import type { LucideIcon } from 'lucide-react';
import {
  UserRound,
  FileText,
  Stethoscope,
  ClipboardCheck,
  Route,
  Pill,
  MessageSquareHeart,
  FolderSearch,
  ShieldCheck,
} from 'lucide-react';

export type DermaSectionId =
  | 'overview'
  | 'notes'
  | 'objective'
  | 'assessment'
  | 'plan'
  | 'rx'
  | 'counselling'
  | 'diagnostics'
  | 'admin';

export type DermaNavGroupId = 'clinical' | 'orders' | 'administration';

export interface DermaSubTab {
  id: string;
  label: string;
  hidden?: boolean;
  badgeCount?: number;
  badgeTone?: 'default' | 'warning' | 'success';
}

export interface DermaSectionConfig {
  id: DermaSectionId;
  group: DermaNavGroupId;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  subTabs?: DermaSubTab[];
}

export const DERMA_NAV_GROUPS: Array<{ id: DermaNavGroupId; label: string }> = [
  { id: 'clinical', label: 'Clinical Record' },
  { id: 'orders', label: 'Orders & Care' },
  { id: 'administration', label: 'Administration' },
];

export const DERMA_SECTIONS: DermaSectionConfig[] = [
  {
    id: 'overview',
    group: 'clinical',
    label: 'Patient Overview',
    shortLabel: 'Overview',
    description: 'Demographics, visit details, pre-visit intake, and clinical snapshot.',
    icon: UserRound,
  },
  {
    id: 'notes',
    group: 'clinical',
    label: 'Clinical Notes',
    shortLabel: 'Notes',
    description: 'Presenting complaint, medical history, social context, and doctor remarks.',
    icon: FileText,
  },
  {
    id: 'objective',
    group: 'clinical',
    label: 'Objective Exam',
    shortLabel: 'Exam',
    description: 'Vital signs, general and dermatological examination, and BCA metrics.',
    icon: Stethoscope,
  },
  {
    id: 'assessment',
    group: 'clinical',
    label: 'Assessment',
    shortLabel: 'Assess',
    description: 'Primary and differential diagnoses, body map annotations, and clinical scores.',
    icon: ClipboardCheck,
  },
  {
    id: 'plan',
    group: 'clinical',
    label: 'Treatment Plan',
    shortLabel: 'Plan',
    description: 'Therapeutic regimen, patient education, follow-up, and procedure logs.',
    icon: Route,
  },
  {
    id: 'rx',
    group: 'orders',
    label: 'Prescriptions',
    shortLabel: 'Rx',
    description: 'Medications, safety checks, printing, and digital prescription sharing.',
    icon: Pill,
  },
  {
    id: 'counselling',
    group: 'orders',
    label: 'Counselling',
    shortLabel: 'Counsel',
    description: 'Team counselling referrals and AI-assisted patient education guides.',
    icon: MessageSquareHeart,
  },
  {
    id: 'diagnostics',
    group: 'orders',
    label: 'Diagnostics & Docs',
    shortLabel: 'Docs',
    description: 'Lab orders & results, AI scan summaries, pre-visit photos, and patient files.',
    icon: FolderSearch,
  },
  {
    id: 'admin',
    group: 'administration',
    label: 'Consent & Admin',
    shortLabel: 'Admin',
    description: 'Patient consents, visit billing, clinic questionnaires, and templates.',
    icon: ShieldCheck,
  },
];

export const DEFAULT_SUBTAB: Partial<Record<DermaSectionId, string>> = {
  objective: 'exam',
  assessment: 'diagnosis',
  plan: 'treatment',
  counselling: 'team',
  diagnostics: 'lab',
  admin: 'consent',
};

/**
 * Resolves both legacy ?tab= values and redesigned section IDs into a
 * normalized { section, subTab } pair so existing deep-links continue working.
 */
export function resolveTabAlias(rawTab: string | null | undefined): {
  section: DermaSectionId;
  subTab?: string;
} {
  const key = (rawTab || '').trim().toLowerCase();
  switch (key) {
    case 'overview':
      return { section: 'overview' };
    case 'notes':
    case 'subjective':
      return { section: 'notes' };
    case 'objective':
      return { section: 'objective', subTab: 'exam' };
    case 'bca':
      return { section: 'objective', subTab: 'bca' };
    case 'assessment':
      return { section: 'assessment', subTab: 'diagnosis' };
    case 'bodymap':
      return { section: 'assessment', subTab: 'bodymap' };
    case 'scoring':
      return { section: 'assessment', subTab: 'scoring' };
    case 'plan':
      return { section: 'plan', subTab: 'treatment' };
    case 'procedure':
      return { section: 'plan', subTab: 'procedure' };
    case 'rx':
      return { section: 'rx' };
    case 'counselling':
      return { section: 'counselling', subTab: 'team' };
    case 'ai-counselling':
      return { section: 'counselling', subTab: 'ai' };
    case 'diagnostics':
    case 'lab':
      return { section: 'diagnostics', subTab: 'lab' };
    case 'scans':
      return { section: 'diagnostics', subTab: 'scans' };
    case 'patient-files':
      return { section: 'diagnostics', subTab: 'files' };
    case 'admin':
    case 'consent':
      return { section: 'admin', subTab: 'consent' };
    case 'billing':
      return { section: 'admin', subTab: 'billing' };
    case 'questionnaires':
      return { section: 'admin', subTab: 'questionnaires' };
    case 'templates':
      return { section: 'admin', subTab: 'templates' };
    default:
      return { section: 'overview' };
  }
}

/**
 * Maps current (section, subTab) back to a legacy tab identifier for
 * parent listeners (e.g. billing auto-collapse behavior).
 */
export function toLegacyTabKey(section: DermaSectionId, subTab?: string): string {
  if (section === 'admin' && subTab === 'billing') return 'billing';
  if (section === 'assessment' && subTab === 'scoring') return 'scoring';
  if (section === 'plan' && subTab === 'procedure') return 'procedure';
  if (section === 'counselling' && subTab === 'ai') return 'ai-counselling';
  if (section === 'diagnostics' && subTab === 'lab') return 'lab';
  if (section === 'diagnostics' && subTab === 'files') return 'patient-files';
  return section;
}
