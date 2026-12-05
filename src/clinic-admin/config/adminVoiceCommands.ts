import { VoiceCommand } from '@/contexts/VoiceNavigationContext';

export const adminVoiceCommands: VoiceCommand[] = [
  // Dashboard
  { patterns: ['dashboard', 'go to dashboard', 'home', 'main page'], action: 'navigate', route: '/clinic-admin', confirmation: 'Opening admin dashboard' },

  // Appointments & Queue
  { patterns: ['queue', 'queue management', 'patient queue'], action: 'navigate', route: '/clinic-admin/queue', confirmation: 'Opening queue management' },
  { patterns: ['resource calendar', 'calendar'], action: 'navigate', route: '/clinic-admin/resource-calendar', confirmation: 'Opening resource calendar' },
  { patterns: ['booking templates', 'appointment templates'], action: 'navigate', route: '/clinic-admin/appointment-templates', confirmation: 'Opening booking templates' },

  // Patients & Clinical
  { patterns: ['manage procedures', 'procedures'], action: 'navigate', route: '/clinic-admin/procedures', confirmation: 'Opening procedures' },
  { patterns: ['documents', 'clinical documents'], action: 'navigate', route: '/clinic-admin/documents', confirmation: 'Opening documents' },
  { patterns: ['clinical outcomes'], action: 'navigate', route: '/clinic-admin/clinical-outcomes', confirmation: 'Opening clinical outcomes' },

  // Billing & Finance
  { patterns: ['billing', 'billing page'], action: 'navigate', route: '/clinic-admin/billing', confirmation: 'Opening billing' },
  { patterns: ['invoices', 'invoice list'], action: 'navigate', route: '/clinic-admin/invoices', confirmation: 'Opening invoices' },
  { patterns: ['insurance claims', 'claims'], action: 'navigate', route: '/clinic-admin/insurance-claims', confirmation: 'Opening insurance claims' },
  { patterns: ['expenses', 'expense management'], action: 'navigate', route: '/clinic-admin/expenses', confirmation: 'Opening expenses' },
  { patterns: ['cash reconciliation', 'cash register'], action: 'navigate', route: '/clinic-admin/cash-reconciliation', confirmation: 'Opening cash reconciliation' },
  { patterns: ['gst reports', 'gst'], action: 'navigate', route: '/clinic-admin/gst-reports', confirmation: 'Opening GST reports' },

  // Inventory & Pharmacy
  { patterns: ['inventory', 'inventory management', 'stock'], action: 'navigate', route: '/clinic-admin/inventory', confirmation: 'Opening inventory' },
  { patterns: ['branch transfers', 'transfers'], action: 'navigate', route: '/clinic-admin/inventory-transfers', confirmation: 'Opening branch transfers' },
  { patterns: ['consumables map', 'consumables'], action: 'navigate', route: '/clinic-admin/consumables-map', confirmation: 'Opening consumables map' },
  { patterns: ['dispensing', 'pharmacy dispensing'], action: 'navigate', route: '/clinic-admin/dispensing', confirmation: 'Opening dispensing' },
  { patterns: ['vendors', 'vendor management'], action: 'navigate', route: '/clinic-admin/vendors', confirmation: 'Opening vendors' },
  { patterns: ['purchase orders', 'orders'], action: 'navigate', route: '/clinic-admin/purchase-orders', confirmation: 'Opening purchase orders' },
  { patterns: ['goods received', 'grn'], action: 'navigate', route: '/clinic-admin/grn', confirmation: 'Opening goods received' },
  { patterns: ['stock audits', 'audits'], action: 'navigate', route: '/clinic-admin/stock-audits', confirmation: 'Opening stock audits' },
  { patterns: ['stock ledger', 'ledger'], action: 'navigate', route: '/clinic-admin/stock-ledger', confirmation: 'Opening stock ledger' },

  // Resources & Equipment
  { patterns: ['resources', 'resource setup'], action: 'navigate', route: '/clinic-admin/resources', confirmation: 'Opening resources' },
  { patterns: ['maintenance', 'equipment maintenance'], action: 'navigate', route: '/clinic-admin/maintenance', confirmation: 'Opening maintenance' },
  { patterns: ['equipment', 'equipment management'], action: 'navigate', route: '/clinic-admin/equipment', confirmation: 'Opening equipment' },

  // Marketing & Outreach
  { patterns: ['marketing', 'marketing dashboard'], action: 'navigate', route: '/clinic-admin/marketing', confirmation: 'Opening marketing' },
  { patterns: ['broadcasts', 'broadcast messages'], action: 'navigate', route: '/clinic-admin/broadcasts', confirmation: 'Opening broadcasts' },
  { patterns: ['message templates', 'templates'], action: 'navigate', route: '/clinic-admin/templates', confirmation: 'Opening message templates' },
  { patterns: ['automated reminders', 'reminders'], action: 'navigate', route: '/clinic-admin/automated-reminders', confirmation: 'Opening automated reminders' },
  { patterns: ['referrals', 'referral management'], action: 'navigate', route: '/clinic-admin/referrals', confirmation: 'Opening referrals' },

  // Programs & Loyalty
  { patterns: ['memberships', 'membership programs'], action: 'navigate', route: '/clinic-admin/memberships', confirmation: 'Opening memberships' },
  { patterns: ['promo codes', 'promotions'], action: 'navigate', route: '/clinic-admin/promo-codes', confirmation: 'Opening promo codes' },
  { patterns: ['packages', 'treatment packages'], action: 'navigate', route: '/clinic-admin/packages', confirmation: 'Opening packages' },
  { patterns: ['loyalty', 'loyalty programs'], action: 'navigate', route: '/clinic-admin/loyalty', confirmation: 'Opening loyalty programs' },

  // AI & Insights
  { patterns: ['ai dashboard', 'ai insights'], action: 'navigate', route: '/clinic-admin/ai-insights', confirmation: 'Opening AI insights' },
  { patterns: ['business query', 'ai query'], action: 'navigate', route: '/clinic-admin/ai-query', confirmation: 'Opening business query' },
  { patterns: ['no show risk', 'no show predictions'], action: 'navigate', route: '/clinic-admin/no-show-risk', confirmation: 'Opening no-show predictions' },

  // Reports & Analytics
  { patterns: ['reports', 'mis reports', 'analytics'], action: 'navigate', route: '/clinic-admin/reports', confirmation: 'Opening MIS reports' },
  { patterns: ['multi branch', 'branch overview'], action: 'navigate', route: '/clinic-admin/multi-branch', confirmation: 'Opening multi-branch overview' },
  { patterns: ['appointment reports'], action: 'navigate', route: '/clinic-admin/appointment-reports', confirmation: 'Opening appointment reports' },
  { patterns: ['patient demographics', 'demographics'], action: 'navigate', route: '/clinic-admin/patient-demographics', confirmation: 'Opening patient demographics' },
  { patterns: ['staff productivity'], action: 'navigate', route: '/clinic-admin/staff-productivity', confirmation: 'Opening staff productivity' },

  // HR & People
  { patterns: ['staff management', 'staff directory', 'staff'], action: 'navigate', route: '/clinic-admin/staff', confirmation: 'Opening staff management' },
  { patterns: ['staff onboarding', 'onboard staff'], action: 'navigate', route: '/clinic-admin/staff-onboarding', confirmation: 'Opening staff onboarding' },
  { patterns: ['hr payroll', 'payroll', 'hr'], action: 'navigate', route: '/clinic-admin/hr-payroll', confirmation: 'Opening HR & payroll' },
  { patterns: ['leave management', 'leaves'], action: 'navigate', route: '/clinic-admin/leave-management', confirmation: 'Opening leave management' },
  { patterns: ['staff rosters', 'rosters'], action: 'navigate', route: '/clinic-admin/staff-rosters', confirmation: 'Opening staff rosters' },
  { patterns: ['performance', 'performance dashboard'], action: 'navigate', route: '/clinic-admin/performance', confirmation: 'Opening performance' },

  // Settings
  { patterns: ['settings', 'clinic settings', 'configuration'], action: 'navigate', route: '/clinic-admin/settings', confirmation: 'Opening settings' },
  { patterns: ['audit logs', 'logs'], action: 'navigate', route: '/clinic-admin/audit-logs', confirmation: 'Opening audit logs' },
  { patterns: ['alert settings', 'alerts'], action: 'navigate', route: '/clinic-admin/alert-settings', confirmation: 'Opening alert settings' },

  // Sign out
  { patterns: ['sign out', 'log out', 'logout', 'sign off'], action: 'action', actionType: 'signout', confirmation: 'Signing out' },
];
