# Project architecture rules

<!-- LOVABLE:BEGIN -->
- Historical PDFs use clinic-scoped paths and exact-ID server linking without OCR; quotation and Super Admin approval gate every extraction job.
<!-- LOVABLE:END -->

- Cleanup uses password/OTP; archive retains files/profiles. Polling never deletes. Next/Back tracks current jobs, locks progress, rescans freed IDs; DELETE audits outside appointment_logs.
- Consumable add/edit is shared; visit quantities separate. Rooms use procedure_resources, branch availability and service overrides.

- Intake: server-validated appointment/patient/clinic, clinic opt-ins; DermaSheet current visit only, preserve SOAP. Summary sends claim atomically; never resend uncertain outcomes.
- Intake routing snapshots template selection per appointment via claim_intake_delivery. Separate intake/profile settings tabs share public renderers for previews; token loads return only clinic branding fields, never settings.

- SOAP uses shared parsing/formatting for summaries and AI notes; never raw JSON prose.
- Doctor patient branch selection uses clinic relationship branch membership, not unscoped doctor relationships, and ignores stale loads after branch switches.

- Package-sale forms validate a selected consulting doctor before saving an invoice; patient_packages enforces clinic doctor membership server-side, and activation never retries by dropping the invoice link.
- Opening-balance package imports resolve clinic Doctor Email to doctor user ID before balance writes; never attribute sessions to uploader.
- Prescription HTML/PDF keep digital branding; pre-printed suppression is only in print CSS.

- Clinic-video: server-checked Super Admin, atomic credits, clinic locks, idempotent IDs, private clips. Stuck jobs block only own clinic/video.
- Per-clinic video keys are server secret references restricted to the video namespace, never database credentials; admin grants require a payment reference and an append-only ledger.
- Consumer speech uses authenticated consumer-sarvam and shared recording/playback controls; report audio stays in memory, never WhatsApp or public storage, and generation starts only on explicit user action.

- Portal links and roots use registered landing routes to preserve bookmarks.
- Migration baseline: supabase/migrations/00000000000000_baseline_schema.sql, applied on Dev/Staging/Prod 2026-09-29. Never restore supabase/migrations_archive/pre_baseline files; the CLI would rerun them.
- Release Console fixes run via schema-diff + Management API, one transaction per item, so each change is reviewable.
- Patient URLs use project-bound app-url.ts. All variants mount publicPatientRoutes; exact form paths bypass TenantAccessGate. Services validate tokens, not gateway JWT.
- Build-time DB: MEDIKNO_TIER > release tag (<portal>-vX.Y.Z → Prod) > BRANCH_ENV map in vite.config.ts (unknown→Dev); tierless hosted builds fail and Prod/Staging assert the client DB, so no live site ships on the wrong database.
- No-GST clinics (clinics.tax_mode='none') bill through src/components/billing/nonGst (useBillingSettings zeroes rates, billOutput prints a Receipt) plus DB insert triggers forcing zero tax; GST code stays untouched so GST clinics can't regress.
- Supabase deploy workflow runs `supabase db push --include-all` because migration timestamps land out of order; without it the CLI refuses and Staging/Prod silently skip schema changes.
- Branch tax_mode ('inherit'|'gst'|'none') overrides clinic's via branch_is_no_gst() (DB) and useClinicTaxMode(clinicId, branchId) (UI), so screen and saved bill agree.
- Branch-limited services: branch_availability_mode + clinic_procedure_branches, filtered in src/lib/branchServiceFilter.ts; "All branches" shows everything, and booking forms switch branch via pickBranchForService so a booking never lands at a branch that doesn't offer the service.
- Package-installment checks treat a visit as a package session when it is package_covered or linked to a procedure session (isPackageSession), because later sessions are often saved as "paid".
- Portal guards trust the per-device role cache (src/lib/deviceSession.ts) and redirect only on a definitive "no access"; auth storage is mirrored into Capacitor Preferences at build time, so slow checks never log phone apps out.
- Practitioner PINs: new doctors/staff are seeded with a default PIN flagged must_change_pin; shared stations replace it via change_practitioner_pin (needs the current PIN), so default PINs can't stay in use.
- Consent links resolve the booked procedure's own consent template server-side (public-consent-sign); if none exists one is generated and saved as an inactive draft for clinic review, so every procedure gets a specific form.
- Consumer PDFs use src/lib/reports/pdf/consumerReportPdf.ts and OS sharing, not DOM capture (blank in WebViews). Bilingual reports wrap single-language builders with withBilingual (src/lib/reports/pdf/bilingual.ts), reusing ReportDocument via jsPDF wrappers and translate-report.
- Android photo access goes through the system photo picker (no READ_MEDIA_IMAGES/VIDEO in the manifest); usePermissionManager treats photos as granted on API 33+ — Google Play rejects apps that declare those permissions.
- WhatsApp text sends go through supabase/functions/_shared/whatsapp.ts (greenSendText/toWaChatId); services keep only their own message text, so phone formatting and retry stay identical everywhere.
- OTP codes are created only via supabase/functions/_shared/otp.ts generateOtp (crypto random), never Math.random, so codes stay unguessable in every OTP service.
- Doctor calendar bookings bump the grid refresh key; legacy events list doesn't refresh it.
- Consent views use fillConsentText/shared normalization and treating-doctor names from profiles, not nonexistent doctor-profile name columns; onboarding uploads use supported EntityType values to avoid undefined labels.
- Therapist-only selectors share isTherapistRole; broader clinical-executor eligibility stays separate so unrelated professions are not mislabeled.
- Staff onboarding updates the HR row seeded by branch_staff using clinic_id plus user_id; task selectors use get_task_board_members IDs because assignments reference staff_members, not doctor_profiles.
- Payments commit via collect_invoice_payment (payments, balances, installments together); the collectInvoicePayment wrapper rounds to paise first so float math can't fail precision checks; receipts reference payment records.
- Calendar/patient collection uses QuickCollectSheet with exact invoice/clinic; packageVisitBilling excludes covered lines from completion/extras bills and ignores unpaid covered-only drafts (never package sales or payments), preserving installments/extras.
- ZenotiStyleBookingForm keeps quick/full; CalendarProcedureBooking keeps plans. public-book-appointment validates public patient/service writes.
- Prediction report portal aliases re-export the shared report to keep PDF/retry fixes identical; clinical journey data uses useClinicalPatientJourneyData, separate from consumer journey auth and shape. Whole-rupee summaries use formatRoundedINR for display only.
- IDs stay clinic-scoped; temporary metadata allows one audited pre-booking edit. Allocation locks clinic writes, scans imports, and requires unique prefixes for branch counters.
- Clinic pickers use paginated searchClinicPatients and clinic relationship IDs (legacy code fallback); kiosk uses the same server-side precedence to find IDs beyond initial results.
- Prediction PDFs: file saver, not Share.
- Clinical report deadlines pass an AbortSignal through Gemini calls; timers always cleared.
- Shared patient registry segments use optional portal branch context, and staff patient links stay in the staff portal; admin-only providers must not be required by shared reception pages.
- Global billing quick actions open shared invoice, collection and package dialogs locally; finished-visit invoices carry patient and appointment identifiers into the existing service prefill.
- Reception calendar collection supplies its staff clinic explicitly; collection load failures must expose retry rather than an empty success state.
- Registration/import reuse only unique exact phone/name/DOB (or email+exact name) matches; other-clinic emails never block (private email used), profiles aren't rewritten; incomplete identity needs review. Imports validate dates first and roll back only new accounts on failure.
- Rebooking preserves service snapshots and cancels failed copies; origin stays in logs. rebookingSlots validates local-day availability with clinic-scoped conflicts and stale-load guards to prevent invalid selections.
- Billing action controls mirror get_clinic_action_permissions; invoice creation and collection enforce the same clinic responsibility matrix server-side, so hidden controls cannot be bypassed by direct requests.
- Billing dashboards fetch all clinic/branch-scoped invoice pages through fetchAllInvoices, so totals do not depend on different screen limits.
- Case-sheet PDF calls accept explicit clinic context and use saved letterhead margins at PDF page level rather than competing wrapper padding, so each page retains the configured clearance.
- Package sale invoices are never a visit's own bill: duplicate-visit guards, auto-linking and POS token lookups skip invoice_type 'package', so a package linked to a visit cannot block that visit's billing.
- assign_clinic_patient_code copies/generates one clinic ID into clinic_patient_id and patient_code; never write custom_patient_id.
- src/App.tsx mounts all portal trees (clinic, doctor, staff, admin, kiosk, dermatoscope, gp, gp-derma, academy, consumer); variants prune unused trees. ConsumerRoutes alone leaves clinic sites blank.
- Clinic formulary imports use clinicFormularyScope without a doctor owner; labs target lab_test_catalog, matching their lists.
- Historical filenames match active clinic IDs exactly.
- PhoneInput keeps E.164 overseas and Indian national phones; never truncate. .npmrc keeps legacy-peer-deps.
- Imports index sheet IDs; rescans keep family decisions. Bulk IDs validate together; exports keep source/reasons. Family row links persist until save; failed relatives never link.
- Doctor/staff-added medicines save as 'pending'; only review_clinic_medication approves them per branch and creates inventory_items, so formulary and stock never drift.
- Referrals live in clinic-scoped patient_referral_sources; imports save names 'pending', resolve_clinic_referrals runs on the final chunk; referral names never create patients or auto-map to other fields.
- searchClinicPatients uses search_clinic_patients; registry uses member-checked, capped get_clinic_patient_registry_page, never browser roster loads. Big reads use fetchAllRows (1,000-row cap; .in() overflows URLs); calendar: get_clinic_day_activities/get_calendar_day_enrichment.
- MIS/Daily Sales/Tax Summary use member-checked aggregate RPCs.

- Bots are service-only and clinic-instance scoped; credits/messages atomic. Manual alerts log attempts, WhatsApp only; uncertain sends never retry. Unfinished actions escalate; template failures never fabricate regimens.
- Team chat/reminders use clinic-member RLS/private DMs; failures never undo bookings.
- Added services share visits/reserve rooms via serviceRoomBooking.ts; room views repeat visits.
- Settings Hub owns tab/sub links and onboarding editors; calendar uses clinic colors/context.
- Care: exact booking IDs/private tokens; NPS keeps 0–10 with unique request; reusable common consent never replaces procedure forms.
- Clinic queries fail closed. Doctor portals use doctorClinicId/clinic links; loadClinicDoctors keeps row/user IDs and profiles names; segments use get_clinic_segment_customers. Clinical services validate membership/linkage, including parent scope. GP drafts cannot read recipient clinics.
- record_invoice_coupon_usage counts within invoice writes; never call a separate counter RPC, preventing lost counts on failure/concurrent checkout.
- Stock/invoice writes are clinic transactions; consent links copy templates; benefits debit atomically; rosters use get_clinic_doctor_patients_page.
- auditedQueries scopes reads; modal menus portal inside dialogs. Added-service pickers use the saved visit branch and recheck before adding.

- Rx layout: doctor (if allowed) → clinic_rx_section_layouts per-doctor → clinic → default; admins can lock.
- No internal record IDs on screen: names, clinic IDs or displayRef.ts appointmentRef keep references readable.
