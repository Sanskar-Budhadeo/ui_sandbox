/**
 * Declarative onboarding checklist: every master a new clinic must load before
 * go-live, grouped the way the data is handed over. Items that have a wired
 * bulk importer carry its `importKey` so the checklist can import in place.
 */
import type { MasterImportKey } from '@/components/bulk-upload';
import type { SimpleMasterSpec } from '@/clinic-admin/components/onboarding/SimpleMasterInlineEditor';
import type { ClinicSettingsSection } from '@/clinic-admin/components/onboarding/ClinicSettingsInlineEditor';
import type { SingletonSettingsSpec } from '@/clinic-admin/components/onboarding/SingletonSettingsInlineEditor';

/**
 * Inline editor rendered inside the checklist dialog for items that have no
 * bulk importer, so an admin never has to leave the checklist.
 */
export type ChecklistInlineEditor =
  | { kind: 'clinic_settings'; section: ClinicSettingsSection }
  | ({ kind: 'simple_master' } & SimpleMasterSpec)
  | ({ kind: 'clinic_singleton' } & SingletonSettingsSpec)
  /** Assign platform users as clinic owner / admins. */
  | { kind: 'clinic_owner' };

export interface ChecklistItem {
  id: string;
  label: string;
  /** Table used to detect whether the master has data. */
  table: string;
  /** Registry key of the bulk importer, when one exists. */
  importKey?: MasterImportKey;
  /** Global reference data – counted without a clinic filter. */
  global?: boolean;
  /** Table allows platform-wide rows (clinic_id NULL) with a clinic override. */
  globalCapable?: boolean;
  /** Required for go-live (counts towards completion). */

  required?: boolean;
  /** Offers the prescription-OCR tab in the setup dialog. */
  ocr?: 'prescription';
  /** Offers the document-upload tab (PDF/Word) for this category. */
  documentCategory?: 'consent' | 'prescription_format' | 'letterhead' | 'questionnaire';

  /** Inline editor rendered in the setup dialog (replaces "Open manager"). */
  inlineEditor?: ChecklistInlineEditor;

  /** Other checklist item ids that must have data before this one can be filled. */
  dependsOn?: string[];

  /** Screen where this master is managed. */
  href?: string;
  hint?: string;

  /** Plain-language name shown in Quick Start / simplified mode. */
  plainLabel?: string;
  /** One sentence on why the clinic needs this. */
  whyItMatters?: string;
  /** What breaks if the clinic skips it. */
  ifSkipped?: string;
}

/** A Quick Start step: the 10 things a clinic must do before it can work. */
export interface QuickStartStep {
  id: string;
  title: string;
  why: string;
  /** Checklist item ids this step covers, in order. */
  itemIds: string[];
}

export const QUICK_START_STEPS: QuickStartStep[] = [
  { id: 'identity', title: 'Clinic name, address & contact', why: 'Printed on every invoice, prescription and report.', itemIds: ['clinic_profile'] },
  { id: 'branding', title: 'Logo & letterhead', why: 'Used on letterheads, prescriptions and patient-facing pages.', itemIds: ['clinic_logo', 'letterhead_documents'] },
  { id: 'tax', title: 'GSTIN & invoice numbering', why: 'Without these the clinic cannot raise a compliant bill.', itemIds: ['clinic_tax_identity', 'invoice_series', 'tax_rates'] },
  { id: 'branch', title: 'Branch & opening hours', why: 'Appointments, staff and stock all sit under a branch.', itemIds: ['branches', 'business_hours'] },
  { id: 'team', title: 'Clinic owner & doctors', why: 'Someone must own the clinic login, and doctors must exist before booking.', itemIds: ['clinic_owner', 'doctors'] },
  { id: 'schedules', title: 'Doctor timings & consultation fee', why: 'The calendar only offers slots a doctor is scheduled for.', itemIds: ['doctor_schedules', 'doctor_fees'] },
  { id: 'catalogue', title: 'Treatments you offer, with prices', why: 'Nothing can be booked or billed until treatments are priced.', itemIds: ['treatment_categories', 'procedure_types', 'procedures', 'services'] },
  { id: 'consent', title: 'Consent forms', why: 'Required before any procedure is performed.', itemIds: ['consents', 'consent_documents'] },
  { id: 'staff', title: 'Staff logins', why: 'Reception, pharmacy and billing each need their own login.', itemIds: ['staff'] },
  { id: 'patients', title: 'Patients — import or start fresh', why: 'Bring the old patient list across, or skip and register as they walk in.', itemIds: ['patients'] },
];

/** Item ids covered by Quick Start, in order. */
export const QUICK_START_ITEM_IDS = QUICK_START_STEPS.flatMap((s) => s.itemIds);


export interface ChecklistGroup {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export const ONBOARDING_CHECKLIST: ChecklistGroup[] = [
  {
    id: 'settings',
    title: "Your clinic's identity",
    items: [
      { id: 'clinic_profile', label: 'Clinic profile (address, phone, email)', table: 'clinics', required: true, href: '/clinic-admin/settings?tab=general', hint: 'Printed on every invoice, prescription and report — fill in the legal name, address and contact details.' , inlineEditor: { kind: 'clinic_settings', section: 'profile' } },
      { id: 'clinic_logo', label: 'Clinic logo', table: 'clinics', required: true, href: '/clinic-admin/settings?tab=general', hint: 'Used on letterheads, prescriptions, invoices and patient-facing pages.' , inlineEditor: { kind: 'clinic_settings', section: 'logo' } },
      { id: 'clinic_tax_identity', label: 'GSTIN & state code', table: 'clinics', required: true, href: '/clinic-admin/settings?tab=general', hint: 'Needed for GST-compliant invoices.' , inlineEditor: { kind: 'clinic_settings', section: 'tax' } },
      { id: 'letterhead_documents', label: 'Clinic letterhead (PDF / Word)', table: 'clinic_document_templates', documentCategory: 'letterhead', required: true, hint: 'The stationery that prescriptions and clinical sheets are printed on. Upload the clinic\u2019s letterhead file.' },
      { id: 'rx_layout', label: 'Prescription header & footer layout', table: 'clinics', required: true, href: '/clinic-admin/settings?tab=prescription', hint: 'The header/footer blocks rendered on printed prescriptions and DermaSheets.' , inlineEditor: { kind: 'clinic_settings', section: 'rx_layout' } },
      { id: 'patient_id_rules', label: 'Patient ID format', table: 'clinic_patient_id_rules', required: true, href: '/clinic-admin/settings?tab=patient-id', hint: 'e.g. YYMM + 4-digit registration number, per clinic or per branch.' , inlineEditor: { kind: 'clinic_settings', section: 'patient_id' } },
      { id: 'booking_settings', label: 'Online booking settings', table: 'branch_booking_settings', href: '/clinic-admin/settings?tab=hours', inlineEditor: { kind: 'clinic_singleton', table: 'branch_booking_settings', description: 'Controls the public online booking page for this clinic.', fields: [
        { column: 'public_slug', label: 'Public booking slug', placeholder: 'my-clinic' },
        { column: 'enabled', label: 'Online booking enabled', kind: 'boolean', defaultValue: true },
        { column: 'min_lead_time_min', label: 'Minimum lead time (minutes)', kind: 'number' },
        { column: 'max_advance_days', label: 'Book up to (days ahead)', kind: 'number' },
        { column: 'deposit_pct', label: 'Deposit %', kind: 'number' },
        { column: 'cancel_window_hr', label: 'Free cancellation window (hours)', kind: 'number' },
        { column: 'booking_limit_per_day', label: 'Bookings per day limit', kind: 'number' },
        { column: 'confirmation_message', label: 'Confirmation message' },
      ] } },
      { id: 'alert_settings', label: 'Stock & expiry alert settings', table: 'clinic_alert_settings', href: '/clinic-admin/settings?tab=comms', inlineEditor: { kind: 'clinic_singleton', table: 'clinic_alert_settings', description: 'When the clinic is warned about low stock and expiring batches.', fields: [
        { column: 'low_stock_enabled', label: 'Low stock alerts', kind: 'boolean', defaultValue: true },
        { column: 'low_stock_threshold_multiplier', label: 'Low stock threshold multiplier', kind: 'number' },
        { column: 'expiry_alert_enabled', label: 'Expiry alerts', kind: 'boolean', defaultValue: true },
        { column: 'daily_digest_enabled', label: 'Daily digest', kind: 'boolean' },
        { column: 'digest_time', label: 'Digest time (HH:MM)', placeholder: '09:00' },
      ] } },
      { id: 'sms_preferences', label: 'SMS / WhatsApp alert preferences', table: 'clinic_sms_alert_preferences', href: '/clinic-admin/settings?tab=comms', inlineEditor: { kind: 'clinic_singleton', table: 'clinic_sms_alert_preferences', description: 'Which SMS / WhatsApp messages this clinic sends to patients.', fields: [
        { column: 'booking_queue_alert', label: 'Booking & queue alerts', kind: 'boolean', defaultValue: true },
        { column: 'future_appointment', label: 'Appointment confirmations', kind: 'boolean', defaultValue: true },
        { column: 'appointment_modification', label: 'Appointment changes', kind: 'boolean', defaultValue: true },
        { column: 'appointment_cancel', label: 'Cancellations', kind: 'boolean', defaultValue: true },
        { column: 'auto_reminders_monthly', label: 'Monthly reminders', kind: 'boolean' },
        { column: 'promotional_messages', label: 'Promotional messages', kind: 'boolean' },
        { column: 'feedback_messages', label: 'Feedback requests', kind: 'boolean' },
        { column: 'otp_messages', label: 'OTP messages', kind: 'boolean', defaultValue: true },
        { column: 'daily_finance_report', label: 'Daily finance report', kind: 'boolean' },
      ] } },
      { id: 'integrations', label: 'Integrations (WhatsApp, SMS, payments)', table: 'clinic_integrations', href: '/clinic-admin/settings?tab=integrations', inlineEditor: { kind: 'simple_master', table: 'clinic_integrations', labelColumn: 'provider', fields: [
        { column: 'provider', label: 'Provider', kind: 'select', required: true, options: ['whatsapp', 'sms', 'email', 'payment_gateway', 'lab', 'accounting'] },
        { column: 'status', label: 'Status', kind: 'select', options: ['pending', 'connected', 'error', 'disabled'] },
        { column: 'enabled', label: 'Enabled', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'role_access', label: 'Portal access & role permissions', table: 'clinic_role_access', href: '/clinic-admin/settings?tab=access', inlineEditor: { kind: 'simple_master', table: 'clinic_role_access', labelColumn: 'role_key', fields: [
        { column: 'role_key', label: 'Role', required: true, placeholder: 'receptionist' },
        { column: 'route_key', label: 'Screen / route key', required: true, placeholder: 'appointments' },
        { column: 'enabled', label: 'Allowed', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'questionnaire_sections', label: 'DermaSheet questionnaire sections', table: 'clinic_questionnaire_sections', href: '/clinic-admin/settings?tab=doc-templates', hint: 'Sections shown on the DermaSheet intake questionnaire, in the order they appear.', inlineEditor: { kind: 'simple_master', table: 'clinic_questionnaire_sections', labelColumn: 'title', fields: [
        { column: 'title', label: 'Section title', required: true, placeholder: 'Skin history' },
        { column: 'section_key', label: 'Section key', required: true, placeholder: 'skin_history' },
        { column: 'description', label: 'Description' },
        { column: 'display_order', label: 'Display order', kind: 'number' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
    ],
  },
  {
    id: 'organisation',
    title: 'Branches, rooms & equipment',
    items: [
      { id: 'branches', label: 'Branches', table: 'clinic_branches', importKey: 'clinic_branch', required: true, href: '/clinic-admin/branches' },
      { id: 'business_hours', dependsOn: ['branches'], label: 'Branch business hours', table: 'branch_business_hours', importKey: 'branch_business_hours', required: true, href: '/clinic-admin/business-hours' },
      { id: 'holidays', dependsOn: ['branches'], label: 'Branch holidays', table: 'branch_holidays', importKey: 'branch_holiday' },
      { id: 'rooms', label: 'Rooms & service areas', table: 'service_areas', importKey: 'service_area', globalCapable: true, required: true, href: '/clinic-admin/masters-hub' },
      { id: 'equipment', label: 'Equipment & devices', table: 'clinic_resources', href: '/clinic-admin/masters-hub' , inlineEditor: { kind: 'simple_master', table: 'clinic_resources', labelColumn: 'resource_name', fields: [
        { column: 'resource_name', label: 'Equipment name', required: true },
        { column: 'resource_type', label: 'Type', kind: 'select', required: true, options: ['machine', 'room', 'chair', 'device', 'other'] },
        { column: 'description', label: 'Description' },
        { column: 'capacity', label: 'Capacity', kind: 'number' },
        { column: 'is_available', label: 'Available', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'storage', label: 'Storage locations', table: 'storage_locations', importKey: 'storage_location', href: '/clinic-admin/masters-hub' },
      { id: 'departments', label: 'Departments', table: 'departments', importKey: 'department', href: '/clinic-admin/masters-hub' },

    ],
  },
  {
    id: 'people',
    title: 'Doctors & staff',
    items: [
      { id: 'clinic_owner', label: 'Clinic owner assigned', table: 'clinic_admins', required: true, href: '/clinic-admin/users-hub', hint: 'At least one user must hold the owner role for this clinic. Look the person up by the email they signed up with.', inlineEditor: { kind: 'clinic_owner' } },
      { id: 'doctors', label: 'Doctor profiles', table: 'doctor_profiles', importKey: 'doctor_profile', required: true, href: '/clinic-admin/users-hub' },
      { id: 'doctor_schedules', dependsOn: ['doctors','branches'], label: 'Doctor branch schedules', table: 'doctor_branch_schedules', importKey: 'doctor_branch_schedule', required: true },
      { id: 'doctor_fees', dependsOn: ['doctors','branches'], label: 'Doctor consultation fees', table: 'doctor_branch_fees', importKey: 'doctor_branch_fee', required: true },
      { id: 'staff', dependsOn: ['branches'], label: 'Staff members', table: 'branch_staff', required: true, href: '/clinic-admin/users-hub', inlineEditor: { kind: 'simple_master', table: 'branch_staff', labelColumn: 'full_name', fields: [
        { column: 'full_name', label: 'Full name', required: true },
        { column: 'staff_role', label: 'Role', kind: 'select', required: true, options: ['manager', 'branch_admin', 'receptionist', 'front_desk', 'doctor', 'paramedic', 'nurse', 'therapist', 'pharmacist', 'lab_technician', 'technician', 'billing_staff', 'accountant', 'counsellor', 'customer_support', 'marketing'] },
        { column: 'phone', label: 'Phone' },
        { column: 'email', label: 'Email' },
        { column: 'notes', label: 'Notes' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'rosters', dependsOn: ['staff'], label: 'Staff rosters', table: 'staff_rosters', href: '/clinic-admin/users-hub', inlineEditor: { kind: 'simple_master', table: 'staff_rosters', labelColumn: 'shift_label', fields: [
        { column: 'shift_label', label: 'Shift label', required: true, placeholder: 'Morning' },
        { column: 'staff_type', label: 'Staff type', kind: 'select', options: ['staff', 'doctor'] },
        { column: 'day_of_week', label: 'Day of week (0=Sun)', kind: 'number', required: true },
        { column: 'start_time', label: 'Start time (HH:MM)', required: true, placeholder: '09:00' },
        { column: 'end_time', label: 'End time (HH:MM)', required: true, placeholder: '18:00' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'commission_rules', dependsOn: ['procedures'], label: 'Commission rules', table: 'commission_rules', href: '/clinic-admin/commission-rules', inlineEditor: { kind: 'simple_master', table: 'commission_rules', labelColumn: 'rule_name', fields: [
        { column: 'rule_name', label: 'Rule name', required: true },
        { column: 'staff_role', label: 'Applies to role' },
        { column: 'procedure_category', label: 'Procedure category' },
        { column: 'commission_type', label: 'Commission type', kind: 'select', required: true, options: ['percentage', 'fixed'] },
        { column: 'commission_value', label: 'Value', kind: 'number', required: true },
        { column: 'applies_to', label: 'Applies to', kind: 'select', options: ['procedure', 'product', 'package', 'all'] },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
    ],
  },
  {
    id: 'clinical',
    title: 'What you treat & charge',
    items: [
      { id: 'treatment_categories', label: 'Treatment categories', table: 'treatment_categories', importKey: 'treatment_category', globalCapable: true, required: true, href: '/clinic-admin/masters-hub' },
      { id: 'procedure_types', dependsOn: ['treatment_categories'], label: 'Procedure types', table: 'procedure_types', importKey: 'procedure_type', globalCapable: true, required: true, href: '/clinic-admin/treatments' },
      { id: 'procedures', dependsOn: ['treatment_categories','procedure_types'], label: 'Procedures', table: 'clinic_procedures', importKey: 'procedure', required: true, href: '/clinic-admin/treatments', hint: 'The clinical treatment the clinic sells and prices (sessions, consumables, consent, machines). Load categories and types first.' },
      { id: 'services', dependsOn: ['procedures'], label: 'Services & consultations', table: 'procedure_services', importKey: 'procedure_service', required: true, href: '/clinic-admin/treatments', hint: 'The bookable / billable lines attached to a procedure — consultation, session variant, add-on, review.' },
      { id: 'packages', dependsOn: ['procedures'], label: 'Packages & memberships', table: 'treatment_packages', href: '/clinic-admin/packages', inlineEditor: { kind: 'simple_master', table: 'treatment_packages', labelColumn: 'package_name', fields: [
        { column: 'package_name', label: 'Package name', required: true },
        { column: 'package_code', label: 'Package code' },
        { column: 'package_category', label: 'Category' },
        { column: 'total_sessions', label: 'Total sessions', kind: 'number', required: true },
        { column: 'mrp', label: 'MRP (₹)', kind: 'number', required: true },
        { column: 'selling_price', label: 'Selling price (₹)', kind: 'number', required: true },
        { column: 'validity_days', label: 'Validity (days)', kind: 'number' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'lab_tests', label: 'Lab test catalogue', table: 'lab_test_catalog', importKey: 'lab_test', href: '/clinic-admin/masters-hub', inlineEditor: { kind: 'simple_master', table: 'lab_test_catalog', labelColumn: 'test_name', fields: [
        { column: 'test_name', label: 'Test name', required: true },
        { column: 'test_code', label: 'Test code' },
        { column: 'category', label: 'Category' },
        { column: 'sample_type', label: 'Sample type' },
        { column: 'turnaround_hours', label: 'Turnaround (hours)', kind: 'number' },
        { column: 'price', label: 'Price (₹)', kind: 'number', required: true },
        { column: 'unit', label: 'Unit' },
        { column: 'normal_range_text', label: 'Normal range' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'rx_templates', label: 'Prescription templates', table: 'prescription_templates', href: '/clinic-admin/masters-hub', inlineEditor: { kind: 'simple_master', table: 'prescription_templates', labelColumn: 'template_name', fields: [
        { column: 'template_name', label: 'Template name', required: true },
        { column: 'description', label: 'Description' },
        { column: 'instructions', label: 'Instructions' },
        { column: 'follow_up_instructions', label: 'Follow-up instructions' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'consents', label: 'Consent templates', table: 'consent_templates', importKey: 'consent_template', required: true },
      { id: 'consent_documents', dependsOn: ['procedures'], label: 'Consent forms (PDF / Word)', table: 'clinic_document_templates', documentCategory: 'consent', required: true, hint: 'Upload the clinic\u2019s signed consent formats and link them to procedures' },
      { id: 'rx_format_documents', label: 'Prescription format (PDF / Word)', table: 'clinic_document_templates', documentCategory: 'prescription_format', hint: 'The clinic\u2019s own prescription letterhead / layout' },
      { id: 'questionnaire_documents', label: 'Questionnaire templates (PDF / Word)', table: 'clinic_document_templates', documentCategory: 'questionnaire', hint: 'Intake or assessment forms the patient fills in' },

      { id: 'protocols', label: 'Diagnosis–treatment protocols', table: 'diagnosis_treatment_protocols', importKey: 'treatment_protocol', global: true },
      { id: 'appointment_types', label: 'Appointment types', table: 'appointment_types', importKey: 'appointment_type', globalCapable: true, required: true },
      { id: 'appointment_templates', label: 'Appointment templates', table: 'appointment_templates', importKey: 'appointment_template' },
      { id: 'visit_defaults', label: 'Visit workflow defaults', table: 'clinic_visit_workflow_defaults', importKey: 'visit_workflow_default' },
    ],
  },
  {
    id: 'inventory',
    title: 'Pharmacy & stock',
    items: [
      { id: 'product_categories', label: 'Product categories', table: 'product_categories', importKey: 'product_category', globalCapable: true, href: '/clinic-admin/masters-hub' },
      { id: 'brands', label: 'Brands', table: 'brands', importKey: 'brand', globalCapable: true, href: '/clinic-admin/masters-hub' },
      { id: 'medicines', label: 'Medicines / formulary', table: 'medications', importKey: 'medicine', globalCapable: true, required: true, href: '/clinic-admin/masters-hub' },
      { id: 'inventory_items', dependsOn: ['product_categories'], label: 'Products & consumables', table: 'inventory_items', importKey: 'inventory_item', required: true, href: '/clinic-admin/inventory' },
      { id: 'vendors', label: 'Vendors', table: 'vendors', importKey: 'vendor', href: '/clinic-admin/masters-hub' },
      { id: 'opening_stock', dependsOn: ['inventory_items'], label: 'Opening stock (batch & expiry)', table: 'inventory_batches', importKey: 'inventory_batch', required: true },
      { id: 'product_overrides', dependsOn: ['inventory_items','branches'], label: 'Branch product price overrides', table: 'branch_product_price_overrides', importKey: 'branch_product_price_override' },
      { id: 'replenishment', dependsOn: ['inventory_items'], label: 'Auto-replenishment rules', table: 'auto_replenishment_rules', importKey: 'auto_replenishment_rule' },
      { id: 'cold_chain', label: 'Cold chain devices', table: 'cold_chain_devices', importKey: 'cold_chain_device' },
      { id: 'calibration', label: 'Equipment calibration', table: 'equipment_calibration', importKey: 'equipment_calibration' },
      { id: 'maintenance', label: 'Equipment maintenance', table: 'equipment_maintenance', importKey: 'equipment_maintenance' },
    ],
  },
  {
    id: 'billing',
    title: 'Bills, tax & offers',
    items: [
      { id: 'gst_rates', label: 'GST rates', table: 'gst_rates', importKey: 'gst_rate', global: true, required: true },
      { id: 'hsn_codes', label: 'HSN / SAC codes', table: 'hsn_codes', importKey: 'hsn_code', global: true, required: true },
      { id: 'tax_rates', dependsOn: ['gst_rates'], label: 'Clinic tax rates', table: 'clinic_tax_rates', importKey: 'clinic_tax_rate', required: true },
      { id: 'invoice_series', label: 'Invoice numbering series', table: 'invoice_number_series', importKey: 'invoice_series', required: true },
      { id: 'expense_categories', label: 'Expense categories', table: 'expense_categories', importKey: 'expense_category' },
      { id: 'financial_accounts', label: 'Financial accounts', table: 'financial_accounts', importKey: 'financial_account' },
      { id: 'coupons', label: 'Coupons & vouchers', table: 'coupons', importKey: 'coupon' },
      { id: 'promo_codes', label: 'Promo codes', table: 'promo_codes', href: '/clinic-admin/marketing' , inlineEditor: { kind: 'simple_master', table: 'promo_codes', labelColumn: 'code', fields: [
        { column: 'code', label: 'Promo code', required: true, placeholder: 'WELCOME10' },
        { column: 'discount_type', label: 'Discount type', kind: 'select', required: true, options: ['percentage', 'fixed'] },
        { column: 'discount_value', label: 'Discount value', kind: 'number', required: true },
        { column: 'max_discount', label: 'Max discount (₹)', kind: 'number' },
        { column: 'min_purchase', label: 'Min bill (₹)', kind: 'number' },
        { column: 'valid_until', label: 'Valid until', kind: 'date' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'insurance', label: 'Insurance providers', table: 'insurance_providers', href: '/clinic-admin/masters-hub' , inlineEditor: { kind: 'simple_master', table: 'insurance_providers', labelColumn: 'provider_name', fields: [
        { column: 'provider_name', label: 'Provider name', required: true },
        { column: 'provider_code', label: 'Provider code' },
        { column: 'contact_phone', label: 'Contact phone' },
        { column: 'contact_email', label: 'Contact email' },
        { column: 'claim_submission_email', label: 'Claims email' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'memberships', label: 'Membership programs', table: 'membership_programs', href: '/clinic-admin/packages' , inlineEditor: { kind: 'simple_master', table: 'membership_programs', labelColumn: 'program_name', fields: [
        { column: 'program_name', label: 'Program name', required: true },
        { column: 'membership_fee', label: 'Membership fee (₹)', kind: 'number', required: true },
        { column: 'discount_type', label: 'Discount type', kind: 'select', required: true, options: ['percentage', 'fixed'] },
        { column: 'discount_percent', label: 'Discount %', kind: 'number' },
        { column: 'description', label: 'Description' },
        { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
      ] } },
      { id: 'branch_price_overrides', dependsOn: ['procedures','branches'], label: 'Branch / doctor price overrides', table: 'branch_price_overrides', importKey: 'branch_price_override' },
    ],
  },
  {
    id: 'patients',
    title: 'Patients & old records',
    items: [
      {
        id: 'patients',
        label: 'Patients',
        table: 'clinic_patient_relationships',
        importKey: 'patient',
        required: true,
        href: '/clinic-admin/patient-import',
        hint: 'Migrate old patient records with all 12 clinical & demographic fields — download the standard template, import an Excel sheet, or register one by one.',
      },
      { id: 'opening_balances', label: 'Opening balances & historic invoices', table: 'invoices', importKey: 'patient_opening_balance', hint: 'Dues, wallet credits and package sessions' },
      { id: 'wallets', label: 'Patient wallets', table: 'patient_wallets' },
      {
        id: 'historical_notes',
        label: 'Historical clinical notes',
        table: 'consultation_notes',
        importKey: 'patient_clinical_note',
        ocr: 'prescription',
        hint: 'One note per visit date — bulk import the sheet or scan old prescriptions',
      },
    ],
  },
  {
    id: 'access',
    title: 'Devices & dropdown lists',
    items: [
      { id: 'kiosks', label: 'Kiosk devices', table: 'doctor_kiosks', importKey: 'kiosk_device', global: true },
      { id: 'lookups', label: 'Lookup values', table: 'lookup_values', importKey: 'lookup_value', required: true },
      { id: 'feedback', label: 'Feedback questions', table: 'feedback_questions', importKey: 'feedback_question' },
      { id: 'icd_codes', label: 'ICD-10 diagnosis codes', table: 'icd_codes', importKey: 'icd_code', global: true },
      { id: 'appointment_statuses', label: 'Appointment statuses', table: 'appointment_statuses', importKey: 'appointment_status', global: true },
    ],
  },
];

export const CHECKLIST_ITEMS: ChecklistItem[] = ONBOARDING_CHECKLIST.flatMap((g) => g.items);
