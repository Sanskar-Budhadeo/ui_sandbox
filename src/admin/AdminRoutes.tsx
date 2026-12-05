import { Routes, Route, Navigate } from "react-router-dom";
import { AdminProtectedRoute } from "@/components/admin/AdminProtectedRoute";
import { AdminLayout } from "@/components/admin/AdminLayout";

// Core pages
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdvancedDashboard from "./pages/AdvancedDashboard";

// Management pages
import UserManagement from "./pages/UserManagement";
import { AdminUserManagement } from "./pages/AdminUserManagement";
import { StaffManagement } from "./pages/StaffManagement";
import DoctorManagement from "./pages/DoctorManagement";
import PromptManagement from "./pages/PromptManagement";
import EnhancedPromptManagement from "./pages/EnhancedPromptManagement";
import LayeredPromptManager from "./pages/LayeredPromptManager";
import ReportStudio from "./pages/ReportStudio";
import EmbeddingsCoverage from "./pages/EmbeddingsCoverage";
import VoiceApiConsole from "./pages/VoiceApiConsole";
import AdminPlatformHealth from "./pages/AdminPlatformHealth";
import AIModelAudit from "./pages/AIModelAudit";
import ApiKeyHealth from "./pages/ApiKeyHealth";
import AnythingLLMHub from "./pages/AnythingLLMHub";
import AdminSubscriptions from "./pages/AdminSubscriptions";
import AdminWhatsAppPartner from "./pages/AdminWhatsAppPartner";
import ClinicWhatsAppManager from "./pages/ClinicWhatsAppManager";
import AdminCompliance from "./pages/AdminCompliance";
import AdminTenantOps from "./pages/AdminTenantOps";


import ReportTemplateManagement from "./pages/ReportTemplateManagement";
import EnhancedTemplateManagement from "./pages/EnhancedTemplateManagement";
import ReportTemplateBuilder from "./pages/ReportTemplateBuilder";
import DoctorTemplateAssignments from "./pages/DoctorTemplateAssignments";
import AnalyticsDashboard from "./pages/AnalyticsDashboard";
import EnhancedAnalyticsDashboard from "./pages/EnhancedAnalyticsDashboard";
import SystemSettings from "./pages/SystemSettings";
import ProcedureTypeManagement from "./pages/ProcedureTypeManagement";
import StandardClinicMasters from "./pages/StandardClinicMasters";
import ProcedureCategoryManagement from "./pages/ProcedureCategoryManagement";
import AdminClinicManagement from "./pages/AdminClinicManagement";
import AdminKiosks from "./pages/AdminKiosks";
import AdminClinicOnboardingChecklist from "./pages/AdminClinicOnboardingChecklist";
import HistoricalImportJobs from "./pages/HistoricalImportJobs";
import AdminClinicDocuments from "./pages/AdminClinicDocuments";
import AdminDataExplorer from "./pages/AdminDataExplorer";
import BulkImportManagement from "./pages/BulkImportManagement";
import GPManagement from "./pages/GPManagement";
import AdminDeploymentDashboard from "./pages/AdminDeploymentDashboard";
import AdminPerformance from "./pages/AdminPerformance";
import AdminEnvironment from "./pages/AdminEnvironment";
import AdminReleaseConsole from "./pages/AdminReleaseConsole";
import { supabaseEnvName } from "@/lib/env/supabaseEnvironment";

const isDevEnvironment = supabaseEnvName === 'dev';

// Master Data pages
import LabCategoryManagement from "./pages/LabCategoryManagement";
import AppointmentStatusManagement from "./pages/AppointmentStatusManagement";
import HSNCodeManagement from "./pages/HSNCodeManagement";
import GSTRateManagement from "./pages/GSTRateManagement";
import DrugMasterManagement from "./pages/DrugMasterManagement";
import ICDCodeManagement from "./pages/ICDCodeManagement";
import UnitOfMeasureManagement from "./pages/UnitOfMeasureManagement";
import PrescriptionLanguageManagement from "./pages/PrescriptionLanguageManagement";
import ResourceTypeManagement from "./pages/ResourceTypeManagement";
import ServiceCategoryManagement from "./pages/ServiceCategoryManagement";
import PredictionProceduresMaster from "./pages/PredictionProceduresMaster";

// New management pages
import TreatmentProtocolManagement from "./pages/TreatmentProtocolManagement";
import AuditLogViewer from "./pages/AuditLogViewer";
import PlatformPushNotifications from "./pages/PlatformPushNotifications";
import MessageTemplateManagement from "./pages/MessageTemplateManagement";
import HROverview from "./pages/HROverview";
import AdminRoleAccessGuide from "./pages/RoleAccessGuide";
import PlatformRoleAccess from "./pages/PlatformRoleAccess";
import UserGuide from "./pages/UserGuide";
import ClinicalTrialsDocs from "./pages/ClinicalTrialsDocs";
import TrialSubjects from "./pages/clinical-trials/TrialSubjects";
import TrialECRF from "./pages/clinical-trials/TrialECRF";
import TrialAdverseEvents from "./pages/clinical-trials/TrialAdverseEvents";
import ConcordanceDashboard from "./pages/clinical-trials/ConcordanceDashboard";
import TrialDashboard from "./pages/clinical-trials/TrialDashboard";
import TrialApplications from "./pages/clinical-trials/TrialApplications";

// Detail pages
import UserDetail from "./pages/UserDetail";
import DoctorDetail from "./pages/DoctorDetail";
import SupportTickets from "./pages/SupportTickets";
import SupportTicketDetail from "./pages/SupportTicketDetail";

import MarketingAssets from "./pages/MarketingAssets";
import AdminPortalLauncher from "./pages/AdminPortalLauncher";

export const AdminRoutes = () => {
  return (
    <Routes>
      {/* Admin Authentication - no protection */}
      <Route path="login" element={<AdminLogin />} />

      <Route path="marketing-assets" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <MarketingAssets />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      
      
      {/* Protected Admin Routes */}
      <Route path="" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdvancedDashboard />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      
      <Route path="dashboard" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdvancedDashboard />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="portals" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminPortalLauncher />
          </AdminLayout>
        </AdminProtectedRoute>
      } />


      {/* Deployment Officer KPIs */}
      <Route path="deployment" element={
        <AdminProtectedRoute capability="deployment">
          <AdminLayout>
            <AdminDeploymentDashboard />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Support tickets & crash logs */}
      <Route path="support-tickets" element={
        <AdminProtectedRoute capability="support">
          <AdminLayout>
            <SupportTickets />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      <Route path="support-tickets/:ticketId" element={
        <AdminProtectedRoute capability="support">
          <AdminLayout>
            <SupportTicketDetail />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* User Management */}
      <Route path="users" element={
        <AdminProtectedRoute capability="users">
          <AdminLayout>
            <UserManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      
      <Route path="users/:userId" element={
        <AdminProtectedRoute capability="users">
          <AdminLayout>
            <UserDetail />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Admin User Management */}
      <Route path="admins" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminUserManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Staff Management */}
      <Route path="staff" element={
        <AdminProtectedRoute capability="staff">
          <AdminLayout>
            <StaffManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Doctor Management */}
      <Route path="doctors" element={
        <AdminProtectedRoute capability="doctors">
          <AdminLayout>
            <DoctorManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      
      <Route path="doctors/:doctorId" element={
        <AdminProtectedRoute capability="doctors">
          <AdminLayout>
            <DoctorDetail />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* AI & Content Management */}
      <Route path="anythingllm" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout><AnythingLLMHub /></AdminLayout>
        </AdminProtectedRoute>
      } />
      <Route path="prompts" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <EnhancedPromptManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="report-studio" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <ReportStudio />
          </AdminLayout>
        </AdminProtectedRoute>
      } />



      <Route path="embeddings" element={
        <AdminProtectedRoute requiredRole="admin">
          <AdminLayout>
            <EmbeddingsCoverage />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="voice-api" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <VoiceApiConsole />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="platform-health" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminPlatformHealth />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="environment" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminEnvironment />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Release Console — development environment only, developer account only */}
      {isDevEnvironment && (
        <Route path="release-console" element={
          <AdminProtectedRoute requiredRole="super_admin">
            <AdminLayout>
              <AdminReleaseConsole />
            </AdminLayout>
          </AdminProtectedRoute>
        } />
      )}



      <Route path="performance" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminPerformance />
          </AdminLayout>
        </AdminProtectedRoute>
      } />



      <Route path="api-key-health" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <ApiKeyHealth />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      <Route path="ai-model-audit" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AIModelAudit />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="subscriptions" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminSubscriptions />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="whatsapp-partner" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminWhatsAppPartner />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      <Route path="whatsapp-clinics" element={<AdminProtectedRoute requiredRole="super_admin"><AdminLayout><ClinicWhatsAppManager /></AdminLayout></AdminProtectedRoute>} />

      <Route path="compliance" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminCompliance />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="tenant-ops" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <AdminTenantOps />
          </AdminLayout>
        </AdminProtectedRoute>
      } />



      <Route path="layered-prompts" element={

        <AdminProtectedRoute>
          <AdminLayout>
            <LayeredPromptManager />
          </AdminLayout>
        </AdminProtectedRoute>
      } />
      
      <Route path="templates" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <EnhancedTemplateManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="template-builder" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <ReportTemplateBuilder />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="doctor-templates" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <DoctorTemplateAssignments />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Analytics */}
      <Route path="analytics" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <EnhancedAnalyticsDashboard />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* System Settings */}
      <Route path="settings" element={
        <AdminProtectedRoute>
          <AdminLayout>
            <SystemSettings />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Procedure Management */}
      <Route path="standard-masters" element={<AdminProtectedRoute requiredRole="super_admin"><AdminLayout><StandardClinicMasters /></AdminLayout></AdminProtectedRoute>} />
      <Route path="procedure-categories" element={
        <AdminProtectedRoute capability="clinical_config" requiredRole="super_admin">
          <AdminLayout>
            <ProcedureCategoryManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="procedure-types" element={
        <AdminProtectedRoute capability="clinical_config" requiredRole="super_admin">
          <AdminLayout>
            <ProcedureTypeManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="prediction-procedures" element={
        <AdminProtectedRoute requiredRole="super_admin">
          <AdminLayout>
            <PredictionProceduresMaster />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Clinic Management */}
      <Route path="clinics" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <AdminClinicManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="kiosks" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <AdminKiosks />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="clinic-onboarding-checklist" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <AdminClinicOnboardingChecklist />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="clinic-documents" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <AdminClinicDocuments />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="data-explorer" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <AdminDataExplorer />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="historical-imports" element={
        <AdminProtectedRoute capability="clinics">
          <AdminLayout>
            <HistoricalImportJobs />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      <Route path="bulk-imports" element={
        <AdminProtectedRoute capability="clinics" requiredRole="super_admin">
          <AdminLayout>
            <BulkImportManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* GP Management */}
      <Route path="gp-management" element={
        <AdminProtectedRoute capability="gps" requiredRole="super_admin">
          <AdminLayout>
            <GPManagement />
          </AdminLayout>
        </AdminProtectedRoute>
      } />

      {/* Master Data - Clinical Configuration */}
      <Route path="lab-categories" element={<AdminProtectedRoute capability="clinical_config"><AdminLayout><LabCategoryManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="appointment-statuses" element={<AdminProtectedRoute capability="clinical_config"><AdminLayout><AppointmentStatusManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="service-categories" element={<AdminProtectedRoute capability="clinical_config"><AdminLayout><ServiceCategoryManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="resource-types" element={<AdminProtectedRoute capability="clinical_config"><AdminLayout><ResourceTypeManagement /></AdminLayout></AdminProtectedRoute>} />

      {/* Master Data - Pharmacy & Inventory */}
      <Route path="drug-master" element={<AdminProtectedRoute capability="pharmacy"><AdminLayout><DrugMasterManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="hsn-codes" element={<AdminProtectedRoute capability="pharmacy"><AdminLayout><HSNCodeManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="gst-rates" element={<AdminProtectedRoute capability="pharmacy"><AdminLayout><GSTRateManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="prescription-languages" element={<AdminProtectedRoute capability="pharmacy"><AdminLayout><PrescriptionLanguageManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="units" element={<AdminProtectedRoute capability="pharmacy"><AdminLayout><UnitOfMeasureManagement /></AdminLayout></AdminProtectedRoute>} />

      {/* Master Data - Coding & Compliance */}
      <Route path="icd-codes" element={<AdminProtectedRoute><AdminLayout><ICDCodeManagement /></AdminLayout></AdminProtectedRoute>} />

      {/* New Management Pages */}
      <Route path="treatment-protocols" element={<AdminProtectedRoute capability="clinical_config"><AdminLayout><TreatmentProtocolManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="app-notifications" element={<AdminProtectedRoute><AdminLayout><PlatformPushNotifications /></AdminLayout></AdminProtectedRoute>} />
      <Route path="audit-logs" element={<AdminProtectedRoute capability="audit"><AdminLayout><AuditLogViewer /></AdminLayout></AdminProtectedRoute>} />
      <Route path="message-templates" element={<AdminProtectedRoute capability="templates"><AdminLayout><MessageTemplateManagement /></AdminLayout></AdminProtectedRoute>} />
      <Route path="hr-overview" element={<AdminProtectedRoute capability="staff"><AdminLayout><HROverview /></AdminLayout></AdminProtectedRoute>} />
      <Route path="role-access" element={<AdminProtectedRoute capability="docs"><AdminLayout><PlatformRoleAccess /></AdminLayout></AdminProtectedRoute>} />
      <Route path="user-guide" element={<AdminProtectedRoute capability="docs"><AdminLayout><UserGuide /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials-docs" element={<AdminProtectedRoute><AdminLayout><ClinicalTrialsDocs /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/subjects" element={<AdminProtectedRoute><AdminLayout><TrialSubjects /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/ecrf/:subjectId" element={<AdminProtectedRoute><AdminLayout><TrialECRF /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/adverse-events" element={<AdminProtectedRoute><AdminLayout><TrialAdverseEvents /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/concordance" element={<AdminProtectedRoute><AdminLayout><ConcordanceDashboard /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/dashboard" element={<AdminProtectedRoute><AdminLayout><TrialDashboard /></AdminLayout></AdminProtectedRoute>} />
      <Route path="clinical-trials/applications" element={<AdminProtectedRoute requiredRole="super_admin"><AdminLayout><TrialApplications /></AdminLayout></AdminProtectedRoute>} />

      {/* Redirect root to dashboard */}
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
};