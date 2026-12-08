// Auto-generated schema-accurate mock data for all remaining tables in the UI sandbox.
// Merged into createInitialMockTables() in mockData.ts.

import {
  DEMO_BRANCH_2_ID,
  DEMO_BRANCH_ID,
  DEMO_CLINIC_ID,
  DEMO_DOCTOR_2_USER_ID,
  DEMO_PATIENTS,
  DEMO_STAFF_USER_ID,
  DEMO_TIER_ID,
  DEMO_USER_ID,
} from './mockData';

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400_000).toISOString();
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86400_000).toISOString();
}

export function createExtendedMockTables(): Record<string, any[]> {
  const nowIso = new Date().toISOString();
  const todayStr = nowIso.slice(0, 10);

  return {
    accounting_period_locks: [
      {  },
      {  },
    ],
    aesthetics_assessments: [
      {  },
      {  },
    ],
    ai_analysis_comparisons: [
      {  },
      {  },
    ],
    ai_model_feedback: [
      {  },
      {  },
    ],
    ai_prompt_versions: [
      {  },
      {  },
    ],
    ai_prompts: [
      {  },
      {  },
    ],
    ai_query_logs: [
      {  },
      {  },
    ],
    analysis_pdf_status: [
      {  },
      {  },
    ],
    analysis_progress_reports: [
      {  },
      {  },
    ],
    analysis_quality_scores: [
      {  },
      {  },
    ],
    analysis_results: [
      {  },
      {  },
    ],
    analysis_scans: [
      {  },
      {  },
    ],
    analytics_metrics: [
      {  },
      {  },
    ],
    api_clients: [
      {  },
      {  },
    ],
    api_key_requests: [
      {  },
      {  },
    ],
    api_request_logs: [
      {  },
      {  },
    ],
    appointment_consumables: [
      {  },
      {  },
    ],
    appointment_deletion_reasons: [
      {  },
      {  },
    ],
    appointment_feedback: [
      {  },
      {  },
    ],
    appointment_logs: [
      {  },
      {  },
    ],
    appointment_previsit_intake: [
      {  },
      {  },
    ],
    appointment_risk_predictions: [
      {  },
      {  },
    ],
    appointment_services: [
      {  },
      {  },
    ],
    appointment_templates: [
      {  },
      {  },
    ],
    appointment_types: [
      {  },
      {  },
    ],
    appointment_waitlist: [
      {  },
      {  },
    ],
    audit_logs: [
      {  },
      {  },
    ],
    auto_replenishment_rules: [
      {  },
      {  },
    ],
    automated_reminders: [
      {  },
      {  },
    ],
    body_map_annotations: [
      {  },
      {  },
    ],
    bot_staff_tasks: [
      {  },
      {  },
    ],
    branch_booking_settings: [
      {  },
      {  },
    ],
    branch_business_hours: [
      {  },
      {  },
    ],
    branch_holidays: [
      {  },
      {  },
    ],
    branch_price_overrides: [
      {  },
      {  },
    ],
    branch_product_price_overrides: [
      {  },
      {  },
    ],
    brands: [
      {  },
      {  },
    ],
    broadcast_messages: [
      {  },
      {  },
    ],
    bulk_import_sessions: [
      {  },
      {  },
    ],
    call_logs: [
      {  },
      {  },
    ],
    campaign_send_history: [
      {  },
      {  },
    ],
    care_message_deliveries: [
      {  },
      {  },
    ],
    cash_register_audit_log: [
      {  },
      {  },
    ],
    cash_registers: [
      {  },
      {  },
    ],
    checklist_completions: [
      {  },
      {  },
    ],
    checklist_item_reviews: [
      {  },
      {  },
    ],
    clinic_ai_media_providers: [
      {  },
      {  },
    ],
    clinic_alert_settings: [
      {  },
      {  },
    ],
    clinic_attendance_settings: [
      {  },
      {  },
    ],
    clinic_bot_conversations: [
      {  },
      {  },
    ],
    clinic_bot_knowledge: [
      {  },
      {  },
    ],
    clinic_care_settings: [
      {  },
      {  },
    ],
    clinic_document_templates: [
      {  },
      {  },
    ],
    clinic_integrations: [
      {  },
      {  },
    ],
    clinic_package_consent_settings: [
      {  },
      {  },
    ],
    clinic_patient_id_rules: [
      {  },
      {  },
    ],
    clinic_procedure_branches: [
      {  },
      {  },
    ],
    clinic_role_access: [
      {  },
      {  },
    ],
    clinic_rx_section_layouts: [
      {  },
      {  },
    ],
    clinic_settings_audit: [
      {  },
      {  },
    ],
    clinic_setup_events: [
      {  },
      {  },
    ],
    clinic_setup_files: [
      {  },
      {  },
    ],
    clinic_setup_sessions: [
      {  },
      {  },
    ],
    clinic_tax_rates: [
      {  },
      {  },
    ],
    clinic_tokens: [
      {  },
      {  },
    ],
    clinic_video_accounts: [
      {  },
      {  },
    ],
    clinic_visit_workflow_defaults: [
      {  },
      {  },
    ],
    clinic_whatsapp_requests: [
      {  },
      {  },
    ],
    clinical_reports: [
      {  },
      {  },
    ],
    clinical_trial_applications: [
      {  },
      {  },
    ],
    clinical_trial_cases: [
      {  },
      {  },
    ],
    clinical_trial_subjects: [
      {  },
      {  },
    ],
    cold_chain_alerts: [
      {  },
      {  },
    ],
    cold_chain_devices: [
      {  },
      {  },
    ],
    cold_chain_readings: [
      {  },
      {  },
    ],
    commission_ledger: [
      {  },
      {  },
    ],
    commission_profile_levels: [
      {  },
      {  },
    ],
    commission_profiles: [
      {  },
      {  },
    ],
    commission_rules: [
      {  },
      {  },
    ],
    communication_logs: [
      {  },
      {  },
    ],
    comparison_templates: [
      {  },
      {  },
    ],
    complications: [
      {  },
      {  },
    ],
    comprehensive_audit_trail: [
      {  },
      {  },
    ],
    consent_templates: [
      {  },
      {  },
    ],
    consultation_notes: [
      {  },
      {  },
    ],
    contraindications: [
      {  },
      {  },
    ],
    cosmetic_analysis_results: [
      {  },
      {  },
    ],
    counsellor_observations: [
      {  },
      {  },
    ],
    coupons: [
      {  },
      {  },
    ],
    crash_logs: [
      {  },
      {  },
    ],
    data_erasure_requests: [
      {  },
      {  },
    ],
    deletion_requests: [
      {  },
      {  },
    ],
    demo_requests: [
      {  },
      {  },
    ],
    derma_case_sheet_events: [
      {  },
      {  },
    ],
    derma_case_sheets: [
      {  },
      {  },
    ],
    developer_accounts: [
      {  },
      {  },
    ],
    device_parameter_logs: [
      {  },
      {  },
    ],
    diagnosis_treatment_protocols: [
      {  },
      {  },
    ],
    diet_blood_reports: [
      {  },
      {  },
    ],
    diet_coach_messages: [
      {  },
      {  },
    ],
    diet_family_plans: [
      {  },
      {  },
    ],
    diet_label_scans: [
      {  },
      {  },
    ],
    diet_meal_items: [
      {  },
      {  },
    ],
    diet_meals: [
      {  },
      {  },
    ],
    diet_profiles: [
      {  },
      {  },
    ],
    diet_skin_correlations: [
      {  },
      {  },
    ],
    digital_twin_assessment_types: [
      {  },
      {  },
    ],
    digital_twin_models: [
      {  },
      {  },
    ],
    digital_twin_pins: [
      {  },
      {  },
    ],
    diseases: [
      {  },
      {  },
    ],
    dispensing_items: [
      {  },
      {  },
    ],
    dispensing_records: [
      {  },
      {  },
    ],
    doctor_branch_schedules: [
      {  },
      {  },
    ],
    doctor_license_history: [
      {  },
      {  },
    ],
    doctor_patient_relationships: [
      {  },
      {  },
    ],
    doctor_quick_notes: [
      {  },
      {  },
    ],
    doctor_recommendations: [
      {  },
      {  },
    ],
    doctor_services: [
      {  },
      {  },
    ],
    doctor_template_assignments: [
      {  },
      {  },
    ],
    drug_brands: [
      {  },
      {  },
    ],
    drug_categories: [
      {  },
      {  },
    ],
    drug_forms: [
      {  },
      {  },
    ],
    drug_interactions: [
      {  },
      {  },
    ],
    drug_master: [
      {  },
      {  },
    ],
    drug_schedule_types: [
      {  },
      {  },
    ],
    dynamic_insights: [
      {  },
      {  },
    ],
    education_content: [
      {  },
      {  },
    ],
    educational_resources: [
      {  },
      {  },
    ],
    enquiry_follow_ups: [
      {  },
      {  },
    ],
    enquiry_form_templates: [
      {  },
      {  },
    ],
    equipment_calibration: [
      {  },
      {  },
    ],
    equipment_maintenance: [
      {  },
      {  },
    ],
    equipment_shot_logs: [
      {  },
      {  },
    ],
    executive_budgets: [
      {  },
      {  },
    ],
    expense_categories: [
      {  },
      {  },
    ],
    expenses: [
      {  },
      {  },
    ],
    financial_audit_trail: [
      {  },
      {  },
    ],
    follow_up_schedules: [
      {  },
      {  },
    ],
    gift_card_redemptions: [
      {  },
      {  },
    ],
    gift_cards: [
      {  },
      {  },
    ],
    goods_received_notes: [
      {  },
      {  },
    ],
    gp_derma_reports: [
      {  },
      {  },
    ],
    gp_patient_relationships: [
      {  },
      {  },
    ],
    gp_patients: [
      {  },
      {  },
    ],
    grn_items: [
      {  },
      {  },
    ],
    gst_rates: [
      {  },
      {  },
    ],
    hair_analysis: [
      {  },
      {  },
    ],
    hair_product_analysis_results: [
      {  },
      {  },
    ],
    historical_case_sheet_staging: [
      {  },
      {  },
    ],
    historical_extraction_requests: [
      {  },
      {  },
    ],
    historical_import_jobs: [
      {  },
      {  },
    ],
    historical_pdf_batches: [
      {  },
      {  },
    ],
    historical_pdf_files: [
      {  },
      {  },
    ],
    hsn_codes: [
      {  },
      {  },
    ],
    icd_codes: [
      {  },
      {  },
    ],
    insurance_claims: [
      {  },
      {  },
    ],
    insurance_providers: [
      {  },
      {  },
    ],
    intake_form_templates: [
      {  },
      {  },
    ],
    inventory_alerts: [
      {  },
      {  },
    ],
    inventory_forecasts: [
      {  },
      {  },
    ],
    inventory_item_types: [
      {  },
      {  },
    ],
    inventory_transfer_items: [
      {  },
      {  },
    ],
    inventory_transfers: [
      {  },
      {  },
    ],
    inventory_writeoffs: [
      {  },
      {  },
    ],
    invoice_item_price_edits: [
      {  },
      {  },
    ],
    invoice_line_commissions: [
      {  },
      {  },
    ],
    invoice_number_series: [
      {  },
      {  },
    ],
    invoice_settings: [
      {  },
      {  },
    ],
    invoice_template_settings: [
      {  },
      {  },
    ],
    kiosk_device_audit_log: [
      {  },
      {  },
    ],
    kpi_anomalies: [
      {  },
      {  },
    ],
    lab_test_categories: [
      {  },
      {  },
    ],
    lab_test_results: [
      {  },
      {  },
    ],
    lesion_measurements: [
      {  },
      {  },
    ],
    lifestyle_daily: [
      {  },
      {  },
    ],
    lifestyle_fasts: [
      {  },
      {  },
    ],
    lifestyle_goals: [
      {  },
      {  },
    ],
    lifestyle_regimen_checks: [
      {  },
      {  },
    ],
    lifestyle_user_regimen: [
      {  },
      {  },
    ],
    lifestyle_vitals_logs: [
      {  },
      {  },
    ],
    lifestyle_water_logs: [
      {  },
      {  },
    ],
    lifestyle_weight_logs: [
      {  },
      {  },
    ],
    lookup_values: [
      {  },
      {  },
    ],
    loyalty_transactions: [
      {  },
      {  },
    ],
    marketing_assets: [
      {  },
      {  },
    ],
    marketing_campaigns: [
      {  },
      {  },
    ],
    marketing_posts: [
      {  },
      {  },
    ],
    mechanism_data: [
      {  },
      {  },
    ],
    medications: [
      {  },
      {  },
    ],
    medicine_analysis_results: [
      {  },
      {  },
    ],
    medicine_specific_analysis: [
      {  },
      {  },
    ],
    membership_programs: [
      {  },
      {  },
    ],
    message_templates: [
      {  },
      {  },
    ],
    mkt_studio_post_media: [
      {  },
      {  },
    ],
    mkt_studio_posts: [
      {  },
      {  },
    ],
    mkt_studio_videos: [
      {  },
      {  },
    ],
    outcome_scores: [
      {  },
      {  },
    ],
    package_consent_templates: [
      {  },
      {  },
    ],
    package_session_usage: [
      {  },
      {  },
    ],
    patient_attendance_metrics: [
      {  },
      {  },
    ],
    patient_billing_notifications: [
      {  },
      {  },
    ],
    patient_consents: [
      {  },
      {  },
    ],
    patient_contraindication_checks: [
      {  },
      {  },
    ],
    patient_custom_field_values: [
      {  },
      {  },
    ],
    patient_custom_fields: [
      {  },
      {  },
    ],
    patient_document_ocr: [
      {  },
      {  },
    ],
    patient_documents: [
      {  },
      {  },
    ],
    patient_enquiries: [
      {  },
      {  },
    ],
    patient_family_members: [
      {  },
      {  },
    ],
    patient_family_relations: [
      {  },
      {  },
    ],
    patient_feedback: [
      {  },
      {  },
    ],
    patient_followups: [
      {  },
      {  },
    ],
    patient_handbooks: [
      {  },
      {  },
    ],
    patient_lesion_tracker: [
      {  },
      {  },
    ],
    patient_marketing_consent: [
      {  },
      {  },
    ],
    patient_memberships: [
      {  },
      {  },
    ],
    patient_messages: [
      {  },
      {  },
    ],
    patient_notes: [
      {  },
      {  },
    ],
    patient_ocr_notifications: [
      {  },
      {  },
    ],
    patient_package_installments: [
      {  },
      {  },
    ],
    patient_packages: [
      {  },
      {  },
    ],
    patient_photo_profiles: [
      {  },
      {  },
    ],
    patient_progress_entries: [
      {  },
      {  },
    ],
    patient_progress_tracking: [
      {  },
      {  },
    ],
    patient_quotations: [
      {  },
      {  },
    ],
    patient_referral_sources: [
      {  },
      {  },
    ],
    patient_scan_sessions: [
      {  },
      {  },
    ],
    patient_schedule_notifications: [
      {  },
      {  },
    ],
    patient_segments: [
      {  },
      {  },
    ],
    patient_skin_profiles: [
      {  },
      {  },
    ],
    patient_surveys: [
      {  },
      {  },
    ],
    patient_treatment_plans: [
      {  },
      {  },
    ],
    patient_vitals: [
      {  },
      {  },
    ],
    payment_edit_log: [
      {  },
      {  },
    ],
    payment_method_changes: [
      {  },
      {  },
    ],
    payroll_records: [
      {  },
      {  },
    ],
    personalized_warnings: [
      {  },
      {  },
    ],
    petty_cash_transactions: [
      {  },
      {  },
    ],
    plan_sessions: [
      {  },
      {  },
    ],
    platform_role_access_defaults: [
      {  },
      {  },
    ],
    platform_whatsapp_credentials: [
      {  },
      {  },
    ],
    post_care_responses: [
      {  },
      {  },
    ],
    post_care_schedules: [
      {  },
      {  },
    ],
    pre_visit_questionnaires: [
      {  },
      {  },
    ],
    preconsult_photo_analyses: [
      {  },
      {  },
    ],
    prediction_procedures: [
      {  },
      {  },
    ],
    prediction_scan_images: [
      {  },
      {  },
    ],
    prediction_scans: [
      {  },
      {  },
    ],
    prescreening_conversations: [
      {  },
      {  },
    ],
    prescription_languages: [
      {  },
      {  },
    ],
    prescription_refill_requests: [
      {  },
      {  },
    ],
    prescription_templates: [
      {  },
      {  },
    ],
    pricing_tiers: [
      {  },
      {  },
    ],
    procedure_care_messages: [
      {  },
      {  },
    ],
    procedure_categories: [
      {  },
      {  },
    ],
    procedure_checklists: [
      {  },
      {  },
    ],
    procedure_consumables: [
      {  },
      {  },
    ],
    procedure_consumables_map: [
      {  },
      {  },
    ],
    procedure_doctor_assignments: [
      {  },
      {  },
    ],
    procedure_documentation: [
      {  },
      {  },
    ],
    procedure_documentation_templates: [
      {  },
      {  },
    ],
    procedure_reminders: [
      {  },
      {  },
    ],
    procedure_reports: [
      {  },
      {  },
    ],
    procedure_resources: [
      {  },
      {  },
    ],
    procedure_session_feedback: [
      {  },
      {  },
    ],
    procedure_types: [
      {  },
      {  },
    ],
    product_categories: [
      {  },
      {  },
    ],
    product_recall_alerts: [
      {  },
      {  },
    ],
    professional_credentials: [
      {  },
      {  },
    ],
    profile_conflict_review_queue: [
      {  },
      {  },
    ],
    profile_skin_analyses: [
      {  },
      {  },
    ],
    promo_campaigns: [
      {  },
      {  },
    ],
    promo_codes: [
      {  },
      {  },
    ],
    promo_media_jobs: [
      {  },
      {  },
    ],
    promo_opt_outs: [
      {  },
      {  },
    ],
    purchase_order_items: [
      {  },
      {  },
    ],
    purchase_orders: [
      {  },
      {  },
    ],
    push_broadcast_recipients: [
      {  },
      {  },
    ],
    push_broadcasts: [
      {  },
      {  },
    ],
    qa_test_cases: [
      {  },
      {  },
    ],
    qa_test_results: [
      {  },
      {  },
    ],
    qa_test_runs: [
      {  },
      {  },
    ],
    quotation_items: [
      {  },
      {  },
    ],
    recall_campaigns: [
      {  },
      {  },
    ],
    recall_recipients: [
      {  },
      {  },
    ],
    recommendation_procedures: [
      {  },
      {  },
    ],
    redo_services: [
      {  },
      {  },
    ],
    referrals: [
      {  },
      {  },
    ],
    refunds: [
      {  },
      {  },
    ],
    register_transactions: [
      {  },
      {  },
    ],
    remote_scan_requests: [
      {  },
      {  },
    ],
    report_analyses: [
      {  },
      {  },
    ],
    report_delivery_log: [
      {  },
      {  },
    ],
    report_layouts: [
      {  },
      {  },
    ],
    report_template_sections: [
      {  },
      {  },
    ],
    report_template_versions: [
      {  },
      {  },
    ],
    report_templates: [
      {  },
      {  },
    ],
    research_consent_audit: [
      {  },
      {  },
    ],
    resource_bookings: [
      {  },
      {  },
    ],
    resource_maintenance: [
      {  },
      {  },
    ],
    resource_types: [
      {  },
      {  },
    ],
    retail_sales: [
      {  },
      {  },
    ],
    revenue_forecasts: [
      {  },
      {  },
    ],
    rfq_items: [
      {  },
      {  },
    ],
    rfqs: [
      {  },
      {  },
    ],
    role_permissions: [
      {  },
      {  },
    ],
    role_responsibilities: [
      {  },
      {  },
    ],
    roster_exceptions: [
      {  },
      {  },
    ],
    scan_backfill_runs: [
      {  },
      {  },
    ],
    scan_regions: [
      {  },
      {  },
    ],
    scan_subcategories: [
      {  },
      {  },
    ],
    schedule_templates: [
      {  },
      {  },
    ],
    service_areas: [
      {  },
      {  },
    ],
    service_categories: [
      {  },
      {  },
    ],
    service_default_issue_settings: [
      {  },
      {  },
    ],
    session_notifications: [
      {  },
      {  },
    ],
    session_templates: [
      {  },
      {  },
    ],
    shift_handovers: [
      {  },
      {  },
    ],
    skin_analysis: [
      {  },
      {  },
    ],
    sms_configurations: [
      {  },
      {  },
    ],
    staff_advances: [
      {  },
      {  },
    ],
    staff_attendance: [
      {  },
      {  },
    ],
    staff_availability: [
      {  },
      {  },
    ],
    staff_commission_assignments: [
      {  },
      {  },
    ],
    staff_leave_balances: [
      {  },
      {  },
    ],
    staff_leave_requests: [
      {  },
      {  },
    ],
    staff_performance_reviews: [
      {  },
      {  },
    ],
    staff_reminders: [
      {  },
      {  },
    ],
    staff_rosters: [
      {  },
      {  },
    ],
    staff_service_commissions: [
      {  },
      {  },
    ],
    staff_transfer_log: [
      {  },
      {  },
    ],
    standard_clinic_masters: [
      {  },
      {  },
    ],
    stock_adjustment_reasons: [
      {  },
      {  },
    ],
    stock_audit_items: [
      {  },
      {  },
    ],
    stock_audits: [
      {  },
      {  },
    ],
    stock_batches: [
      {  },
      {  },
    ],
    stock_consumption: [
      {  },
      {  },
    ],
    stock_reconciliation_alerts: [
      {  },
      {  },
    ],
    stock_transactions: [
      {  },
      {  },
    ],
    stockout_predictions: [
      {  },
      {  },
    ],
    subscribers: [
      {  },
      {  },
    ],
    support_ticket_notes: [
      {  },
      {  },
    ],
    survey_templates: [
      {  },
      {  },
    ],
    system_config: [
      {  },
      {  },
    ],
    targeted_skin_analysis: [
      {  },
      {  },
    ],
    treatment_categories: [
      {  },
      {  },
    ],
    treatment_package_items: [
      {  },
      {  },
    ],
    treatment_packages: [
      {  },
      {  },
    ],
    treatment_protocol_templates: [
      {  },
      {  },
    ],
    treatment_suggestions: [
      {  },
      {  },
    ],
    trial_adverse_events: [
      {  },
      {  },
    ],
    units_of_measure: [
      {  },
      {  },
    ],
    user_login_events: [
      {  },
      {  },
    ],
    user_notification_preferences: [
      {  },
      {  },
    ],
    user_notification_tokens: [
      {  },
      {  },
    ],
    user_permission_overrides: [
      {  },
      {  },
    ],
    user_recommendations: [
      {  },
      {  },
    ],
    vendor_product_mapping: [
      {  },
      {  },
    ],
    vendor_quotation_items: [
      {  },
      {  },
    ],
    vendor_quotations: [
      {  },
      {  },
    ],
    virtual_consultations: [
      {  },
      {  },
    ],
    voucher_redemptions: [
      {  },
      {  },
    ],
    voucher_templates: [
      {  },
      {  },
    ],
    vouchers: [
      {  },
      {  },
    ],
    wallet_transactions: [
      {  },
      {  },
    ],
    webhook_deliveries: [
      {  },
      {  },
    ],
    webhook_endpoints: [
      {  },
      {  },
    ],
    whatsapp_bot_settings: [
      {  },
      {  },
    ],
    whatsapp_configurations: [
      {  },
      {  },
    ],
    whatsapp_message_templates: [
      {  },
      {  },
    ],
    latest_platform_versions: [
      { id: 'ver-1', app_name: 'clinic', version: '2.4.0', build_number: 240, released_at: daysAgo(2), notes: 'UI Sandbox Release' },
    ],
    stock_movements: [
      { id: 'sm-1', clinic_id: DEMO_CLINIC_ID, branch_id: DEMO_BRANCH_ID, item_id: '91000000-0000-4000-8000-000000000001', item_name: 'Niacinamide 5% Repair Serum', movement_type: 'purchase', quantity: 20, unit_cost: 600, created_at: daysAgo(3) },
      { id: 'sm-2', clinic_id: DEMO_CLINIC_ID, branch_id: DEMO_BRANCH_ID, item_id: '91000000-0000-4000-8000-000000000002', item_name: 'Broad Spectrum SPF 50+ Gel', movement_type: 'sale', quantity: -4, unit_cost: 450, created_at: daysAgo(1) },
    ],
    staff_payroll: [
      { id: 'sp-1', clinic_id: DEMO_CLINIC_ID, branch_id: DEMO_BRANCH_ID, staff_id: '97000000-0000-4000-8000-000000000002', staff_name: 'Samir Rao', month: todayStr.slice(0, 7), base_salary: 35000, bonus: 2500, deductions: 1200, net_pay: 36300, status: 'paid', created_at: daysAgo(5) },
    ],
    procedure_session_photos: [
      { id: 'psp-1', clinic_id: DEMO_CLINIC_ID, session_id: 'ps-1', patient_id: DEMO_PATIENTS[1].id, photo_type: 'before', photo_url: '/placeholder.svg', notes: 'Baseline before peel', created_at: daysAgo(14) },
    ],
    digital_consents: [
      { id: 'dc-1', clinic_id: DEMO_CLINIC_ID, patient_id: DEMO_PATIENTS[1].id, template_name: 'Chemical Peel Informed Consent', status: 'signed', signed_at: daysAgo(14), created_at: daysAgo(14) },
    ],
    unified_patient_sessions: [
      { id: 'ups-1', clinic_id: DEMO_CLINIC_ID, patient_id: DEMO_PATIENTS[0].id, doctor_id: DEMO_USER_ID, session_type: 'consultation', status: 'completed', session_date: todayStr, summary: 'Acne follow-up & regimen review', created_at: daysAgo(1) },
    ],
  };
}
