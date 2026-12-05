import { PortalNotFound } from '@/components/routing/PortalNotFound';

import { Route, Routes, Navigate, useLocation } from "react-router-dom";
import { DoctorProtectedRoute } from "./components/DoctorProtectedRoute";
import { DoctorLayout } from "@/doctor/components/layout/DoctorLayout";
import { RouteAccessGuard } from "./components/RouteAccessGuard";
import { useParams } from "react-router-dom";

const SessionAliasRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/doctor/session-report?sessionId=${id}`} replace />;
};
const QueryRedirect = ({ to }: { to: string }) => {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
};

// Doctor pages
import DoctorLogin from "./pages/DoctorLogin";
import DoctorRegister from "./pages/DoctorRegister";
import DoctorDashboard from "./pages/DoctorDashboard";
import DoctorAnalysisCenter from "./pages/DoctorAnalysisCenter";
import DoctorPatients from "./pages/DoctorPatients";
import DoctorUnifiedReport from "./pages/DoctorUnifiedReport";
import DoctorReportPrint from "./pages/DoctorReportPrint";
import DoctorReports from "./pages/DoctorReports";
import DoctorSessionReport from "../pages/DoctorSessionReport";
import { DoctorCalendar } from "./pages/DoctorCalendar";
import CareFollowUpPage from '@/components/clinical/FollowUpCalendar';
import DoctorConsultationCalendar from "./pages/DoctorConsultationCalendar";
import DoctorWorkflowApprovals from "../pages/DoctorWorkflowApprovals";
import DoctorSettings from "./pages/DoctorSettings";
import DoctorNotifications from "./pages/DoctorNotifications";
import DoctorNewSession from "./pages/DoctorNewSession";
import DoctorSessionsOptimized from "./pages/DoctorSessionsOptimized";
import DoctorPrescriptions from "./pages/DoctorPrescriptions";
import DoctorDocuments from "./pages/DoctorDocuments";
import DoctorAIFeedback from "./pages/DoctorAIFeedback";
import ProcedureBooking from "./pages/ProcedureBooking";
import ProcedureReminders from "./pages/ProcedureReminders";
import ProcedureManagement from "./pages/ProcedureManagement";
import ProcedureCheckIn from "./pages/ProcedureCheckIn";
import PatientAnalytics from "./pages/PatientAnalytics";
import OutcomeDashboard from "./pages/OutcomeDashboard";
import PatientConsentRequest from "./pages/PatientConsentRequest";
import PublicBookingPage from "./pages/PublicBookingPage";
import PatientFeedbackPage from "./pages/PatientFeedbackPage";
import { BranchProvider } from "@/contexts/BranchContext";
import DermaSheetView from "./pages/DermaSheetView";
import DermaSheetLanding from "./pages/DermaSheetLanding";
// Scan related pages
import DoctorSessionScanSelection from "../pages/DoctorSessionScanSelection";
import DoctorSessionScan from "../pages/DoctorSessionScan";
import DoctorScanSelection from "../pages/DoctorScanSelection";
import DoctorScan from "../pages/DoctorScan";
import { TreatmentHistory } from "./pages/TreatmentHistory";
import DigitalTwinPage from "./pages/DigitalTwinPage";
import DigitalTwinLanding from "./pages/DigitalTwinLanding";
import { ProgressPhotos } from "./pages/ProgressPhotos";
import { QuickNotes } from "./pages/QuickNotes";
import InvoiceHistoryPage from "@/pages/patient/InvoiceHistoryPage";
import PatientBillingPage from "@/pages/patient/PatientBillingPage";
import UserGuide from "@/shared/components/help/UserGuide";
import DoctorEnquiries from "./pages/DoctorEnquiries";
import DoctorAppointmentsToday from "./pages/DoctorAppointmentsToday";
import TeleConsultations from "./pages/TeleConsultations";
import VideoConsultationRoom from "./components/tele/VideoConsultationRoom";
import EducationLibrary from "./pages/EducationLibrary";
import PatientProfilePage from "@/pages/PatientProfilePage";
import PatientAnalysisPage from "@/pages/PatientAnalysisPage";
import PatientTimelinePage from "@/pages/PatientTimelinePage";
import { KioskDashboard } from "@/kiosk/pages/KioskDashboard";
import { LabOrderDetailScreen } from "@/shared/lab/LabOrderDetailScreen";
const LegacyFacialReportRedirect = () => {
  const location = useLocation();
  const qs = new URLSearchParams(location.search);
  const id = qs.get('analysisId');
  const patientId = qs.get('patientId');
  const target = id ? `/doctor/report/facial/${id}${patientId ? `?patientId=${patientId}` : ''}` : '/doctor/reports';
  return <Navigate to={target} replace />;
};

const LegacyHairReportRedirect = () => {
  const location = useLocation();
  const qs = new URLSearchParams(location.search);
  const id = qs.get('analysisId');
  const patientId = qs.get('patientId');
  const target = id ? `/doctor/report/hair/${id}${patientId ? `?patientId=${patientId}` : ''}` : '/doctor/reports';
  return <Navigate to={target} replace />;
};

const LegacyTargetedSkinRedirect = () => {
  const location = useLocation();
  const qs = new URLSearchParams(location.search);
  const id = qs.get('analysisId') || qs.get('id');
  const patientId = qs.get('patientId');
  const target = id ? `/doctor/report/skin/${id}${patientId ? `?patientId=${patientId}` : ''}` : '/doctor/reports';
  return <Navigate to={target} replace />;
};

const LegacyPatientProfileRedirect = () => {

  const location = useLocation();
  const id = location.pathname.split('/').pop();
  return <Navigate to={`/doctor/patient/${id}${location.search}`} replace />;
};

const ScanRedirect = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  // /doctor/scan/:category → keep the category as the analysis type
  const segments = location.pathname.split('/').filter(Boolean);
  const maybeCategory = segments[segments.indexOf('scan') + 1];
  const categoryMap: Record<string, string> = {
    facial: 'facial',
    face: 'facial',
    hair: 'hair',
    scalp: 'hair',
    skin: 'skin',
    targeted: 'skin',
    'targeted-skin': 'skin',
  };
  if (maybeCategory && categoryMap[maybeCategory] && !params.get('type')) {
    params.set('type', categoryMap[maybeCategory]);
  }
  const qs = params.toString();
  return <Navigate to={`/doctor/scan${qs ? `?${qs}` : ''}`} replace />;
};



export const DoctorRoutes = () => {
  return (
    <Routes>
      {/* Doctor Authentication Routes - no protection */}
      <Route path="login" element={<DoctorLogin />} />
      <Route path="register" element={<DoctorRegister />} />
      
      {/* Patient Consent - no protection (for patients to approve) */}
      <Route path="consent" element={<PatientConsentRequest />} />
      
      {/* Public Booking - no protection (for patients to book) */}
      <Route path="book" element={<PublicBookingPage />} />
      
      {/* Patient Feedback - no protection (for patients to review) */}
      <Route path="feedback" element={<PatientFeedbackPage />} />
      <Route path="follow-ups" element={<DoctorProtectedRoute><DoctorLayout title="Follow-up Calendar"><CareFollowUpPage /></DoctorLayout></DoctorProtectedRoute>} />
      
      {/* Core Doctor Routes - protected with DoctorProtectedRoute */}
      <Route path="" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Calendar" defaultCollapsed={true}>
            <DoctorCalendar />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      <Route path="dashboard" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:dashboard"><DoctorLayout>
            <DoctorDashboard />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      {/* Analysis Center Routes */}
      <Route path="analysis" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:analysis"><DoctorLayout>
            <DoctorAnalysisCenter />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      <Route path="analysis/:patientId" element={
        <DoctorProtectedRoute>
          <DoctorLayout>
            <PatientAnalysisPage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      <Route path="analysis/:patientId/timeline" element={
        <DoctorProtectedRoute>
          <DoctorLayout>
            <PatientTimelinePage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      {/* DermaSheet - Landing Page */}
      <Route path="dermasheet" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:dermasheet"><DoctorLayout title="DermaSheet">
            <DermaSheetLanding />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      {/* DermaSheet - Case Sheet Management */}
      <Route path="case-sheet/:patientId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Case Sheet" defaultCollapsed={true} hideSidebar hideHeader>
            <DermaSheetView />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      <Route path="lab-orders/:orderId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Lab Order">
            <LabOrderDetailScreen mode="doctor" backHref="/doctor" />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      {/* Patients — the real searchable patient list */}
      <Route path="patients" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:patients"><DoctorLayout title="Patients">
            <DoctorPatients />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      <Route path="notifications" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Notifications">
            <DoctorNotifications />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      <Route path="reports" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:reports"><DoctorLayout title="Reports">
            <DoctorReports />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="analytics" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:analytics"><DoctorLayout title="Patient Analytics">
            <PatientAnalytics />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="outcomes" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:outcomes"><DoctorLayout title="Treatment Outcomes">
            <OutcomeDashboard />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="ai-feedback" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:ai-feedback"><DoctorLayout title="AI Feedback">
            <DoctorAIFeedback />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="education" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:education"><DoctorLayout title="Education Library">
            <EducationLibrary />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="patient/:id" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Patient Profile" defaultCollapsed={true}>
            <PatientProfilePage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      {/* Old Targeted Skin link → main report screen (same report layout) */}
      <Route path="report/enhanced-targeted-skin" element={<LegacyTargetedSkinRedirect />} />
      <Route path="report/:type/:id" element={
        <DoctorProtectedRoute>
          <DoctorLayout>
            <DoctorUnifiedReport />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      
      {/* Unified Scan Routes - simplified structure */}
      <Route path="scan" element={
        <DoctorProtectedRoute>
          <DoctorSessionScan />
        </DoctorProtectedRoute>
      } />
      
      {/* Legacy scan routes - redirect to new structure (preserve query string) */}
      <Route path="session-scan-selection" element={
        <DoctorProtectedRoute>
          <ScanRedirect />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/session/scan" element={
        <DoctorProtectedRoute>
          <ScanRedirect />
        </DoctorProtectedRoute>
      } />
      <Route path="scan-selection" element={
        <DoctorProtectedRoute>
          <ScanRedirect />
        </DoctorProtectedRoute>
      } />
      <Route path="scan/:category" element={
        <DoctorProtectedRoute>
          <ScanRedirect />
        </DoctorProtectedRoute>
      } />
      
      {/* Print-specific route - no layout or protection needed for printing */}
      <Route path="report/print/:type/:id" element={<DoctorReportPrint />} />
      
      {/* New simplified routes */}
      <Route path="new-session" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:new-session"><DoctorLayout title="New Session">
            <DoctorNewSession />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="sessions" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Sessions">
            <DoctorSessionsOptimized />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="approvals" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Treatment Approvals">
            <DoctorWorkflowApprovals />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      
      {/* Legacy workflow routes - redirect to new structure */}
      <Route path="workflow/sessions" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/sessions/:id" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/approvals" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/approvals" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/approvals/:id" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/approvals" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/activity" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/priorities" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="workflow/schedule" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor" replace />
        </DoctorProtectedRoute>
      } />
      
      {/* Calendar redirect to root */}
      <Route path="calendar" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="appointments" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:appointments"><DoctorLayout title="Appointments">
            <DoctorAppointmentsToday />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      {/* Consultation schedule (was "My Patients") */}
      <Route path="schedule" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:schedule"><DoctorLayout title="Schedule">
            <DoctorConsultationCalendar />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      {/* Legacy alias */}
      <Route path="my-patients" element={<Navigate to="/doctor/schedule" replace />} />

      <Route path="prescriptions" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Prescriptions">
            <DoctorPrescriptions />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="documents" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Documents">
            <DoctorDocuments />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="procedures/checkin" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Procedure Check-In">
            <ProcedureCheckIn />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="procedures/manage" element={<Navigate to="/clinic-admin/procedures" replace />} />
      <Route path="procedures/book" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Book Procedure">
            <ProcedureBooking />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="procedures/reminders" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Procedure Reminders">
            <ProcedureReminders />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      {/* Redirects for moved routes -- now in Clinic Admin */}
      <Route path="packages" element={<Navigate to="/clinic-admin/packages" replace />} />
      <Route path="referrals" element={<Navigate to="/clinic-admin/referrals" replace />} />
      <Route path="recall" element={<Navigate to="/clinic-admin/recall-campaigns" replace />} />
      <Route path="staff" element={<Navigate to="/clinic-admin/hr-payroll" replace />} />
      <Route path="loyalty" element={<Navigate to="/clinic-admin/loyalty" replace />} />
      <Route path="insurance" element={<Navigate to="/clinic-admin/insurance-claims" replace />} />
      <Route path="settings/sms" element={<Navigate to="/clinic-admin/settings" replace />} />
      <Route path="settings/branches" element={<Navigate to="/clinic-admin/settings" replace />} />
      <Route path="settings/kiosks" element={<Navigate to="/clinic-admin/settings" replace />} />
      <Route path="marketing" element={<Navigate to="/clinic-admin/marketing" replace />} />
      <Route path="marketing/*" element={<Navigate to="/clinic-admin/marketing" replace />} />
      <Route path="patient/:patientId/invoices" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Invoice History">
            <InvoiceHistoryPage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="settings" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Settings">
            <DoctorSettings />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      {/* Retired: clinic management now lives in the Clinic Admin portal */}
      <Route path="clinic" element={<Navigate to="/clinic-admin" replace />} />

      {/* Kiosk embedded in doctor interface */}
      <Route path="kiosk" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:kiosk"><BranchProvider>
            <KioskDashboard />
          </BranchProvider></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="session-report" element={
        <DoctorProtectedRoute>
          <DoctorLayout>
            <DoctorSessionReport />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      <Route path="session/:id" element={<SessionAliasRedirect />} />
      <Route path="workflow" element={<Navigate to="/doctor" replace />} />
      <Route path="workflow/patients" element={<Navigate to="/doctor/patients" replace />} />
      <Route path="workflow/completed" element={<Navigate to="/doctor/sessions" replace />} />
      <Route path="workflow/sessions/active" element={<Navigate to="/doctor/workflow/sessions" replace />} />
      <Route path="workflow/session/new" element={<QueryRedirect to="/doctor/new-session" />} />
      <Route path="prescriptions/new" element={<QueryRedirect to="/doctor/prescriptions" />} />
      <Route path="workflow/follow-ups/:id" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      <Route path="analyses/:id" element={
        <DoctorProtectedRoute>
          <Navigate to="/doctor/sessions" replace />
        </DoctorProtectedRoute>
      } />
      
      {/* Digital Twin */}
      <Route path="digital-twin" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:digital-twin"><DoctorLayout title="Digital Twin">
            <DigitalTwinLanding />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="patient/:patientId/digital-twin" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Digital Twin" defaultCollapsed={true}>
            <DigitalTwinPage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      {/* Treatment History */}
      <Route path="treatment-history/:patientId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Treatment History">
            <TreatmentHistory />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      
      {/* Progress Photos */}
      <Route path="progress-photos/:patientId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Progress Photos">
            <ProgressPhotos />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      
      {/* Quick Notes */}
      <Route path="quick-notes/:patientId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Quick Notes">
            <QuickNotes />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />
      
      {/* User Guide */}
      <Route path="user-guide" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:user-guide"><DoctorLayout title="User Guide">
            <UserGuide />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      {/* Enquiries */}
      <Route path="enquiries" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:enquiries"><DoctorLayout title="Enquiries">
            <DoctorEnquiries />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />

      {/* Tele-Consultations */}
      <Route path="tele-consultations" element={
        <DoctorProtectedRoute>
          <RouteAccessGuard routeKey="doctor:tele-consultations"><DoctorLayout title="Tele-Consultations">
            <TeleConsultations />
          </DoctorLayout></RouteAccessGuard>
        </DoctorProtectedRoute>
      } />
      <Route path="tele-consultations/:roomId" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Video Consultation" defaultCollapsed={true}>
            <VideoConsultationRoom />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      {/* Patient Billing Sheet */}
      <Route path="patient/:patientId/billing" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Patient Billing" defaultCollapsed={true}>
            <PatientBillingPage />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

      {/* Legacy redirect: /doctor/patient-profile/:id → /doctor/patient/:id */}
      <Route path="patient-profile/:id" element={<LegacyPatientProfileRedirect />} />

      {/* Real 404 so mistyped/removed doctor paths are visible instead of silently redirected */}
      <Route path="*" element={
        <DoctorProtectedRoute>
          <DoctorLayout title="Page not found">
            <PortalNotFound portal="Doctor" homeHref="/doctor" homeLabel="Back to appointments" />
          </DoctorLayout>
        </DoctorProtectedRoute>
      } />

    </Routes>
  );
};
