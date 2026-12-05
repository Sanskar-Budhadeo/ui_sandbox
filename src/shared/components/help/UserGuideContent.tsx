import React, { forwardRef, useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { slugify, sectionElId } from '@/lib/help-context';
import { 
  STAFF_ROLE_LABELS, 
  ALL_STAFF_ROLES, 
  ADMIN_ROLE_LABELS, 
  CLINIC_ADMIN_ROLE_LABELS,
  type StaffRole 
} from '@/config/roleConfig';
import { permissions } from '@/staff/utils/permissions';
import { 
  Search, ChevronDown, ChevronRight, BookOpen, Stethoscope, Users, Building2, 
  Shield, Smartphone, Monitor, LayoutGrid, X
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

// ===================== Types =====================

export type PortalRole = 'doctor' | 'staff' | 'clinic_admin' | 'admin';

interface GuideChapter {
  id: string;
  title: string;
  icon: React.ElementType;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
  sections: GuideSection[];
  extra?: React.ReactNode;
}

interface GuideSection {
  title: string;
  emoji: string;
  features: string[];
}

// ===================== Print styles =====================

const printStyles = `
  @media print {
    .user-guide-content { font-size: 10pt !important; }
    .no-print { display: none !important; }
    .guide-sidebar { display: none !important; }
    .guide-main { margin-left: 0 !important; }
    * { print-color-adjust: exact !important; -webkit-print-color-adjust: exact !important; }
  }
`;

// ===================== Chapter Data =====================

const buildChapters = (): GuideChapter[] => [
  {
    id: 'overview',
    title: 'Platform Overview',
    icon: BookOpen,
    colorClass: 'text-foreground',
    bgClass: 'bg-muted/50',
    borderClass: 'border-l-foreground/30',
    badgeClass: 'bg-muted text-foreground',
    sections: [
      { title: 'About Medikno', emoji: '🏥', features: [
        'AI-powered dermatology clinic management platform',
        'Multi-branch, multi-role operations with 6 specialized portals',
        'Doctor, Staff, Clinic Admin, Super Admin, Consumer, and Kiosk portals',
      ]},
      { title: 'Portal Access', emoji: '🔗', features: [
        'Doctor / Staff / Clinic Admin → /portal-login',
        'Super Admin → /portal-login',
        'Consumer → /login',
        'Kiosk → /kiosk',
      ]},
    ],
  },
  {
    id: 'doctor',
    title: 'Doctor Portal',
    icon: Stethoscope,
    colorClass: 'text-category-medicine',
    bgClass: 'bg-category-medicine-light/30',
    borderClass: 'border-l-category-medicine',
    badgeClass: 'bg-category-medicine-light text-category-medicine',
    sections: [
      { title: 'Dashboard', emoji: '📊', features: [
        "Today's appointment schedule with real-time status updates",
        'Quick stats: total patients, pending reviews, completed sessions',
        'Pending approval notifications for prescriptions and reports',
      ]},
      { title: 'Appointments', emoji: '📅', features: [
        'Calendar view with day/week/month modes',
        'Create new consultation or procedure sessions',
        'Patient check-in and token management',
        'Automated appointment reminders',
        'Visit type tracking (new visit, follow-up, procedure)',
      ]},
      { title: 'Patients', emoji: '👤', features: [
        'All patients list with advanced search and filters',
        'My patients view (patients assigned to this doctor)',
        'DermaSheet — comprehensive digital case sheets with history, images, and treatment plans',
      ]},
      { title: 'Sessions & Records', emoji: '📝', features: [
        'All sessions with AI analysis results and confidence scores',
        'Detailed analysis reports (Facial, Hair, Targeted Skin)',
        'Prescription management with drug database integration',
        'Pending approvals queue for review and sign-off',
      ]},
      { title: 'Analytics & AI', emoji: '🤖', features: [
        'Patient analytics with treatment outcome tracking',
        'AI Analysis Center for reviewing and comparing scan results',
        'AI model feedback submission for continuous improvement',
      ]},
      { title: 'Kiosk Mode', emoji: '📷', features: [
        'Launch kiosk scanning sessions from doctor dashboard',
        'Monitor active kiosk sessions in real-time',
        'Review kiosk-captured images before AI analysis',
      ]},
      { title: 'Settings', emoji: '⚙️', features: [
        'Default branch selection for multi-branch clinics',
        'Profile and availability management',
        'Consultation preferences and time slot configuration',
      ]},
    ],
  },
  {
    id: 'staff',
    title: 'Staff Portal',
    icon: Users,
    colorClass: 'text-category-cosmetic',
    bgClass: 'bg-category-cosmetic-light/30',
    borderClass: 'border-l-category-cosmetic',
    badgeClass: 'bg-category-cosmetic-light text-category-cosmetic',
    sections: buildStaffSections(),
    extra: <StaffPermissionMatrix />,
  },
  {
    id: 'clinic_admin',
    title: 'Clinic Admin Portal',
    icon: Building2,
    colorClass: 'text-scoring-excellent',
    bgClass: 'bg-scoring-excellent/5',
    borderClass: 'border-l-scoring-excellent',
    badgeClass: 'bg-scoring-excellent/10 text-scoring-excellent',
    sections: [
      { title: 'Appointments & Queue', emoji: '📅', features: [
        'Queue management with real-time patient flow tracking',
        'Resource calendar for room and equipment scheduling',
        'Booking templates for quick appointment creation',
      ]},
      { title: 'Patients & Clinical', emoji: '🩺', features: [
        'Procedure management and configuration',
        'Clinical outcome tracking and success rates',
        'Treatment success metrics and procedure duration analytics',
      ]},
      { title: 'Billing & Finance', emoji: '💰', features: [
        'Invoice management with GST/tax configuration',
        'Insurance claim processing',
        'Expense tracking and cash reconciliation',
        'Financial reports and revenue analytics',
      ]},
      { title: 'Inventory & Pharmacy', emoji: '📦', features: [
        'Full supply chain: inventory, inter-branch transfers',
        'Vendor management and purchase orders',
        'GRN (Goods Receipt Notes) processing',
        'Stock audits, COGS tracking, and reorder alerts',
      ]},
      { title: 'Resources & Equipment', emoji: '🔧', features: [
        'Equipment setup and maintenance scheduling',
        'Resource utilization tracking',
        'Kiosk device management',
      ]},
      { title: 'Marketing & Outreach', emoji: '📣', features: [
        'Marketing dashboard with campaign analytics',
        'Referral tracking and recall campaigns',
        'Broadcast messaging and template management',
        'Automated reminder configuration',
      ]},
      { title: 'Programs & Loyalty', emoji: '🎁', features: [
        'Membership plan configuration',
        'Promotional code management',
        'Treatment packages and bundles',
        'Loyalty points program administration',
      ]},
      { title: 'AI & Insights', emoji: '🤖', features: [
        'AI-powered business intelligence dashboard',
        'Natural language business query interface',
        'No-show risk prediction',
        'Inventory demand forecasting and stockout alerts',
      ]},
      { title: 'Reports & Analytics', emoji: '📊', features: [
        'Multi-branch comparative reports',
        'MIS (Management Information System) reports',
        'Appointment analytics, demographic breakdowns',
        'Staff productivity and resource utilization metrics',
        'Peak hours analysis',
      ]},
      { title: 'HR & People', emoji: '👥', features: [
        'Staff onboarding and directory management',
        'Payroll, attendance, and roster management',
        'Leave management and performance tracking',
        'Task assignment and role access configuration',
      ]},
      { title: 'Settings', emoji: '⚙️', features: [
        'Clinic profile and branding settings',
        'Alert and notification configuration',
        'Audit log viewing for compliance',
      ]},
    ],
    extra: <ClinicAdminRoleTable />,
  },
  {
    id: 'super_admin',
    title: 'Super Admin Portal',
    icon: Shield,
    colorClass: 'text-scoring-poor',
    bgClass: 'bg-scoring-poor/5',
    borderClass: 'border-l-scoring-poor',
    badgeClass: 'bg-scoring-poor/10 text-scoring-poor',
    sections: [
      { title: 'Dashboard', emoji: '📊', features: [
        'System-wide analytics overview',
        'Active clinic and user counts',
        'Platform health metrics',
      ]},
      { title: 'User Management', emoji: '👥', features: [
        'User accounts: view, edit, deactivate',
        'Admin user management (Super Admin only)',
        'Staff and doctor management across clinics',
        'HR overview with cross-clinic data',
        'Role access guide and permission documentation',
      ]},
      { title: 'Clinic Management', emoji: '🏥', features: [
        'Create and configure clinics',
        'Branch setup and multi-clinic oversight',
        'Clinic activation/deactivation',
      ]},
      { title: 'Clinical Configuration', emoji: '🔬', features: [
        'Procedure categories and types (Super Admin only)',
        'Treatment protocols',
        'Lab test categories, service categories',
        'Resource types, appointment statuses',
      ]},
      { title: 'Pharmacy & Inventory', emoji: '💊', features: [
        'Drug master database',
        'HSN code management',
        'GST rate configuration',
        'Units of measure standardization',
      ]},
      { title: 'Coding & Compliance', emoji: '📋', features: [
        'ICD-10 code management',
        'Audit log viewer for all system activities',
      ]},
      { title: 'AI & Templates', emoji: '🤖', features: [
        'AI prompt management and versioning',
        'Report template creation and builder',
        'Doctor template assignments',
        'Message template library',
      ]},
      { title: 'Analytics', emoji: '📈', features: [
        'Platform-wide analytics dashboard',
        'Usage metrics across all clinics',
        'AI model performance tracking',
      ]},
    ],
    extra: <SuperAdminRoleTable />,
  },
  {
    id: 'consumer',
    title: 'Consumer Portal',
    icon: Smartphone,
    colorClass: 'text-scoring-average',
    bgClass: 'bg-scoring-average/5',
    borderClass: 'border-l-scoring-average',
    badgeClass: 'bg-scoring-average/10 text-scoring-average',
    sections: [
      { title: 'Dashboard', emoji: '📱', features: [
        'Personalized health summary and recent activity',
        'Quick access to upcoming appointments',
        'Notification center for reminders and updates',
      ]},
      { title: 'Scan', emoji: '📷', features: [
        'AI-powered skin analysis using smartphone camera',
        'Guided photo capture for facial, hair, and targeted skin scans',
        'Instant analysis results with health scoring',
      ]},
      { title: 'Reports & Prescriptions', emoji: '📄', features: [
        'View all analysis reports with detailed breakdowns',
        'Access doctor-issued prescriptions',
        'Download reports as PDF for sharing',
      ]},
      { title: 'Appointments', emoji: '📅', features: [
        'Book new appointments with preferred doctors',
        'View appointment history and upcoming schedule',
        'Cancel or reschedule appointments',
      ]},
      { title: 'Wallet & Loyalty', emoji: '💳', features: [
        'Digital wallet for prepaid consultations',
        'Wallet top-up and transaction history',
        'Loyalty points earning and redemption',
      ]},
      { title: 'Messages & Documents', emoji: '💬', features: [
        'Secure messaging with clinic staff',
        'Document upload and storage',
        'Medical history and consent forms',
      ]},
    ],
  },
  {
    id: 'kiosk',
    title: 'Kiosk Portal',
    icon: Monitor,
    colorClass: 'text-cyan-600',
    bgClass: 'bg-cyan-50',
    borderClass: 'border-l-cyan-500',
    badgeClass: 'bg-cyan-100 text-cyan-700',
    sections: [
      { title: 'Self-Service Scanning', emoji: '📷', features: [
        'Guided photo capture workflow with on-screen instructions',
        'Support for facial analysis, hair analysis, and targeted skin scans',
        'Auto-focus and lighting quality detection',
        'Image preview and retake options before submission',
      ]},
      { title: 'Clinic Integration', emoji: '🔗', features: [
        'Automatic patient identification via QR code or appointment lookup',
        'Results linked to patient\'s medical record',
        'Real-time notification to attending doctor when scan completes',
        'Session tracking for audit and billing purposes',
      ]},
      { title: 'Device Management', emoji: '🖥️', features: [
        'Kiosk activation and pairing with clinic branches',
        'Remote monitoring of kiosk status',
        'Automatic session timeout and privacy protection',
      ]},
    ],
  },
];

function buildStaffSections(): GuideSection[] {
  const staffRolesData: { role: StaffRole; features: string[] }[] = [
    { role: 'front_desk', features: ['Patient check-in & registration', 'Token/queue management', 'Appointment booking', 'Kiosk session initiation'] },
    { role: 'customer_support', features: ['Patient search & lookup', 'Appointment booking', 'Call logging & follow-ups', 'Reminder management'] },
    { role: 'nurse', features: ['Vitals recording', 'Case sheet editing', 'Lab order viewing', 'Report access', 'Prescription viewing'] },
    { role: 'paramedic', features: ['Vitals recording', 'Case sheet viewing', 'Patient check-in assistance'] },
    { role: 'lab_technician', features: ['Lab order management', 'Enter test results', 'Report viewing', 'Case sheet access'] },
    { role: 'pharmacist', features: ['View prescriptions', 'Dispense medications', 'Inventory management', 'Case sheet access'] },
    { role: 'technician', features: ['Equipment management', 'Kiosk management', 'Lab order viewing', 'Prescription access'] },
    { role: 'billing_staff', features: ['Invoice creation', 'Payment processing', 'Report viewing', 'Prescription access for billing'] },
    { role: 'marketing', features: ['Broadcast messaging', 'Template management', 'Reminder campaigns', 'Marketing analytics dashboard'] },
    { role: 'branch_admin', features: ['Full access to all staff features', 'Staff management', 'Branch-level configuration'] },
  ];
  return staffRolesData.map(({ role, features }) => ({
    title: STAFF_ROLE_LABELS[role],
    emoji: '👤',
    features,
  }));
}

// ===================== Sub-components =====================

function StaffPermissionMatrix() {
  const permissionKeys = Object.keys(
    (permissions as any)?.front_desk ?? {}
  ) as Array<keyof typeof permissions.front_desk>;
  const labels: Record<string, string> = {
    canViewPatients: 'View Patients', canCheckInPatients: 'Check-in', canManageTokens: 'Manage Tokens',
    canViewAppointments: 'View Appointments', canCreateAppointments: 'Create Appointments',
    canViewKiosks: 'View Kiosks', canStartKioskSessions: 'Start Kiosk', canManageStaff: 'Manage Staff',
    canManageKiosks: 'Manage Kiosks', canViewReports: 'View Reports', canViewCaseSheets: 'View Case Sheets',
    canEditCaseSheets: 'Edit Case Sheets', canViewPrescriptions: 'View Prescriptions',
    canCreatePrescriptions: 'Create Prescriptions', canRecordVitals: 'Record Vitals',
    canViewLabOrders: 'View Lab Orders', canEnterLabResults: 'Enter Lab Results',
    canDispenseMedications: 'Dispense Meds', canManageInventory: 'Manage Inventory',
    canViewInvoices: 'View Invoices', canCreateInvoices: 'Create Invoices',
    canProcessPayments: 'Process Payments', canSendBroadcasts: 'Send Broadcasts',
    canManageReminders: 'Manage Reminders', canViewMarketingDashboard: 'Marketing Dashboard',
    canViewSupportDashboard: 'Support Dashboard',
  };

  return (
    <div className="mt-6">
      <h4 className="text-sm font-semibold text-foreground mb-3">Staff Role Permission Matrix</h4>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-muted">
              <th className="text-left p-2 font-semibold sticky left-0 bg-muted min-w-[120px] border-r border-border">Permission</th>
              {ALL_STAFF_ROLES.map(r => (
                <th key={r} className="text-center p-1.5 font-medium min-w-[60px] text-[10px]">
                  {STAFF_ROLE_LABELS[r].split(' ').map((w, i) => <div key={i}>{w}</div>)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissionKeys.map((perm, idx) => (
              <tr key={perm} className={idx % 2 === 0 ? 'bg-card' : 'bg-muted/30'}>
                <td className={cn("p-2 font-medium text-[10px] sticky left-0 border-r border-border", idx % 2 === 0 ? 'bg-card' : 'bg-muted/30')}>
                  {labels[perm] || perm}
                </td>
                {ALL_STAFF_ROLES.map(r => (
                  <td key={r} className="text-center p-1.5">
                    {(permissions as any)[r]?.[perm]
                      ? <span className="text-scoring-excellent font-bold text-sm">✓</span>
                      : <span className="text-muted-foreground/30">—</span>
                    }
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ClinicAdminRoleTable() {
  const rows = [
    { role: 'owner' as const, level: '5 (Highest)', desc: 'Full access to all clinic operations and settings' },
    { role: 'manager' as const, level: '4', desc: 'Manages day-to-day operations, staff, and reporting' },
    { role: 'staff_admin' as const, level: '3', desc: 'Manages staff scheduling, onboarding, and HR functions' },
    { role: 'finance_admin' as const, level: '2', desc: 'Manages billing, invoices, expenses, and financial reports' },
    { role: 'operations_admin' as const, level: '1', desc: 'Manages appointments, resources, and operational workflows' },
  ];
  return (
    <div className="mt-6">
      <h4 className="text-sm font-semibold text-foreground mb-3">Clinic Admin Role Hierarchy</h4>
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-scoring-excellent/10">
              <th className="text-left p-2.5 font-semibold text-scoring-excellent">Role</th>
              <th className="text-left p-2.5 font-semibold text-scoring-excellent">Level</th>
              <th className="text-left p-2.5 font-semibold text-scoring-excellent">Description</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ role, level, desc }, i) => (
              <tr key={role} className={i % 2 === 0 ? 'bg-card' : 'bg-muted/30'}>
                <td className="p-2.5 font-semibold">{CLINIC_ADMIN_ROLE_LABELS[role]}</td>
                <td className="p-2.5">{level}</td>
                <td className="p-2.5 text-muted-foreground">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SuperAdminRoleTable() {
  const rows = [
    { role: 'super_admin' as const, level: '3 (Highest)', desc: 'Full system access including admin user management and master data' },
    { role: 'admin' as const, level: '2', desc: 'Clinical configuration, templates, analytics, and user management' },
    { role: 'analyst' as const, level: '1', desc: 'Read-only access to analytics, reports, and system data' },
  ];
  return (
    <div className="mt-6">
      <h4 className="text-sm font-semibold text-foreground mb-3">Super Admin Role Hierarchy</h4>
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-scoring-poor/10">
              <th className="text-left p-2.5 font-semibold text-scoring-poor">Role</th>
              <th className="text-left p-2.5 font-semibold text-scoring-poor">Level</th>
              <th className="text-left p-2.5 font-semibold text-scoring-poor">Capabilities</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ role, level, desc }, i) => (
              <tr key={role} className={i % 2 === 0 ? 'bg-card' : 'bg-muted/30'}>
                <td className="p-2.5 font-semibold">{ADMIN_ROLE_LABELS[role]}</td>
                <td className="p-2.5">{level}</td>
                <td className="p-2.5 text-muted-foreground">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ===================== Role → chapters mapping =====================

const ROLE_CHAPTER_MAP: Record<PortalRole, string[]> = {
  doctor: ['overview', 'doctor'],
  staff: ['overview', 'staff'],
  clinic_admin: ['overview', 'clinic_admin'],
  admin: ['overview', 'doctor', 'staff', 'clinic_admin', 'super_admin', 'consumer', 'kiosk'],
};

const ROLE_META: Record<PortalRole, { label: string; welcome: string; colorClass: string; bgClass: string }> = {
  doctor: {
    label: 'Doctor',
    welcome: 'Everything you need to manage consultations, AI analyses, and patient care.',
    colorClass: 'text-category-medicine',
    bgClass: 'bg-gradient-to-br from-category-medicine-light/40 to-category-medicine-light/10',
  },
  staff: {
    label: 'Staff',
    welcome: 'Your role-specific workstation guide — tools, permissions, and workflows.',
    colorClass: 'text-category-cosmetic',
    bgClass: 'bg-gradient-to-br from-category-cosmetic-light/40 to-category-cosmetic-light/10',
  },
  clinic_admin: {
    label: 'Clinic Admin',
    welcome: 'Complete guide to clinic operations, billing, inventory, HR, and analytics.',
    colorClass: 'text-scoring-excellent',
    bgClass: 'bg-gradient-to-br from-scoring-excellent/5 to-scoring-excellent/2',
  },
  admin: {
    label: 'Super Admin',
    welcome: 'Full platform documentation — all portals, roles, and configurations.',
    colorClass: 'text-scoring-poor',
    bgClass: 'bg-gradient-to-br from-scoring-poor/5 to-scoring-poor/2',
  },
};

// ===================== Expandable Feature Card =====================

function FeatureCard({
  section,
  borderClass,
  openSlug,
}: {
  section: GuideSection;
  borderClass: string;
  openSlug?: string | null;
}) {
  const slug = slugify(section.title);
  const [open, setOpen] = useState(false);
  const previewCount = 2;
  const cardRef = useRef<HTMLDivElement>(null);

  // Auto-open + scroll when this card matches the requested deep-link slug.
  useEffect(() => {
    if (openSlug && openSlug === slug) {
      setOpen(true);
      // Delay so chapter layout is in place before scrolling.
      const t = setTimeout(() => {
        cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => clearTimeout(t);
    }
  }, [openSlug, slug]);

  return (
    <div
      ref={cardRef}
      id={sectionElId(section.title)}
      data-section-slug={slug}
      className={cn(
        "border-l-4 rounded-lg bg-card p-3 mb-2 transition-all scroll-mt-24",
        borderClass,
        openSlug === slug && "ring-2 ring-primary/40"
      )}
    >
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full text-left group"
      >
        <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <span>{section.emoji}</span>
          <span>{section.title}</span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
            {section.features.length}
          </Badge>
        </h4>
        <ChevronDown className={cn(
          "h-4 w-4 text-muted-foreground transition-transform duration-200",
          open && "rotate-180"
        )} />
      </button>

      <AnimatePresence initial={false}>
        {!open && (
          <motion.ul
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="mt-2 space-y-0.5 text-xs text-muted-foreground pl-7"
          >
            {section.features.slice(0, previewCount).map((f, i) => (
              <li key={i} className="list-disc">{f}</li>
            ))}
            {section.features.length > previewCount && (
              <li className="list-none text-primary/70 text-[11px]">
                +{section.features.length - previewCount} more...
              </li>
            )}
          </motion.ul>
        )}
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-2 space-y-0.5 text-xs text-muted-foreground pl-7"
          >
            {section.features.map((f, i) => (
              <li key={i} className="list-disc">{f}</li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

// ===================== Chapter Block =====================

function ChapterBlock({ chapter, openSlug }: { chapter: GuideChapter; openSlug?: string | null }) {
  const Icon = chapter.icon;
  return (
    <section id={`chapter-${chapter.id}`} className="mb-8 scroll-mt-20">
      <div className={cn("flex items-center gap-3 mb-4 p-3 rounded-xl", chapter.bgClass)}>
        <div className={cn("p-2 rounded-lg bg-card border border-border shadow-sm")}>
          <Icon className={cn("h-5 w-5", chapter.colorClass)} />
        </div>
        <div>
          <h2 className={cn("text-lg font-bold", chapter.colorClass)}>{chapter.title}</h2>
        </div>
      </div>
      <div className="space-y-1">
        {chapter.sections.map((section, i) => (
          <FeatureCard key={i} section={section} borderClass={chapter.borderClass} openSlug={openSlug} />
        ))}
      </div>
      {chapter.extra}
    </section>
  );
}

// ===================== Sidebar TOC =====================

function SidebarTOC({ chapters, activeId }: { chapters: GuideChapter[]; activeId: string | null }) {
  return (
    <nav className="space-y-1">
      {chapters.map(ch => {
        const Icon = ch.icon;
        const isActive = activeId === ch.id;
        return (
          <a
            key={ch.id}
            href={`#chapter-${ch.id}`}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(`chapter-${ch.id}`)?.scrollIntoView({ behavior: 'smooth' });
            }}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors",
              isActive
                ? "bg-primary/10 text-primary font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{ch.title}</span>
          </a>
        );
      })}
    </nav>
  );
}

// ===================== Main Export =====================

interface UserGuideContentProps {
  portalRole?: PortalRole;
  /** Deep-link: chapter id to scroll to on mount. */
  initialChapter?: string | null;
  /** Deep-link: section slug to auto-expand + highlight. */
  initialSectionSlug?: string | null;
}

function splitFeature(text: string): { head: string; body?: string } {
  const dashIdx = text.indexOf(' — ');
  if (dashIdx > 0) return { head: text.slice(0, dashIdx), body: text.slice(dashIdx + 3) };
  const arrowIdx = text.indexOf(' → ');
  if (arrowIdx > 0) return { head: text.slice(0, arrowIdx), body: text.slice(arrowIdx + 3) };
  const colonIdx = text.indexOf(': ');
  if (colonIdx > 0 && colonIdx < 36) return { head: text.slice(0, colonIdx), body: text.slice(colonIdx + 2) };
  return { head: text };
}

export const UserGuideContent = forwardRef<HTMLDivElement, UserGuideContentProps>(
  ({ portalRole = 'admin', initialChapter, initialSectionSlug }, ref) => {
    const [search, setSearch] = useState('');
    const allChapters = useMemo(() => buildChapters(), []);

    const allowedIds = ROLE_CHAPTER_MAP[portalRole];
    const meta = ROLE_META[portalRole];

    const roleChapters = useMemo(
      () => allChapters.filter((ch) => allowedIds.includes(ch.id)),
      [allChapters, allowedIds],
    );

    const [selectedChapterId, setSelectedChapterId] = useState<string>(
      () => initialChapter || roleChapters[0]?.id || 'overview',
    );
    const [selectedSection, setSelectedSection] = useState<string>(() => {
      if (initialSectionSlug) return initialSectionSlug;
      const ch = roleChapters.find((c) => c.id === (initialChapter || roleChapters[0]?.id));
      return ch?.sections[0] ? slugify(ch.sections[0].title) : 'all';
    });

    useEffect(() => {
      if (initialChapter && roleChapters.some((c) => c.id === initialChapter)) {
        setSelectedChapterId(initialChapter);
        const ch = roleChapters.find((c) => c.id === initialChapter);
        setSelectedSection(initialSectionSlug || (ch?.sections[0] ? slugify(ch.sections[0].title) : 'all'));
      }
    }, [initialChapter, initialSectionSlug, roleChapters]);

    const filteredChapters = useMemo(() => {
      if (!search.trim()) return roleChapters;
      const q = search.toLowerCase();
      return roleChapters
        .map((ch) => {
          const matchingSections = ch.sections.filter(
            (s) => s.title.toLowerCase().includes(q) || s.features.some((f) => f.toLowerCase().includes(q)),
          );
          if (matchingSections.length > 0 || ch.title.toLowerCase().includes(q)) {
            return { ...ch, sections: matchingSections.length > 0 ? matchingSections : ch.sections };
          }
          return null;
        })
        .filter(Boolean) as GuideChapter[];
    }, [roleChapters, search]);

    const activeChapter =
      filteredChapters.find((c) => c.id === selectedChapterId) ?? filteredChapters[0] ?? null;

    const visibleSections = useMemo(() => {
      if (!activeChapter) return [];
      if (search.trim() || selectedSection === 'all') return activeChapter.sections;
      const match = activeChapter.sections.filter((s) => slugify(s.title) === selectedSection);
      return match.length > 0 ? match : activeChapter.sections.slice(0, 1);
    }, [activeChapter, search, selectedSection]);

    const selectChapter = (ch: GuideChapter) => {
      setSelectedChapterId(ch.id);
      setSelectedSection(ch.sections[0] ? slugify(ch.sections[0].title) : 'all');
    };

    return (
      <>
        <style>{printStyles}</style>
        <div ref={ref} className="user-guide-content flex flex-col gap-3">
          {/* Top Role / Chapter Tabs + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 no-print">
            <div className="flex flex-wrap gap-1.5">
              {filteredChapters.map((ch) => {
                const Icon = ch.icon;
                const active = activeChapter?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => selectChapter(ch)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {ch.title}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-52">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search features…"
                className="pl-8 pr-7 h-8 text-xs bg-muted/30"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>
          </div>

          {!activeChapter ? (
            <div className="text-center py-12 text-muted-foreground">
              <Search className="h-8 w-8 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No matching features found.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-[220px_1fr] gap-4 h-[calc(100vh-250px)] min-h-[400px] max-h-[540px]">
              {/* Left Pane: Section Navigator */}
              <div className="space-y-1 overflow-y-auto pr-2 border-r border-border/60 h-full no-print">
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                  <span>{activeChapter.title}</span>
                  <button
                    onClick={() => setSelectedSection('all')}
                    className={cn(
                      'text-[10px] underline-offset-2 hover:underline',
                      selectedSection === 'all' ? 'text-primary font-bold' : 'text-muted-foreground',
                    )}
                  >
                    View all
                  </button>
                </div>

                {activeChapter.sections.map((s, idx) => {
                  const slug = slugify(s.title);
                  const active = !search.trim() && (selectedSection === slug || (selectedSection !== 'all' && visibleSections[0]?.title === s.title));
                  return (
                    <button
                      key={slug}
                      onClick={() => setSelectedSection(slug)}
                      className={cn(
                        'w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors flex items-center justify-between gap-2',
                        active ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted',
                      )}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className={cn(
                            'shrink-0 w-5 h-5 rounded-full text-[10px] font-semibold flex items-center justify-center',
                            active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate font-medium">{s.title}</span>
                      </span>
                      <span className={cn('text-[10px] shrink-0', active ? 'opacity-80' : 'text-muted-foreground')}>
                        {s.features.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Pane: Visual Cheat-Sheet Feature Tiles */}
              <div className="overflow-y-auto pr-1 space-y-3 h-full content-start">
                {visibleSections.map((section, i) => (
                  <div
                    key={i}
                    id={sectionElId(section.title)}
                    className="rounded-xl border border-border bg-card p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{section.emoji}</span>
                        <div>
                          <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
                          <p className="text-[11px] text-muted-foreground">{activeChapter.title}</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className={cn('text-[11px]', meta.colorClass)}>
                        {section.features.length} capabilities
                      </Badge>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {section.features.map((f, fi) => {
                        const { head, body } = splitFeature(f);
                        return (
                          <div
                            key={fi}
                            className={cn(
                              'rounded-lg border border-border/70 bg-muted/25 p-2.5 border-l-2',
                              activeChapter.borderClass,
                            )}
                          >
                            <div className="text-xs font-semibold text-foreground leading-snug">{head}</div>
                            {body && (
                              <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{body}</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {activeChapter.extra && (
                  <div className="pt-1">{activeChapter.extra}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </>
    );
  },
);

UserGuideContent.displayName = 'UserGuideContent';
