/**
 * Catalog of all toggleable navigation items across the Doctor,
 * Staff, and Clinic-Admin portals. Used by Access Management
 * (clinic owner only) to control which routes are visible per role.
 *
 * Missing rows in `clinic_role_access` default to ENABLED so that
 * existing clinics keep working until the owner explicitly hides
 * a section.
 */

export type PortalKey = 'doctor' | 'staff' | 'admin';

export interface PortalRouteDef {
  key: string;        // unique key persisted in DB
  label: string;
  href: string;       // canonical href used for path-matching
  group: string;
  /** If true, cannot be toggled off (e.g. Calendar home pages). */
  required?: boolean;
}

export interface RoleDef {
  key: string;
  label: string;
  portal: PortalKey;
  description?: string;
}

/* -------------------- ROLE REGISTRY -------------------- */

export const ROLES: RoleDef[] = [
  // Doctor portal
  { key: 'doctor', label: 'Doctor', portal: 'doctor', description: 'Practising doctor / clinician' },

  // Staff portal
  { key: 'billing_staff', label: 'Billing Staff', portal: 'staff' },
  { key: 'branch_admin', label: 'Branch Admin', portal: 'staff' },
  { key: 'customer_support', label: 'Customer Support', portal: 'staff' },
  { key: 'front_desk', label: 'Front Desk', portal: 'staff' },
  { key: 'lab_technician', label: 'Lab Technician', portal: 'staff' },
  { key: 'marketing', label: 'Marketing Staff', portal: 'staff' },
  { key: 'nurse', label: 'Nurse', portal: 'staff' },
  { key: 'paramedic', label: 'Paramedic', portal: 'staff' },
  { key: 'pharmacist', label: 'Pharmacist', portal: 'staff' },

  // Clinic Admin portal
  { key: 'finance_admin', label: 'Finance Admin', portal: 'admin' },
  { key: 'manager', label: 'Manager', portal: 'admin' },
  { key: 'operations_admin', label: 'Operations Admin', portal: 'admin' },
  { key: 'owner', label: 'Owner', portal: 'admin', description: 'Clinic owner — full access (non-toggleable)' },
  { key: 'staff_admin', label: 'Staff Admin', portal: 'admin' },
];

/* -------------------- DOCTOR PORTAL ROUTES -------------------- */

export const doctorPortalRoutesV2: PortalRouteDef[] = [
  { key: 'doctor:calendar', label: 'Calendar', href: '/doctor', group: 'Home', required: true },
  { key: 'doctor:dashboard', label: 'Dashboard', href: '/doctor/dashboard', group: 'Home' },
  { key: 'doctor:appointments', label: 'Appointments', href: '/doctor/appointments', group: 'Appointments' },
  { key: 'doctor:new-session', label: 'New Session', href: '/doctor/new-session', group: 'Appointments' },
  { key: 'doctor:tele-consultations', label: 'Tele-Consult', href: '/doctor/tele-consultations', group: 'Appointments' },
  { key: 'doctor:patients', label: 'Patients', href: '/doctor/patients', group: 'Patients' },
  { key: 'doctor:schedule', label: 'Schedule', href: '/doctor/schedule', group: 'Appointments' },
  { key: 'doctor:dermasheet', label: 'DermaSheet', href: '/doctor/dermasheet', group: 'Patients' },
  { key: 'doctor:digital-twin', label: 'Digital Twin', href: '/doctor/digital-twin', group: 'Patients' },
  { key: 'doctor:education', label: 'Education Library', href: '/doctor/education', group: 'Patients' },
  { key: 'doctor:enquiries', label: 'Enquiries', href: '/doctor/enquiries', group: 'Patients' },
  { key: 'doctor:analytics', label: 'Patient Analytics', href: '/doctor/analytics', group: 'Analytics & AI' },
  { key: 'doctor:outcomes', label: 'Outcomes', href: '/doctor/outcomes', group: 'Analytics & AI' },
  { key: 'doctor:analysis', label: 'Analysis Center', href: '/doctor/analysis', group: 'Analytics & AI' },
  { key: 'doctor:ai-feedback', label: 'AI Feedback', href: '/doctor/ai-feedback', group: 'Analytics & AI' },
  { key: 'doctor:user-guide', label: 'User Guide', href: '/doctor/user-guide', group: 'Docs' },
  { key: 'doctor:kiosk', label: 'Kiosk Mode', href: '/doctor/kiosk', group: 'Kiosk' },

  /* Deep routes — capability-gated, enabled by default. */
  { key: 'doctor:approvals', label: 'Approvals', href: '/doctor/approvals', group: 'Workflow' },
  { key: 'doctor:documents', label: 'Documents', href: '/doctor/documents', group: 'Clinical' },
  { key: 'doctor:insurance', label: 'Insurance', href: '/doctor/insurance', group: 'Billing' },
  { key: 'doctor:loyalty', label: 'Loyalty', href: '/doctor/loyalty', group: 'Marketing & Growth' },
  { key: 'doctor:marketing', label: 'Marketing', href: '/doctor/marketing', group: 'Marketing & Growth' },
  { key: 'doctor:packages', label: 'Packages', href: '/doctor/packages', group: 'Master Data' },
  { key: 'doctor:prescriptions', label: 'Prescriptions', href: '/doctor/prescriptions', group: 'Clinical' },
  { key: 'doctor:procedures-book', label: 'Book Procedure', href: '/doctor/procedures/book', group: 'Procedures' },
  { key: 'doctor:procedures-checkin', label: 'Procedure Check-in', href: '/doctor/procedures/checkin', group: 'Procedures' },
  { key: 'doctor:procedures-manage', label: 'Manage Procedures', href: '/doctor/procedures/manage', group: 'Master Data' },
  { key: 'doctor:procedures-reminders', label: 'Procedure Reminders', href: '/doctor/procedures/reminders', group: 'Procedures' },
  { key: 'doctor:recall', label: 'Recall', href: '/doctor/recall', group: 'Marketing & Growth' },
  { key: 'doctor:referrals', label: 'Referrals', href: '/doctor/referrals', group: 'Marketing & Growth' },
  { key: 'doctor:report-enhanced-targeted-skin', label: 'Enhanced Targeted Skin', href: '/doctor/report/enhanced-targeted-skin', group: 'Reports' },
  { key: 'doctor:reports', label: 'Reports', href: '/doctor/reports', group: 'Reports' },
  { key: 'doctor:scan', label: 'Scan', href: '/doctor/scan', group: 'Clinical' },
  { key: 'doctor:scan-selection', label: 'Scan Selection', href: '/doctor/scan-selection', group: 'Clinical' },
  { key: 'doctor:session-report', label: 'Session Report', href: '/doctor/session-report', group: 'Reports' },
  { key: 'doctor:session-scan-selection', label: 'Session Scan Selection', href: '/doctor/session-scan-selection', group: 'Clinical' },
  { key: 'doctor:sessions', label: 'Sessions', href: '/doctor/sessions', group: 'Clinical' },
  { key: 'doctor:settings', label: 'Settings', href: '/doctor/settings', group: 'Settings' },
  { key: 'doctor:settings-branches', label: 'Branches', href: '/doctor/settings/branches', group: 'Settings' },
  { key: 'doctor:settings-kiosks', label: 'Kiosks', href: '/doctor/settings/kiosks', group: 'Settings' },
  { key: 'doctor:settings-sms', label: 'SMS Settings', href: '/doctor/settings/sms', group: 'Settings' },
  { key: 'doctor:staff', label: 'Staff', href: '/doctor/staff', group: 'Staff & HR' },
  { key: 'doctor:workflow-activity', label: 'Workflow Activity', href: '/doctor/workflow/activity', group: 'Workflow' },
  { key: 'doctor:workflow-approvals', label: 'Workflow Approvals', href: '/doctor/workflow/approvals', group: 'Workflow' },
  { key: 'doctor:workflow-priorities', label: 'Workflow Priorities', href: '/doctor/workflow/priorities', group: 'Workflow' },
  { key: 'doctor:workflow-schedule', label: 'Workflow Schedule', href: '/doctor/workflow/schedule', group: 'Workflow' },
  { key: 'doctor:workflow-session-scan', label: 'Workflow Session Scan', href: '/doctor/workflow/session/scan', group: 'Workflow' },
  { key: 'doctor:workflow-sessions', label: 'Workflow Sessions', href: '/doctor/workflow/sessions', group: 'Workflow' },
];

/* -------------------- STAFF PORTAL ROUTES -------------------- */

export const staffPortalRoutes: PortalRouteDef[] = [
  { key: 'staff:calendar', label: 'Calendar', href: '/staff/calendar', group: 'Quick Actions', required: true },
  { key: 'staff:my-attendance', label: 'My Attendance', href: '/staff/my-attendance', group: 'Quick Actions' },
  { key: 'staff:overview', label: 'Dashboard', href: '/staff/overview', group: 'Quick Actions' },
  { key: 'staff:quick-register', label: 'Quick Register', href: '/staff/quick-register', group: 'Quick Actions' },
  { key: 'staff:walk-ins', label: 'Walk-ins', href: '/staff/walk-ins', group: 'Quick Actions' },
  { key: 'staff:tasks', label: 'Daily Tasks', href: '/staff/tasks', group: 'Quick Actions' },
  { key: 'staff:casesheet-scan', label: 'Scan Case Sheet', href: '/staff/casesheet-scan', group: 'Quick Actions' },
  { key: 'staff:task-board', label: 'Task Board', href: '/staff/task-board', group: 'Quick Actions' },
  { key: 'staff:team-chat', label: 'Team Chat & Reminders', href: '/staff/team-chat', group: 'Quick Actions' },
  { key: 'staff:handover', label: 'Shift Handover', href: '/staff/handover', group: 'Quick Actions' },

  { key: 'staff:front-desk', label: 'Front Desk', href: '/staff/front-desk', group: 'Stations' },
  { key: 'staff:support', label: 'Customer Support', href: '/staff/support', group: 'Stations' },
  { key: 'staff:paramedic', label: 'Paramedic', href: '/staff/paramedic', group: 'Stations' },
  { key: 'staff:nurse', label: 'Vitals Station', href: '/staff/nurse', group: 'Stations' },
  { key: 'staff:lab', label: 'Lab Portal', href: '/staff/lab', group: 'Stations' },
  { key: 'staff:counsellor', label: 'Counsellor Station', href: '/staff/counsellor', group: 'Stations' },
  { key: 'staff:case-sheets', label: 'Case Sheets (read-only)', href: '/staff/case-sheets', group: 'Stations' },
  { key: 'staff:pharmacy', label: 'Pharmacy', href: '/staff/pharmacy', group: 'Stations' },
  { key: 'staff:billing', label: 'Billing', href: '/staff/billing', group: 'Stations' },
  { key: 'staff:marketing', label: 'Marketing & CRM', href: '/staff/marketing', group: 'Stations' },
  { key: 'staff:branch-admin', label: 'Branch Admin', href: '/staff/branch-admin', group: 'Stations' },
  { key: 'staff:whatsapp-inbox', label: 'WhatsApp & Omnichannel Hub', href: '/staff/whatsapp-inbox', group: 'Stations' },

  // KAN-133: DermaSheet and Patients direct links for clinical staff
  { key: 'staff:dermasheet', label: 'DermaSheet', href: '/staff/dermasheet', group: 'Clinical' },
  { key: 'staff:patients', label: 'Patients', href: '/staff/patients', group: 'Clinical' },

  { key: 'staff:wallet-topup', label: 'Wallet Top-up', href: '/staff/wallet-topup', group: 'Utilities' },
  { key: 'staff:redeem', label: 'Redemption', href: '/staff/redeem', group: 'Utilities' },
  { key: 'staff:user-guide', label: 'User Guide', href: '/staff/user-guide', group: 'Docs' },
];

/* -------------------- CLINIC-ADMIN PORTAL ROUTES --------------------
 * Keyed off the nav items in ClinicAdminLayout. */

export const adminPortalRoutes: PortalRouteDef[] = [
  // Home (non-toggleable basics)
  { key: 'admin:appointments', label: 'Appointments', href: '/clinic-admin', group: 'Home', required: true },
  { key: 'admin:dashboard', label: 'Dashboard', href: '/clinic-admin/dashboard', group: 'Home' },
  { key: 'admin:clinic-360', label: 'Clinic & branch 360°', href: '/clinic-admin/clinic-360', group: 'Home' },

  // Operations
  { key: 'admin:operations-hub', label: 'Operations Hub', href: '/clinic-admin/operations-hub', group: 'Operations' },
  { key: 'admin:appointments-list', label: 'Appointments List', href: '/clinic-admin/appointments', group: 'Operations' },
  { key: 'admin:queue', label: 'Queue Management', href: '/clinic-admin/queue', group: 'Operations' },
  { key: 'admin:walk-in-enquiries', label: 'Walk-In Enquiries', href: '/clinic-admin/walk-in-enquiries', group: 'Operations' },
  { key: 'admin:follow-ups', label: 'Follow-ups', href: '/clinic-admin/follow-ups', group: 'Operations' },
  { key: 'admin:resource-calendar', label: 'Resource Calendar', href: '/clinic-admin/resource-calendar', group: 'Operations' },
  { key: 'admin:pharmacy', label: 'Pharmacy Hub', href: '/clinic-admin/pharmacy', group: 'Inventory' },
  { key: 'admin:dispensing', label: 'Dispensing', href: '/clinic-admin/dispensing', group: 'Operations' },
  { key: 'admin:retail-pos', label: 'Retail POS', href: '/clinic-admin/retail-pos', group: 'Operations' },
  { key: 'admin:lab-orders', label: 'Lab Orders', href: '/clinic-admin/lab-orders', group: 'Operations' },
  { key: 'admin:equipment', label: 'Equipment', href: '/clinic-admin/equipment', group: 'Operations' },
  { key: 'admin:post-care', label: 'Post-Care', href: '/clinic-admin/post-care', group: 'Operations' },

  // Patients
  { key: 'admin:patients-hub', label: 'Patients Hub', href: '/clinic-admin/patients-hub', group: 'Patients' },
  { key: 'admin:patients', label: 'Patient Registry', href: '/clinic-admin/patients', group: 'Patients' },
  { key: 'admin:patient-demographics', label: 'Patient Demographics', href: '/clinic-admin/patient-demographics', group: 'Patients' },

  // Billing & Finance
  { key: 'admin:billing-hub', label: 'Billing Hub', href: '/clinic-admin/billing-hub', group: 'Billing & Finance' },
  { key: 'admin:billing', label: 'Create Invoice', href: '/clinic-admin/billing', group: 'Billing & Finance' },
  { key: 'admin:billing-dashboard', label: 'Billing Dashboard', href: '/clinic-admin/billing-dashboard', group: 'Billing & Finance' },
  { key: 'admin:invoices', label: 'Invoice History', href: '/clinic-admin/invoices', group: 'Billing & Finance' },
  { key: 'admin:refunds', label: 'Refunds', href: '/clinic-admin/refunds', group: 'Billing & Finance' },
  { key: 'admin:insurance-claims', label: 'Insurance Claims', href: '/clinic-admin/insurance-claims', group: 'Billing & Finance' },
  { key: 'admin:insurance-providers', label: 'Insurance Providers', href: '/clinic-admin/insurance-providers', group: 'Billing & Finance' },
  { key: 'admin:expenses', label: 'Expenses', href: '/clinic-admin/expenses', group: 'Billing & Finance' },
  { key: 'admin:expense-categories', label: 'Expense Categories', href: '/clinic-admin/expense-categories', group: 'Billing & Finance' },
  { key: 'admin:cash-reconciliation', label: 'Cash Reconciliation', href: '/clinic-admin/cash-reconciliation', group: 'Billing & Finance' },
  { key: 'admin:commission-rules', label: 'Commission Rules', href: '/clinic-admin/commission-rules', group: 'Billing & Finance' },
  { key: 'admin:commission-payouts', label: 'Commission Payouts', href: '/clinic-admin/commission-payouts', group: 'Billing & Finance' },

  // Inventory
  { key: 'admin:inventory-hub', label: 'Inventory Hub', href: '/clinic-admin/inventory-hub', group: 'Inventory' },
  { key: 'admin:inventory-dashboard', label: 'Inventory Dashboard', href: '/clinic-admin/inventory-dashboard', group: 'Inventory' },
  { key: 'admin:inventory', label: 'Stock Overview', href: '/clinic-admin/inventory', group: 'Inventory' },
  { key: 'admin:purchase-orders', label: 'Purchase Orders', href: '/clinic-admin/purchase-orders', group: 'Inventory' },
  { key: 'admin:grn', label: 'Goods Received', href: '/clinic-admin/grn', group: 'Inventory' },
  { key: 'admin:inventory-transfers', label: 'Branch Transfers', href: '/clinic-admin/inventory-transfers', group: 'Inventory' },
  { key: 'admin:vendors', label: 'Vendors', href: '/clinic-admin/vendors', group: 'Inventory' },
  { key: 'admin:stockout-alerts', label: 'Stockout Alerts', href: '/clinic-admin/stockout-alerts', group: 'Inventory' },
  { key: 'admin:stock-audits', label: 'Stock Audits', href: '/clinic-admin/stock-audits', group: 'Inventory' },
  { key: 'admin:stock-ledger', label: 'Stock Ledger', href: '/clinic-admin/stock-ledger', group: 'Inventory' },
  { key: 'admin:staff-product-issuance', label: 'Staff Issuance', href: '/clinic-admin/staff-product-issuance', group: 'Inventory' },
  { key: 'admin:inventory-settings', label: 'Inventory Settings', href: '/clinic-admin/inventory-settings', group: 'Inventory' },
  { key: 'admin:recall-lookup', label: 'Recall Lookup', href: '/clinic-admin/recall-lookup', group: 'Inventory' },
  { key: 'admin:toxin-reconstitution', label: 'Toxin Reconstitution & Cold Chain', href: '/clinic-admin/inventory/toxin-reconstitution', group: 'Inventory' },

  // Marketing & Growth
  { key: 'admin:packages', label: 'Treatment Packages', href: '/clinic-admin/packages', group: 'Marketing & Growth' },
  { key: 'admin:memberships', label: 'Memberships', href: '/clinic-admin/memberships', group: 'Marketing & Growth' },
  { key: 'admin:loyalty', label: 'Loyalty Programs', href: '/clinic-admin/loyalty', group: 'Marketing & Growth' },
  { key: 'admin:promo-codes', label: 'Promo Codes', href: '/clinic-admin/promo-codes', group: 'Marketing & Growth' },
  { key: 'admin:manage-vouchers', label: 'Manage Vouchers', href: '/clinic-admin/manage-vouchers', group: 'Marketing & Growth' },
  { key: 'admin:vouchers', label: 'Vouchers', href: '/clinic-admin/vouchers', group: 'Marketing & Growth' },
  { key: 'admin:coupon-roi', label: 'Coupon ROI', href: '/clinic-admin/coupon-roi', group: 'Marketing & Growth' },
  { key: 'admin:marketing', label: 'Marketing Dashboard', href: '/clinic-admin/marketing', group: 'Marketing & Growth' },
  { key: 'admin:promotional-hub', label: 'Promotional Hub', href: '/clinic-admin/marketing/promotions', group: 'Marketing & Growth' },
  { key: 'admin:marketing-campaigns', label: 'Campaigns', href: '/clinic-admin/marketing/campaigns', group: 'Marketing & Growth' },
  { key: 'admin:marketing-segments', label: 'Patient Segments', href: '/clinic-admin/marketing/segments', group: 'Marketing & Growth' },
  { key: 'admin:app-notifications', label: 'App Notifications', href: '/clinic-admin/app-notifications', group: 'Marketing & Growth' },
  { key: 'admin:broadcasts', label: 'Broadcasts', href: '/clinic-admin/broadcasts', group: 'Marketing & Growth' },
  { key: 'admin:templates', label: 'Message Templates', href: '/clinic-admin/templates', group: 'Marketing & Growth' },
  { key: 'admin:automated-reminders', label: 'Automated Reminders', href: '/clinic-admin/automated-reminders', group: 'Marketing & Growth' },

  // Staff & HR
  { key: 'admin:users-hub', label: 'Users Hub', href: '/clinic-admin/users-hub', group: 'Staff & HR' },
  { key: 'admin:users', label: 'Users & HR', href: '/clinic-admin/users', group: 'Staff & HR' },
  { key: 'admin:staff-onboarding', label: 'Onboard Staff', href: '/clinic-admin/staff-onboarding', group: 'Staff & HR' },
  { key: 'admin:doctor-onboarding', label: 'Onboard Doctor', href: '/clinic-admin/doctor-onboarding', group: 'Staff & HR' },
  { key: 'admin:role-access', label: 'Role Access Guide', href: '/clinic-admin/role-access', group: 'Staff & HR' },

  // Master Data
  { key: 'admin:masters-hub', label: 'Masters Hub', href: '/clinic-admin/masters-hub', group: 'Master Data' },
  { key: 'admin:treatments', label: 'Procedures', href: '/clinic-admin/treatments', group: 'Master Data' },
  { key: 'admin:consent-templates', label: 'Consent Templates', href: '/clinic-admin/consent-templates', group: 'Master Data' },
  { key: 'admin:master-medicines', label: 'Medicines', href: '/clinic-admin/master/medicines', group: 'Master Data' },
  { key: 'admin:master-rx-templates', label: 'Rx Templates', href: '/clinic-admin/master/rx-templates', group: 'Master Data' },
  { key: 'admin:master-lab-tests', label: 'Lab Tests', href: '/clinic-admin/master/lab-tests', group: 'Master Data' },
  { key: 'admin:master-intake-forms', label: 'Intake Forms', href: '/clinic-admin/master/intake-forms', group: 'Master Data' },
  { key: 'admin:master-brands', label: 'Brands', href: '/clinic-admin/master/brands', group: 'Master Data' },
  { key: 'admin:master-pricing-tiers', label: 'Pricing Tiers', href: '/clinic-admin/master/pricing-tiers', group: 'Master Data' },
  { key: 'admin:master-booking-templates', label: 'Booking Templates', href: '/clinic-admin/master/booking-templates', group: 'Master Data' },
  { key: 'admin:resources', label: 'Resources', href: '/clinic-admin/resources', group: 'Master Data' },
  { key: 'admin:master-product-categories', label: 'Product Categories', href: '/clinic-admin/master/product-categories', group: 'Master Data' },
  { key: 'admin:master-storage-locations', label: 'Storage Locations', href: '/clinic-admin/master/storage-locations', group: 'Master Data' },
  { key: 'admin:master-devices', label: 'Devices', href: '/clinic-admin/master/devices', group: 'Master Data' },
  { key: 'admin:master-consumables-map', label: 'Consumables Map', href: '/clinic-admin/master/consumables-map', group: 'Master Data' },
  { key: 'admin:master-service-areas', label: 'Service Areas', href: '/clinic-admin/master/service-areas', group: 'Master Data' },
  { key: 'admin:master-assessment-types', label: 'Assessment Types', href: '/clinic-admin/master/assessment-types', group: 'Master Data' },

  // Reports
  { key: 'admin:reports-hub', label: 'Reports Hub', href: '/clinic-admin/reports-hub', group: 'Reports' },
  { key: 'admin:reports', label: 'MIS Reports', href: '/clinic-admin/reports', group: 'Reports' },
  { key: 'admin:appointment-reports', label: 'Appointment Reports', href: '/clinic-admin/appointment-reports', group: 'Reports' },
  { key: 'admin:staff-productivity', label: 'Staff Productivity', href: '/clinic-admin/staff-productivity', group: 'Reports' },
  { key: 'admin:gst-reports', label: 'GST Reports', href: '/clinic-admin/gst-reports', group: 'Reports' },
  { key: 'admin:branch-pl', label: 'Branch P&L', href: '/clinic-admin/branch-pl', group: 'Reports' },
  { key: 'admin:branch-costing', label: 'Branch Service Costs', href: '/clinic-admin/branch-costing', group: 'Reports' },
  { key: 'admin:multi-branch', label: 'Multi-Branch Overview', href: '/clinic-admin/multi-branch', group: 'Reports' },
  { key: 'admin:stock-summary', label: 'Stock Summary', href: '/clinic-admin/stock-summary', group: 'Reports' },
  { key: 'admin:consumption-report', label: 'Consumption Report', href: '/clinic-admin/consumption-report', group: 'Reports' },
  { key: 'admin:cogs-report', label: 'COGS Report', href: '/clinic-admin/cogs-report', group: 'Reports' },

  // Enterprise
  { key: 'admin:central-pricing', label: 'Central Pricing', href: '/clinic-admin/central-pricing', group: 'Enterprise' },
  { key: 'admin:discount-approvals', label: 'Discount Approvals', href: '/clinic-admin/discount-approvals', group: 'Enterprise' },
  { key: 'admin:branch-ranking', label: 'Branch Ranking', href: '/clinic-admin/branch-ranking', group: 'Enterprise' },
  { key: 'admin:revenue-sharing', label: 'Revenue Sharing', href: '/clinic-admin/revenue-sharing', group: 'Enterprise' },

  // AI & Insights
  { key: 'admin:ai-insights', label: 'AI Dashboard', href: '/clinic-admin/ai-insights', group: 'AI & Insights' },
  { key: 'admin:ai-query', label: 'Business Query', href: '/clinic-admin/ai-query', group: 'AI & Insights' },
  { key: 'admin:financial-forecast', label: 'Financial Forecast', href: '/clinic-admin/financial-forecast', group: 'AI & Insights' },
  { key: 'admin:no-show-risk', label: 'No-Show Risk', href: '/clinic-admin/no-show-risk', group: 'AI & Insights' },

  // Clinical Trials
  { key: 'admin:clinical-trials', label: 'Clinical Trials', href: '/clinic-admin/clinical-trials', group: 'Clinical Trials' },

  // Settings
  { key: 'admin:settings', label: 'Clinic Settings', href: '/clinic-admin/settings', group: 'Settings', required: true },
  { key: 'admin:settings-business-hours', label: 'Business Hours', href: '/clinic-admin/settings/business-hours', group: 'Settings' },
  { key: 'admin:settings-online-booking', label: 'Online Booking', href: '/clinic-admin/settings/online-booking', group: 'Settings' },
  { key: 'admin:settings-other', label: 'Other Settings', href: '/clinic-admin/settings/other', group: 'Settings' },
  { key: 'admin:settings-sms', label: 'SMS Settings', href: '/clinic-admin/settings/sms', group: 'Settings' },
  { key: 'admin:whatsapp-ai-chatbot', label: 'WhatsApp AI Chatbot', href: '/clinic-admin/whatsapp-ai-chatbot', group: 'Patients' },
  { key: 'admin:whatsapp-hub', label: 'WhatsApp & AI Hub', href: '/clinic-admin/whatsapp-hub', group: 'Patients' },
  { key: 'admin:leads-manager', label: 'Leads Manager', href: '/clinic-admin/leads-manager', group: 'Patients' },
  { key: 'admin:settings-integrations', label: 'Integrations', href: '/clinic-admin/settings/integrations', group: 'Settings' },
  { key: 'admin:branches', label: 'Branch Management', href: '/clinic-admin/branches', group: 'Settings' },
  { key: 'admin:audit-logs', label: 'Audit Logs', href: '/clinic-admin/audit-logs', group: 'Settings' },
  { key: 'admin:documents', label: 'Documents', href: '/clinic-admin/documents', group: 'Settings' },
  { key: 'admin:documents-casesheet-scan', label: 'Case Sheet Scan', href: '/clinic-admin/documents/casesheet-scan', group: 'Settings' },
  { key: 'admin:master-departments', label: 'Departments', href: '/clinic-admin/master/departments', group: 'Settings' },
  { key: 'admin:dpdpa-compliance', label: 'DPDPA Compliance', href: '/clinic-admin/dpdpa-compliance', group: 'Settings' },
  { key: 'admin:user-guide', label: 'User Guide', href: '/clinic-admin/user-guide', group: 'Settings' },
  { key: 'admin:access-management', label: 'Access Management', href: '/clinic-admin/access-management', group: 'Settings', required: true },

  /* Deep routes — capability-gated, enabled by default. */
  { key: 'admin:accounts', label: 'Accounts', href: '/clinic-admin/accounts', group: 'Billing & Finance' },
  { key: 'admin:alert-settings', label: 'Alert Settings', href: '/clinic-admin/alert-settings', group: 'Settings' },
  { key: 'admin:analytics', label: 'Analytics', href: '/clinic-admin/analytics', group: 'Reports' },
  { key: 'admin:appointment-templates', label: 'Appointment Templates', href: '/clinic-admin/appointment-templates', group: 'Operations' },
  { key: 'admin:approvals', label: 'Approvals', href: '/clinic-admin/approvals', group: 'Billing & Finance' },
  { key: 'admin:ar-aging', label: 'Ar Aging', href: '/clinic-admin/ar-aging', group: 'Reports' },
  { key: 'admin:audit-trail', label: 'Audit Trail', href: '/clinic-admin/audit-trail', group: 'Settings' },
  { key: 'admin:avatar-studio', label: 'Avatar Studio', href: '/clinic-admin/avatar-studio', group: 'Marketing & Growth' },
  { key: 'admin:avg-ticket-size', label: 'Avg Ticket Size', href: '/clinic-admin/avg-ticket-size', group: 'Reports' },
  { key: 'admin:billing-invoice-settings', label: 'Invoice Settings', href: '/clinic-admin/billing/invoice-settings', group: 'Settings' },
  { key: 'admin:branch-comparison', label: 'Branch Comparison', href: '/clinic-admin/branch-comparison', group: 'Reports' },
  { key: 'admin:calendar', label: 'Calendar', href: '/clinic-admin/calendar', group: 'Patients' },
  { key: 'admin:category-performance', label: 'Category Performance', href: '/clinic-admin/category-performance', group: 'Reports' },
  { key: 'admin:ceo-dashboard', label: 'Ceo Dashboard', href: '/clinic-admin/ceo-dashboard', group: 'Reports' },
  { key: 'admin:cfo-dashboard', label: 'Cfo Dashboard', href: '/clinic-admin/cfo-dashboard', group: 'Reports' },
  { key: 'admin:clinical-outcomes', label: 'Clinical Outcomes', href: '/clinic-admin/clinical-outcomes', group: 'Reports' },
  { key: 'admin:clinical-quality', label: 'Clinical Quality', href: '/clinic-admin/clinical-quality', group: 'Operations' },
  { key: 'admin:clinical-trials-adverse-events', label: 'Adverse Events', href: '/clinic-admin/clinical-trials/adverse-events', group: 'Clinical Trials' },
  { key: 'admin:clinical-trials-concordance', label: 'Concordance', href: '/clinic-admin/clinical-trials/concordance', group: 'Clinical Trials' },
  { key: 'admin:clinical-trials-dashboard', label: 'Dashboard', href: '/clinic-admin/clinical-trials/dashboard', group: 'Reports' },
  { key: 'admin:clinical-trials-subjects', label: 'Subjects', href: '/clinic-admin/clinical-trials/subjects', group: 'Clinical Trials' },
  { key: 'admin:complication-rate', label: 'Complication Rate', href: '/clinic-admin/complication-rate', group: 'Reports' },
  { key: 'admin:compose', label: 'Compose', href: '/clinic-admin/compose', group: 'Marketing & Growth' },
  { key: 'admin:consumables-map', label: 'Consumables Map', href: '/clinic-admin/consumables-map', group: 'Inventory' },
  { key: 'admin:counselling', label: 'Counselling', href: '/clinic-admin/counselling', group: 'Billing & Finance' },
  { key: 'admin:hr-payroll', label: 'Hr Payroll', href: '/clinic-admin/hr-payroll', group: 'Staff & HR' },
  { key: 'admin:inventory-duplicates', label: 'Inventory Duplicates', href: '/clinic-admin/inventory-duplicates', group: 'Inventory' },
  { key: 'admin:inventory-expiry', label: 'Inventory Expiry', href: '/clinic-admin/inventory-expiry', group: 'Inventory' },
  { key: 'admin:inventory-forecast', label: 'Inventory Forecast', href: '/clinic-admin/inventory-forecast', group: 'Reports' },
  { key: 'admin:inventory-profitability', label: 'Inventory Profitability', href: '/clinic-admin/inventory-profitability', group: 'Inventory' },
  { key: 'admin:inventory-valuation', label: 'Inventory Valuation', href: '/clinic-admin/inventory-valuation', group: 'Reports' },
  { key: 'admin:lead-conversion', label: 'Lead Conversion', href: '/clinic-admin/lead-conversion', group: 'Reports' },
  { key: 'admin:lead-funnel', label: 'Lead Funnel', href: '/clinic-admin/lead-funnel', group: 'Reports' },
  { key: 'admin:leave-management', label: 'Leave Management', href: '/clinic-admin/leave-management', group: 'Staff & HR' },
  { key: 'admin:maintenance', label: 'Maintenance', href: '/clinic-admin/maintenance', group: 'Inventory' },
  { key: 'admin:marketing-analytics', label: 'Analytics', href: '/clinic-admin/marketing/analytics', group: 'Reports' },
  { key: 'admin:marketing-bulk', label: 'Bulk', href: '/clinic-admin/marketing/bulk', group: 'Marketing & Growth' },
  { key: 'admin:marketing-consents', label: 'Consents', href: '/clinic-admin/marketing/consents', group: 'Marketing & Growth' },
  { key: 'admin:marketing-create', label: 'Create', href: '/clinic-admin/marketing/create', group: 'Marketing & Growth' },
  { key: 'admin:marketing-history', label: 'History', href: '/clinic-admin/marketing/history', group: 'Marketing & Growth' },
  { key: 'admin:marketing-roi', label: 'Marketing Roi', href: '/clinic-admin/marketing-roi', group: 'Reports' },
  { key: 'admin:marketing-studio', label: 'Marketing Studio', href: '/clinic-admin/marketing-studio', group: 'Marketing & Growth' },
  { key: 'admin:master-practitioner-profiles', label: 'Practitioner Profiles', href: '/clinic-admin/master/practitioner-profiles', group: 'Master Data' },
  { key: 'admin:master-pricing-catalog', label: 'Pricing Catalog', href: '/clinic-admin/master/pricing-catalog', group: 'Master Data' },
  { key: 'admin:master-procedure-catalog', label: 'Procedure Catalog', href: '/clinic-admin/master/procedure-catalog', group: 'Master Data' },
  { key: 'admin:master-procedure-types', label: 'Procedure Types', href: '/clinic-admin/master/procedure-types', group: 'Master Data' },
  { key: 'admin:master-resource-requirements', label: 'Resource Requirements', href: '/clinic-admin/master/resource-requirements', group: 'Master Data' },
  { key: 'admin:master-services', label: 'Services', href: '/clinic-admin/master/services', group: 'Master Data' },
  { key: 'admin:master-treatment-categories', label: 'Treatment Categories', href: '/clinic-admin/master/treatment-categories', group: 'Master Data' },
  { key: 'admin:onboarding-checklist', label: 'Onboarding Checklist', href: '/clinic-admin/onboarding-checklist', group: 'Operations' },
  { key: 'admin:package-liability', label: 'Package Liability', href: '/clinic-admin/package-liability', group: 'Master Data' },
  { key: 'admin:patient-economics', label: 'Patient Economics', href: '/clinic-admin/patient-economics', group: 'Patients' },
  { key: 'admin:patient-import', label: 'Patient Import', href: '/clinic-admin/patient-import', group: 'Patients' },
  { key: 'admin:patient-retention', label: 'Patient Retention', href: '/clinic-admin/patient-retention', group: 'Reports' },
  { key: 'admin:payment-methods', label: 'Payment Methods', href: '/clinic-admin/payment-methods', group: 'Billing & Finance' },
  { key: 'admin:peak-hours', label: 'Peak Hours', href: '/clinic-admin/peak-hours', group: 'Reports' },
  { key: 'admin:performance', label: 'Performance', href: '/clinic-admin/performance', group: 'Reports' },
  { key: 'admin:procedure-costing', label: 'Procedure Costing', href: '/clinic-admin/procedure-costing', group: 'Reports' },
  { key: 'admin:procedure-duration', label: 'Procedure Duration', href: '/clinic-admin/procedure-duration', group: 'Reports' },
  { key: 'admin:procedure-reminders', label: 'Procedure Reminders', href: '/clinic-admin/procedure-reminders', group: 'Master Data' },
  { key: 'admin:purchase-report', label: 'Purchase Report', href: '/clinic-admin/purchase-report', group: 'Reports' },
  { key: 'admin:purchase-requisitions', label: 'Purchase Requisitions', href: '/clinic-admin/purchase-requisitions', group: 'Inventory' },
  { key: 'admin:purchase-returns', label: 'Purchase Returns', href: '/clinic-admin/purchase-returns', group: 'Inventory' },
  { key: 'admin:quotation-comparison', label: 'Quotation Comparison', href: '/clinic-admin/quotation-comparison', group: 'Reports' },
  { key: 'admin:recall-campaigns', label: 'Recall Campaigns', href: '/clinic-admin/recall-campaigns', group: 'Marketing & Growth' },
  { key: 'admin:referrals', label: 'Referrals', href: '/clinic-admin/referrals', group: 'Marketing & Growth' },
  { key: 'admin:resource-utilization', label: 'Resource Utilization', href: '/clinic-admin/resource-utilization', group: 'Reports' },
  { key: 'admin:role-permissions', label: 'Role Permissions', href: '/clinic-admin/role-permissions', group: 'Staff & HR' },
  { key: 'admin:settings-branding', label: 'Branding', href: '/clinic-admin/settings/branding', group: 'Settings' },
  { key: 'admin:settings-general', label: 'General', href: '/clinic-admin/settings/general', group: 'Settings' },
  { key: 'admin:settings-workflow-defaults', label: 'Workflow Defaults', href: '/clinic-admin/settings/workflow-defaults', group: 'Settings' },
  { key: 'admin:settlement-audit', label: 'Settlement Audit', href: '/clinic-admin/settlement-audit', group: 'Settings' },
  { key: 'admin:setup-wizard', label: 'Setup Wizard', href: '/clinic-admin/setup-wizard', group: 'Settings' },
  { key: 'admin:staff', label: 'Staff', href: '/clinic-admin/staff', group: 'Staff & HR' },
  { key: 'admin:staff-attendance', label: 'Staff Attendance', href: '/clinic-admin/staff-attendance', group: 'Staff & HR' },
  { key: 'admin:attendance-settings', label: 'Attendance Settings', href: '/clinic-admin/attendance-settings', group: 'Staff & HR' },
  { key: 'admin:my-attendance', label: 'My Attendance', href: '/clinic-admin/my-attendance', group: 'Staff & HR' },
  { key: 'admin:staff-rosters', label: 'Staff Rosters', href: '/clinic-admin/staff-rosters', group: 'Staff & HR' },
  { key: 'admin:staff-tasks', label: 'Staff Tasks', href: '/clinic-admin/staff-tasks', group: 'Staff & HR' },
  { key: 'admin:stock-aging', label: 'Stock Aging', href: '/clinic-admin/stock-aging', group: 'Reports' },
  { key: 'admin:stock-transfer-report', label: 'Stock Transfer Report', href: '/clinic-admin/stock-transfer-report', group: 'Reports' },
  { key: 'admin:subscription', label: 'Subscription', href: '/clinic-admin/subscription', group: 'Settings' },
  { key: 'admin:tax-summary', label: 'Tax Summary', href: '/clinic-admin/tax-summary', group: 'Reports' },
  { key: 'admin:team-onboarding', label: 'Team Onboarding', href: '/clinic-admin/team-onboarding', group: 'Staff & HR' },
  { key: 'admin:treatment-completion', label: 'Treatment Completion', href: '/clinic-admin/treatment-completion', group: 'Reports' },
  { key: 'admin:treatment-success', label: 'Treatment Success', href: '/clinic-admin/treatment-success', group: 'Reports' },
  { key: 'admin:variance', label: 'Variance', href: '/clinic-admin/variance', group: 'Reports' },
  { key: 'admin:vendor-performance', label: 'Vendor Performance', href: '/clinic-admin/vendor-performance', group: 'Reports' },
  { key: 'admin:vendor-product-mapping', label: 'Vendor Product Mapping', href: '/clinic-admin/vendor-product-mapping', group: 'Inventory' },
  { key: 'admin:waiting-room', label: 'Waiting Room', href: '/clinic-admin/waiting-room', group: 'Patients' },
  { key: 'admin:wastage-report', label: 'Wastage Report', href: '/clinic-admin/wastage-report', group: 'Reports' },
];

/* -------------------- LOOKUP HELPERS -------------------- */

export const ALL_PORTAL_ROUTES: PortalRouteDef[] = [
  ...doctorPortalRoutesV2,
  ...staffPortalRoutes,
  ...adminPortalRoutes,
];

export const routesByPortal = (portal: PortalKey): PortalRouteDef[] => {
  if (portal === 'doctor') return doctorPortalRoutesV2;
  if (portal === 'staff') return staffPortalRoutes;
  return adminPortalRoutes;
};

/**
 * Pick the route definition whose href is the longest prefix of `pathname`.
 * Used to resolve the current page to its catalog key.
 */
export const matchRouteByPath = (pathname: string): PortalRouteDef | null => {
  let best: PortalRouteDef | null = null;
  for (const r of ALL_PORTAL_ROUTES) {
    if (pathname === r.href || pathname.startsWith(r.href + '/')) {
      if (!best || r.href.length > best.href.length) best = r;
    }
  }
  return best;
};
