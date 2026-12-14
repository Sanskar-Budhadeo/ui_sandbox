import {
  Activity,
  AlertTriangle,
  Archive,
  BadgePercent,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  CheckSquare,
  ClipboardList,
  Clock,
  CreditCard,
  Database,
  DoorOpen,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Globe,
  Hash,
  HeartHandshake,
  History,
  IndianRupee,
  KeyRound,
  Landmark,
  Languages,
  Layers,
  LayoutList,
  Link2,
  ListChecks,
  Lock,
  MessageSquare,
  MessagesSquare,
  Mic,
  Monitor,
  Palette,
  Pill,
  Plug,
  Printer,
  Receipt,
  ScanLine,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Stamp,
  Stethoscope,
  Tag,
  Ticket,
  UploadCloud,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { SETTINGS_GROUPS } from './settingsNavigation';
import { GROUP_HELP, SECTION_HELP } from './settingsHelp';

export interface SettingsSectionMeta {
  groupId: string;
  groupLabel: string;
  section: string;
  label: string;
  summary: string;
  keywords: string[];
  icon: LucideIcon;
}

export interface SettingsGroupMeta {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const GROUP_META: Record<string, SettingsGroupMeta> = {
  clinic: {
    id: 'clinic',
    label: 'Clinic & Team',
    description: GROUP_HELP.clinic,
    icon: Building2,
  },
  scheduling: {
    id: 'scheduling',
    label: 'Scheduling',
    description: GROUP_HELP.scheduling,
    icon: Clock,
  },
  billing: {
    id: 'billing',
    label: 'Billing & Tax',
    description: GROUP_HELP.billing,
    icon: CreditCard,
  },
  comms: {
    id: 'comms',
    label: 'WhatsApp & Comms',
    description: GROUP_HELP.comms,
    icon: MessageSquare,
  },
  templates: {
    id: 'templates',
    label: 'Templates & Docs',
    description: GROUP_HELP.templates,
    icon: FileText,
  },
  access: {
    id: 'access',
    label: 'Security & Access',
    description: GROUP_HELP.access,
    icon: Shield,
  },
  system: {
    id: 'system',
    label: 'System & Data',
    description: GROUP_HELP.system,
    icon: SlidersHorizontal,
  },
};

const SECTION_DETAILS: Record<
  string,
  { summary: string; keywords?: string[]; icon: LucideIcon }
> = {
  // Clinic & Team
  'clinic/profile': {
    summary: 'Update your clinic details, logo, and contact information.',
    keywords: ['name', 'logo', 'address', 'phone', 'email', 'gstin', 'maps', 'dob', 'license'],
    icon: Building2,
  },
  'clinic/branches': {
    summary: 'Manage branches, branch GSTIN/tax overrides and single vs multi-branch mode.',
    keywords: ['branch', 'multi-branch', 'location', 'gst'],
    icon: GitBranch,
  },
  'clinic/doctors': {
    summary: 'View, verify, add or edit doctors linked to this clinic.',
    keywords: ['doctor', 'physician', 'verify', 'license', 'credentials'],
    icon: Stethoscope,
  },
  'clinic/fees': {
    summary: 'Set default consultation, follow-up and emergency fees per doctor and branch.',
    keywords: ['consultation fee', 'follow-up', 'emergency', 'doctor rate'],
    icon: IndianRupee,
  },
  'clinic/staff': {
    summary: 'Add clinic staff members, assign branch roles and manage login credentials.',
    keywords: ['receptionist', 'nurse', 'therapist', 'pharmacist', 'staff', 'credentials'],
    icon: Users,
  },
  'clinic/rooms': {
    summary: 'Configure procedure rooms, treatment chairs, laser machines and shared room rules.',
    keywords: ['room', 'machine', 'equipment', 'device', 'shot capacity', 'resource'],
    icon: DoorOpen,
  },
  'clinic/kiosks': {
    summary: 'Pair and monitor self-check-in kiosks across branches.',
    keywords: ['kiosk', 'check-in', 'tablet', 'terminal'],
    icon: Monitor,
  },
  'clinic/letterhead': {
    summary: 'Preview clinic stationery and jump to prescription header/footer layout controls.',
    keywords: ['stationery', 'header', 'footer', 'print', 'logo'],
    icon: FileText,
  },

  // Scheduling
  'scheduling/hours': {
    summary: 'Set weekday opening times, split shifts and closed days for calendars and booking.',
    keywords: ['hours', 'timing', 'shifts', 'open', 'close', 'schedule'],
    icon: CalendarClock,
  },
  'scheduling/booking': {
    summary: 'Configure public booking page slug, lead times, advance window and deposit rules.',
    keywords: ['online booking', 'public link', 'deposit', 'cancellation'],
    icon: Globe,
  },
  'scheduling/limits': {
    summary: 'Control daily online booking caps, walk-in queue limits and default room mode.',
    keywords: ['limits', 'queue', 'cap', 'quota', 'walk-in'],
    icon: SlidersHorizontal,
  },
  'scheduling/types': {
    summary: 'Customize consultation, procedure and follow-up appointment types and durations.',
    keywords: ['appointment type', 'duration', 'consultation', 'procedure'],
    icon: Calendar,
  },
  'scheduling/statuses': {
    summary: 'Customize appointment card colors across clinic, doctor and staff calendars.',
    keywords: ['status color', 'calendar color', 'badge', 'palette'],
    icon: Palette,
  },
  'scheduling/workflows': {
    summary: 'Define Start-Visit step checklists per appointment type and check-in rules.',
    keywords: ['workflow', 'visit steps', 'check-in', 'checklist'],
    icon: ListChecks,
  },
  'scheduling/payment-timing': {
    summary: 'Choose whether procedure dues are collected at check-in or after sign-off.',
    keywords: ['prepaid', 'postpaid', 'payment timing', 'check-in'],
    icon: Clock,
  },
  'scheduling/defaults': {
    summary: 'Pick default branch/doctor pre-selections and manage booking templates.',
    keywords: ['default branch', 'default doctor', 'booking template'],
    icon: CheckSquare,
  },

  // Billing & Tax
  'billing/invoice': {
    summary: 'Configure invoice print size, footer terms, tips and payment methods.',
    keywords: ['invoice', 'receipt', 'thermal', 'a4', 'payment method', 'upi', 'card'],
    icon: Receipt,
  },
  'billing/tax': {
    summary: 'Toggle GST vs No-GST mode and configure service, product and custom HSN/SAC tax rates.',
    keywords: ['gst', 'cgst', 'sgst', 'hsn', 'sac', 'tax exempt', 'no-gst'],
    icon: BadgePercent,
  },
  'billing/pricing': {
    summary: 'Set default consultation/procedure durations, inventory GST and inclusive/exclusive pricing.',
    keywords: ['pricing', 'inclusive', 'exclusive', 'default price', 'duration'],
    icon: Tag,
  },
  'billing/pharmacy-billing': {
    summary: 'Separate pharmacy entity billing, pharmacy GSTIN, drug license and bank settlement.',
    keywords: ['pharmacy', 'drug license', 'gstin', 'separate entity', 'settlement'],
    icon: Pill,
  },
  'billing/series': {
    summary: 'Configure prefix, starting sequence and numbering format for bills and receipts.',
    keywords: ['number series', 'invoice prefix', 'receipt number', 'sequence'],
    icon: Hash,
  },
  'billing/coupons': {
    summary: 'Manage clinic discount coupons, promo rules and validity windows.',
    keywords: ['coupon', 'promo', 'discount', 'offer'],
    icon: Ticket,
  },
  'billing/wallet': {
    summary: 'Enable patient prepaid wallets, minimum balance rules and quick top-up presets.',
    keywords: ['wallet', 'prepaid', 'topup', 'loyalty', 'balance'],
    icon: Wallet,
  },
  'billing/pos': {
    summary: 'Control who can edit bill item prices at checkout, max reduction % and audit reasons.',
    keywords: ['pos', 'price edit', 'discount limit', 'checkout'],
    icon: CreditCard,
  },
  'billing/cash': {
    summary: 'Reset or reconcile daily opening cash drawer balances per counter.',
    keywords: ['cash', 'opening balance', 'drawer', 'reconciliation'],
    icon: IndianRupee,
  },
  'billing/accounts': {
    summary: 'Manage clinic bank accounts and settlement destinations.',
    keywords: ['bank account', 'settlement', 'ledger'],
    icon: Landmark,
  },
  'billing/expenses': {
    summary: 'Jump to clinic expense recording and expense category masters.',
    keywords: ['expenses', 'petty cash', 'categories'],
    icon: FileSpreadsheet,
  },

  // WhatsApp & Comms
  'comms/whatsapp': {
    summary: 'Connect your WhatsApp Business API sender and open the WhatsApp & AI Hub.',
    keywords: ['whatsapp', 'business api', 'bot', 'sender'],
    icon: MessageSquare,
  },
  'comms/templates': {
    summary: 'Create and edit approved WhatsApp message templates for clinic notifications.',
    keywords: ['whatsapp templates', 'message template'],
    icon: FileText,
  },
  'comms/chats': {
    summary: 'View and respond to live patient WhatsApp conversations from settings.',
    keywords: ['live chat', 'inbox', 'whatsapp chat'],
    icon: MessagesSquare,
  },
  'comms/sms': {
    summary: 'Configure SMS gateway provider credentials and sender ID.',
    keywords: ['sms', 'gateway', 'sender id'],
    icon: Smartphone,
  },
  'comms/preferences': {
    summary: 'Control patient SMS/WhatsApp event alerts, doctor unavailability notices and training flags.',
    keywords: ['alerts', 'unavailability', 'sms preferences', 'booking alert'],
    icon: Bell,
  },
  'comms/reminders': {
    summary: 'Set automated appointment reminder lead times and delivery channels.',
    keywords: ['reminder', 'automated', 'schedule', 'cron'],
    icon: CalendarClock,
  },
  'comms/care': {
    summary: 'Configure post-procedure care check-ins, NPS feedback requests and follow-up cadence.',
    keywords: ['aftercare', 'follow-up', 'nps', 'feedback', 'care'],
    icon: HeartHandshake,
  },
  'comms/stock-alerts': {
    summary: 'Set thresholds and daily digest schedules for low stock and expiring batches.',
    keywords: ['stock alert', 'expiry', 'low stock', 'digest'],
    icon: AlertTriangle,
  },
  'comms/reports': {
    summary: 'Toggle automatic report sharing to patients and inspect/retry failed report sends.',
    keywords: ['report delivery', 'auto send', 'pdf send', 'retry'],
    icon: Send,
  },
  'comms/voice': {
    summary: 'Configure voice scribe language, dictation preferences and audio options.',
    keywords: ['voice', 'scribe', 'dictation', 'mic', 'speech'],
    icon: Mic,
  },
  'comms/logs': {
    summary: 'Inspect outbound WhatsApp, SMS and notification audit logs across patients.',
    keywords: ['delivery log', 'message log', 'status', 'audit'],
    icon: Activity,
  },

  // Templates & Docs
  'templates/prescription': {
    summary: 'Customize Rx header/footer HTML, print margins, Rx styles and sections.',
    keywords: ['prescription', 'rx', 'header', 'footer', 'margins', 'print'],
    icon: Printer,
  },
  'templates/diagnosis-rx': {
    summary: 'Maintain reusable diagnosis-specific prescription templates for one-click prescribing.',
    keywords: ['diagnosis', 'master rx', 'preset', 'medication template'],
    icon: ClipboardList,
  },
  'templates/intake': {
    summary: 'Manage pre-visit intake automation and customizable patient intake forms.',
    keywords: ['intake', 'pre-visit', 'form', 'automation'],
    icon: FileCheck2,
  },
  'templates/patient-details': {
    summary: 'Configure the complete patient profile & onboarding details link form.',
    keywords: ['patient details', 'complete profile', 'registration form'],
    icon: UserCheck,
  },
  'templates/consent': {
    summary: 'Build digital consent forms and upload procedure-linked consent PDFs/Word docs.',
    keywords: ['consent', 'signature', 'procedure consent'],
    icon: FileSignature,
  },
  'templates/package-consent': {
    summary: 'Manage consent templates used specifically when enrolling patients into packages.',
    keywords: ['package consent', 'terms', 'package agreement'],
    icon: FileCheck2,
  },
  'templates/questionnaire': {
    summary: 'Upload custom clinic questionnaires in PDF or Word format.',
    keywords: ['questionnaire', 'pdf', 'word', 'upload'],
    icon: ClipboardList,
  },
  'templates/watermark': {
    summary: 'Configure logo or text watermarks across prescriptions, invoices and clinical reports.',
    keywords: ['watermark', 'opacity', 'stationery', 'print'],
    icon: Stamp,
  },
  'templates/bulk': {
    summary: 'Bulk import document templates and forms across procedures.',
    keywords: ['bulk import', 'upload', 'batch'],
    icon: UploadCloud,
  },
  'templates/mapping': {
    summary: 'Link uploaded consent and questionnaire templates to specific clinic procedures.',
    keywords: ['procedure mapping', 'link template', 'association'],
    icon: Link2,
  },
  'templates/sections': {
    summary: 'Reorder and configure DermaSheet clinical questionnaire sections.',
    keywords: ['dermasheet', 'clinical sections', 'questionnaire order'],
    icon: LayoutList,
  },
  'templates/patient-id': {
    summary: 'Define token-based patient registration ID patterns and branch reset rules.',
    keywords: ['patient id', 'patient code', 'prefix', 'sequence', 'pattern'],
    icon: Hash,
  },
  'templates/compliance': {
    summary: 'Browse, search, OCR-scan and upload patient compliance documents.',
    keywords: ['compliance', 'ocr', 'dpdpa', 'patient documents'],
    icon: ShieldCheck,
  },

  // Security & Access
  'access/portals': {
    summary: 'Control which Doctor Portal and admin screens are visible in doctor sidebars.',
    keywords: ['portal access', 'doctor portal', 'sidebar visibility'],
    icon: Lock,
  },
  'access/roles': {
    summary: 'Configure per-role route access and operational permission matrix.',
    keywords: ['roles', 'matrix', 'permissions', 'rbac', 'staff role'],
    icon: UserCog,
  },
  'access/password': {
    summary: 'Update your account password securely.',
    keywords: ['password', 'credentials', 'security'],
    icon: KeyRound,
  },
  'access/logins': {
    summary: 'Review recent login sessions, timestamps and devices.',
    keywords: ['login history', 'sessions', 'ip', 'audit'],
    icon: History,
  },

  // System & Data
  'system/integrations': {
    summary: 'Connect WhatsApp, Twilio, Razorpay, Tally, Google Calendar, SMTP and lead webhooks.',
    keywords: ['integrations', 'razorpay', 'twilio', 'tally', 'practo', 'webhook', 'api key'],
    icon: Plug,
  },
  'system/llm-documents': {
    summary: 'Upload clinic reference documents for the clinic AI knowledge workspace.',
    keywords: ['ai', 'llm', 'knowledge base', 'documents', 'anythingllm'],
    icon: Sparkles,
  },
  'system/storage': {
    summary: 'View clinic storage usage and data footprint breakdown.',
    keywords: ['storage', 'data', 'quota', 'files'],
    icon: Database,
  },
  'system/language': {
    summary: 'Choose default interface and translation preferences.',
    keywords: ['language', 'translation', 'locale'],
    icon: Languages,
  },
  'system/audit': {
    summary: 'Inspect system-wide activity logs, entity changes and CSV audit exports.',
    keywords: ['audit trail', 'activity log', 'history', 'export'],
    icon: Archive,
  },
  'system/inventory': {
    summary: 'Set clinic-wide default minimum stock thresholds and inventory rules.',
    keywords: ['inventory', 'min stock', 'stock defaults'],
    icon: Layers,
  },
  'system/masters': {
    summary: 'Quick access to Services, bulk lookup list imports and the full onboarding checklist.',
    keywords: ['masters', 'services', 'lookup values', 'onboarding checklist'],
    icon: BookOpen,
  },
  'system/scans': {
    summary: 'Monitor latched scan alerts and backfill scan-to-appointment links.',
    keywords: ['scan', 'backfill', 'latched scan', 'dermatoscope'],
    icon: ScanLine,
  },
};

export const SETTINGS_CATALOG: SettingsSectionMeta[] = SETTINGS_GROUPS.flatMap((g) =>
  g.sections.map(([section, label]) => {
    const key = `${g.id}/${section}`;
    const detail = SECTION_DETAILS[key];
    return {
      groupId: g.id,
      groupLabel: g.label,
      section,
      label,
      summary: SECTION_HELP[key] ?? detail?.summary ?? GROUP_HELP[g.id] ?? label,
      keywords: detail?.keywords ?? [],
      icon: detail?.icon ?? GROUP_META[g.id]?.icon ?? SlidersHorizontal,
    };
  }),
);

export const SETTINGS_CATALOG_MAP = new Map<string, SettingsSectionMeta>(
  SETTINGS_CATALOG.map((item) => [`${item.groupId}/${item.section}`, item]),
);

export function getSectionMeta(groupId: string, section: string): SettingsSectionMeta | undefined {
  return SETTINGS_CATALOG_MAP.get(`${groupId}/${section}`);
}
