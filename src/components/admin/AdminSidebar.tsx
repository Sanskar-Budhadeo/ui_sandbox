import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, UserCheck, MessageSquare, FileText, BarChart3, Settings, Brain, 
  ShieldCheck, UserCog, Boxes, Layers, Building2, PenTool, FileCheck,
  FlaskConical, CalendarCheck, Hash, Percent, Pill, Stethoscope, Ruler, Wrench, Tag,
  ChevronDown, ChevronRight, Briefcase, KeyRound, BookOpen, AlertTriangle, Activity, ClipboardCheck,
  Megaphone, ExternalLink, Upload, Terminal, CreditCard, Rocket, LifeBuoy, Search, Database
, FileStack, RotateCcw, Monitor, GitBranch, Bell } from 'lucide-react';
import { supabaseEnvName } from '@/lib/env/supabaseEnvironment';
import { cn } from '@/lib/utils';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { AdminRole, AdminCapability, hasAdminRole, hasAdminCapability, isRestrictedAdminRole } from '@/config/roleConfig';
import { useState, useEffect, useMemo } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredRole?: AdminRole;
  capability?: AdminCapability;
  external?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
  defaultOpen?: boolean;
}

const navigationSections: NavSection[] = [
  {
    title: 'Dashboard',
    defaultOpen: true,
    items: [
      { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Deployment KPIs', href: '/admin/deployment', capability: 'deployment' as AdminCapability, icon: Rocket },
      { name: 'Portals', href: '/admin/portals', icon: ExternalLink },
    ]
  },
  {
    title: 'User Management',
    defaultOpen: true,
    items: [
      { name: 'Users', href: '/admin/users', capability: 'users' as AdminCapability, icon: Users },
      { name: 'Admin Users', href: '/admin/admins', icon: ShieldCheck, requiredRole: 'super_admin' as AdminRole },
      { name: 'Staff', href: '/admin/staff', capability: 'staff' as AdminCapability, icon: UserCog },
      { name: 'Doctors', href: '/admin/doctors', capability: 'doctors' as AdminCapability, icon: UserCheck },
      { name: 'GP Management', href: '/admin/gp-management', capability: 'gps' as AdminCapability, icon: Stethoscope, requiredRole: 'super_admin' as AdminRole },
      { name: 'HR Overview', href: '/admin/hr-overview', capability: 'staff' as AdminCapability, icon: Briefcase },
      { name: 'Role Access Guide', href: '/admin/role-access', capability: 'docs' as AdminCapability, icon: KeyRound },
    ]
  },
  {
    title: 'Support',
    items: [
      { name: 'Support Tickets', href: '/admin/support-tickets', capability: 'support' as AdminCapability, icon: LifeBuoy },
    ]
  },
  {
    title: 'Clinic Management',
    items: [
      { name: 'Clinics', href: '/admin/clinics', capability: 'clinics' as AdminCapability, icon: Building2 },
      { name: 'Onboarding Checklist', href: '/admin/clinic-onboarding-checklist', capability: 'clinics' as AdminCapability, icon: ClipboardCheck },
      { name: 'Kiosks', href: '/admin/kiosks', capability: 'clinics' as AdminCapability, icon: Monitor },
      { name: 'Clinic Documents', href: '/admin/clinic-documents', capability: 'clinics' as AdminCapability, icon: FileStack },
      { name: 'Data Explorer', href: '/admin/data-explorer', capability: 'clinics' as AdminCapability, icon: Database },
      { name: 'Historical Imports', href: '/admin/historical-imports', capability: 'clinics' as AdminCapability, icon: FileStack },
      { name: 'Bulk Import Rollback', href: '/admin/bulk-imports', capability: 'clinics' as AdminCapability, icon: RotateCcw, requiredRole: 'super_admin' as AdminRole },
    ]
  },
  {
    title: 'Clinical Configuration',
    items: [
      { name: 'Standard Clinic Masters', href: '/admin/standard-masters', icon: BookOpen, requiredRole: 'super_admin' as AdminRole },
      { name: 'Procedure Categories', href: '/admin/procedure-categories', capability: 'clinical_config' as AdminCapability, icon: Layers, requiredRole: 'super_admin' as AdminRole },
      { name: 'Procedure Types', href: '/admin/procedure-types', capability: 'clinical_config' as AdminCapability, icon: Boxes, requiredRole: 'super_admin' as AdminRole },
      { name: 'Treatment Protocols', href: '/admin/treatment-protocols', capability: 'clinical_config' as AdminCapability, icon: FileCheck, requiredRole: 'admin' as AdminRole },
      { name: 'Lab Test Categories', href: '/admin/lab-categories', capability: 'clinical_config' as AdminCapability, icon: FlaskConical, requiredRole: 'admin' as AdminRole },
      { name: 'Service Categories', href: '/admin/service-categories', capability: 'clinical_config' as AdminCapability, icon: Tag, requiredRole: 'admin' as AdminRole },
      { name: 'Resource Types', href: '/admin/resource-types', capability: 'clinical_config' as AdminCapability, icon: Wrench, requiredRole: 'admin' as AdminRole },
      { name: 'Appointment Statuses', href: '/admin/appointment-statuses', capability: 'clinical_config' as AdminCapability, icon: CalendarCheck, requiredRole: 'admin' as AdminRole },
    ]
  },
  {
    title: 'Pharmacy & Inventory',
    items: [
      { name: 'Drug Master', href: '/admin/drug-master', capability: 'pharmacy' as AdminCapability, icon: Pill, requiredRole: 'admin' as AdminRole },
      { name: 'HSN Codes', href: '/admin/hsn-codes', capability: 'pharmacy' as AdminCapability, icon: Hash, requiredRole: 'admin' as AdminRole },
      { name: 'GST Rates', href: '/admin/gst-rates', capability: 'pharmacy' as AdminCapability, icon: Percent, requiredRole: 'admin' as AdminRole },
      { name: 'Units of Measure', href: '/admin/units', capability: 'pharmacy' as AdminCapability, icon: Ruler, requiredRole: 'admin' as AdminRole },
      { name: 'Prescription Languages', href: '/admin/prescription-languages', capability: 'pharmacy' as AdminCapability, icon: Ruler, requiredRole: 'admin' as AdminRole },
    ]
  },
  {
    title: 'Coding & Compliance',
    items: [
      { name: 'ICD-10 Codes', href: '/admin/icd-codes', icon: Stethoscope, requiredRole: 'admin' as AdminRole },
      { name: 'App Notifications', href: '/admin/app-notifications', icon: Bell, requiredRole: 'admin' as AdminRole },
      { name: 'Audit Logs', href: '/admin/audit-logs', capability: 'audit' as AdminCapability, icon: FileText, requiredRole: 'admin' as AdminRole },
    ]
  },
  {
    title: 'AI & Templates',
    items: [
      { name: 'AI Prompts', href: '/admin/prompts', icon: MessageSquare },
      { name: 'AI Prompts & Report Studio', href: '/admin/report-studio', icon: Brain },
      { name: 'AI Model Audit', href: '/admin/ai-model-audit', icon: Activity, requiredRole: 'super_admin' as AdminRole },
      { name: 'API Key Health', href: '/admin/api-key-health', icon: Activity, requiredRole: 'super_admin' as AdminRole },
      { name: 'AnythingLLM Hub', href: '/admin/anythingllm', icon: Brain, requiredRole: 'super_admin' as AdminRole },
      { name: 'Report Templates', href: '/admin/templates', icon: FileText },
      { name: 'Template Builder', href: '/admin/template-builder', icon: PenTool, requiredRole: 'admin' as AdminRole },
      { name: 'Doctor Templates', href: '/admin/doctor-templates', icon: FileCheck, requiredRole: 'admin' as AdminRole },
      { name: 'Message Templates', href: '/admin/message-templates', capability: 'templates' as AdminCapability, icon: MessageSquare, requiredRole: 'admin' as AdminRole },
      { name: 'AI Embeddings', href: '/admin/embeddings', icon: Brain, requiredRole: 'admin' as AdminRole },
    ]

  },
  {
    title: 'Platform Control',
    items: [
      { name: 'Platform Health', href: '/admin/platform-health', icon: Activity, requiredRole: 'super_admin' as AdminRole },
      { name: 'Performance', href: '/admin/performance', icon: Activity, requiredRole: 'super_admin' as AdminRole },
      { name: 'Subscriptions & Plans', href: '/admin/subscriptions', icon: CreditCard, requiredRole: 'super_admin' as AdminRole },
      { name: 'WhatsApp Fleet', href: '/admin/whatsapp-partner', icon: MessageSquare, requiredRole: 'super_admin' as AdminRole },
      { name: 'WhatsApp & AI Clinics', href: '/admin/whatsapp-clinics', icon: MessageSquare, requiredRole: 'super_admin' as AdminRole },
      { name: 'Compliance & Data', href: '/admin/compliance', icon: ShieldCheck, requiredRole: 'super_admin' as AdminRole },
      { name: 'Tenant Operations', href: '/admin/tenant-ops', icon: Building2, requiredRole: 'super_admin' as AdminRole },
    ]
  },
  {
    title: 'Developer',
    items: [
      { name: 'Voice API Console', href: '/admin/voice-api', icon: Terminal, requiredRole: 'super_admin' as AdminRole },
      { name: 'Environment', href: '/admin/environment', icon: Database, requiredRole: 'super_admin' as AdminRole },
      ...(supabaseEnvName === 'dev'
        ? [{ name: 'Release Console', href: '/admin/release-console', icon: GitBranch, requiredRole: 'super_admin' as AdminRole }]
        : []),
    ]
  },

  {
    title: 'Analytics',
    items: [
      { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },

    ]
  },
  {
    title: 'Documentation',
    items: [
      { name: 'User Guide', href: '/admin/user-guide', capability: 'docs' as AdminCapability, icon: BookOpen },
      { name: 'Clinical Trials Docs', href: '/admin/clinical-trials-docs', icon: FileCheck },
      { name: 'Trial Applications', href: '/admin/clinical-trials/applications', icon: ClipboardCheck, requiredRole: 'super_admin' as AdminRole },
      { name: 'Trial Subjects', href: '/admin/clinical-trials/subjects', icon: Users },
      { name: 'Adverse Events', href: '/admin/clinical-trials/adverse-events', icon: AlertTriangle },
      { name: 'Concordance', href: '/admin/clinical-trials/concordance', icon: BarChart3 },
      { name: 'Trial Dashboard', href: '/admin/clinical-trials/dashboard', icon: Activity },
    ]
  },
  {
    title: 'Marketing Kit',
    items: [
      { name: 'Upload Assets', href: '/admin/marketing-assets', icon: Upload, requiredRole: 'super_admin' as AdminRole },
      { name: 'Marketing Hub', href: '/marketing/index.html', icon: Megaphone, external: true },
      { name: 'Pitch Deck', href: '/marketing/pitch-deck.html', icon: FileText, external: true },
      { name: 'Social Posts', href: '/marketing/social-posts.html', icon: ExternalLink, external: true },
    ]
  },
  {
    title: 'Settings',
    items: [
      { name: 'Settings', href: '/admin/settings', icon: Settings, requiredRole: 'admin' as AdminRole },
    ]
  }
];

export const AdminSidebar = () => {
  const { adminRole, loading } = useAdminAuth();
  const location = useLocation();
  const currentPath = location.pathname;
  
  const canAccess = (item: NavItem) => {
    // While loading, show all items (don't hide them)
    if (loading || !adminRole) return true;
    const userRole = adminRole as AdminRole;
    // Lateral roles (capability whitelist) only see items tagged with their capabilities
    if (isRestrictedAdminRole(userRole)) return hasAdminCapability(userRole, item.capability);
    if (!item.requiredRole) return true;
    return hasAdminRole(userRole, item.requiredRole);
  };


  // Filter sections to only show those with accessible items
  const accessibleSections = useMemo(() => 
    navigationSections.map(section => ({
      ...section,
      items: section.items.filter(item => canAccess(item))
    })).filter(section => section.items.length > 0),
    [adminRole, loading]
  );

  // Initialize open sections based on current route and defaultOpen
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navigationSections.forEach(section => {
      // Open section if it contains the current route OR has defaultOpen
      const hasActiveItem = section.items.some(item => currentPath === item.href);
      initial[section.title] = section.defaultOpen ?? hasActiveItem;
    });
    return initial;
  });
  
  // Keep section open when navigating to an item within it
  useEffect(() => {
    accessibleSections.forEach(section => {
      const hasActiveItem = section.items.some(item => currentPath === item.href);
      if (hasActiveItem && !openSections[section.title]) {
        setOpenSections(prev => ({ ...prev, [section.title]: true }));
      }
    });
  }, [currentPath, accessibleSections]);

  const toggleSection = (title: string) => {
    setOpenSections(prev => ({ ...prev, [title]: !prev[title] }));
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-64 bg-card border-r border-border overflow-y-auto hidden md:block">
      <div className="p-3">
        <nav className="space-y-1">
          {accessibleSections.map(section => (
            <Collapsible
              key={section.title}
              open={openSections[section.title]}
              onOpenChange={() => toggleSection(section.title)}
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors">
                <span>{section.title}</span>
                {openSections[section.title] ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-0.5 mt-1">
                {section.items.map(item => (
                  item.external ? (
                    <a
                      key={item.name}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors text-muted-foreground hover:text-foreground hover:bg-muted"
                    >
                      <item.icon className="mr-3 h-4 w-4" />
                      {item.name}
                      <ExternalLink className="ml-auto h-3 w-3 opacity-60" />
                    </a>
                  ) : (
                    <NavLink
                      key={item.name}
                      to={item.href}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                        )
                      }
                    >
                      <item.icon className="mr-3 h-4 w-4" />
                      {item.name}
                    </NavLink>
                  )
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </nav>
      </div>
    </aside>
  );
};
