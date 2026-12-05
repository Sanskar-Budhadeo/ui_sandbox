import { Routes, Route, Navigate } from 'react-router-dom';
import { PortalNotFound } from '@/components/routing/PortalNotFound';
import DermaSheetView from '@/doctor/pages/DermaSheetView';

import { ClinicAdminProtectedRoute } from './components/ClinicAdminProtectedRoute';
import { ClinicAdminLayout } from './components/ClinicAdminLayout';
import { LabOrderDetailScreen } from '@/shared/lab/LabOrderDetailScreen';
import { DrillDownProvider } from './components/reports/DrillDownProvider';
import { lazy, Suspense } from 'react';
const CEODashboard = lazy(() => import('./pages/CEODashboard'));
const CFODashboard = lazy(() => import('./pages/CFODashboard'));
const ClinicalQualityDashboard = lazy(() => import('./pages/ClinicalQualityDashboard'));
const PatientEconomicsDashboard = lazy(() => import('./pages/PatientEconomicsDashboard'));
const PackageLiabilityDashboard = lazy(() => import('./pages/PackageLiabilityDashboard'));

// Pages
import ClinicAdminDashboard from './pages/ClinicAdminDashboard';
import QueueManagement from './pages/QueueManagement';
import BillingPage from './pages/BillingPage';
import AdminBillingDashboard from './pages/AdminBillingDashboard';
import InventoryManagement from './pages/InventoryManagement';
import InventoryDuplicateMerger from './pages/InventoryDuplicateMerger';
import InventoryTransfers from './pages/InventoryTransfers';
import ToxinReconstitutionPage from './pages/ToxinReconstitutionPage';
import MultiBranchDashboard from './pages/MultiBranchDashboard';
import Clinic360Overview from './pages/Clinic360Overview';
import Procedure360View from './pages/Procedure360View';
import MISReports from './pages/MISReports';
import StaffManagement from './pages/StaffManagement';
import ExpenseManagement from './pages/ExpenseManagement';
import NotificationsPage from '@/shared/components/notifications/NotificationsPage';
import ExpenseCategoriesPage from './pages/ExpenseCategoriesPage';
import SubscriptionPage from './pages/SubscriptionPage';
import InvoiceSettingsPage from './pages/InvoiceSettingsPage';
import PharmacyHub from './pages/PharmacyHub';
import DispensingPage from './pages/DispensingPage';
import ConsentTemplateLibrary from './pages/ConsentTemplateLibrary';
import WaitingRoomDisplay from './pages/WaitingRoomDisplay';
import AuditLogs from './pages/AuditLogs';
import { MembershipPrograms } from './pages/MembershipPrograms';
import PromoCodesManagement from './pages/PromoCodesManagement';
import { ResourceSetup } from './pages/ResourceSetup';
import { ResourceCalendar } from './pages/ResourceCalendar';
import { MaintenanceManagement } from './pages/MaintenanceManagement';
import EquipmentManagement from './pages/EquipmentManagement';
import InventoryDashboard from './pages/InventoryDashboard';
// Procurement pages
import VendorManagement from './pages/VendorManagement';
import PurchaseOrders from './pages/PurchaseOrders';
import GoodsReceivedNotes from './pages/GoodsReceivedNotes';
import VarianceReport from './pages/VarianceReport';
import StockAudits from './pages/StockAudits';
import StockLedger from './pages/StockLedger';
import StaffProductIssuance from './pages/StaffProductIssuance';
import InventorySettings from './pages/InventorySettings';
import COGSReport from './pages/COGSReport';
// Analytics pages
import { AppointmentReports } from './pages/AppointmentReports';
import { PatientDemographics } from './pages/PatientDemographics';
// Alert & GST pages
import AlertSettings from './pages/AlertSettings';
import GSTReports from './pages/GSTReports';
// Operational & Clinical Reports
import StaffProductivityReport from './pages/StaffProductivityReport';
import ResourceUtilization from './pages/ResourceUtilization';
import PeakHoursHeatmap from './pages/PeakHoursHeatmap';
import TreatmentSuccessReport from './pages/TreatmentSuccessReport';
import ProcedureDurationReport from './pages/ProcedureDurationReport';
import ClinicalOutcomesDashboard from './pages/ClinicalOutcomesDashboard';
import ProcedureConsumablesMapping from './pages/ProcedureConsumablesMapping';
import AppointmentTemplatesManager from './pages/AppointmentTemplatesManager';
import ResourceRequirementsMapping from './pages/ResourceRequirementsMapping';
import MasterProcedureTypes from './pages/MasterProcedureTypes';
import MasterProcedureCatalog from './pages/MasterProcedureCatalog';
import MasterServices from './pages/MasterServices';
import MasterPricingCatalog from './pages/MasterPricingCatalog';
import MasterMedicines from './pages/MasterMedicines';
import MasterRxTemplates from './pages/MasterRxTemplates';
import MasterLabTests from './pages/MasterLabTests';
import MasterProductCategories from './pages/MasterProductCategories';
import MasterTreatmentCategories from './pages/MasterTreatmentCategories';
import MasterStorageLocations from './pages/MasterStorageLocations';
import MasterPricingTiers from './pages/MasterPricingTiers';
import MasterPractitionerProfiles from './pages/MasterPractitionerProfiles';
import MasterBrands from './pages/MasterBrands';
import MasterServiceAreas from './pages/MasterServiceAreas';
import MasterDevices from './pages/MasterDevices';
import MasterDepartments from './pages/MasterDepartments';
import MasterAssessmentTypes from './pages/MasterAssessmentTypes';
import PurchaseRequisitions from './pages/PurchaseRequisitions';
import PurchaseReturns from './pages/PurchaseReturns';
import QuotationComparison from './pages/QuotationComparison';
import RefundManagement from './pages/RefundManagement';
import PostCareHub from './pages/PostCareHub';
import FinancialForecast from './pages/FinancialForecast';
import IntakeFormTemplates from './pages/IntakeFormTemplates';
import StaffRosters from './pages/StaffRosters';
import ClinicSettings from './pages/ClinicSettings';
import ClinicSettingsHub from './pages/ClinicSettingsHub';
const ClinicBrandingPortal = lazy(() => import('./pages/ClinicBrandingPortal'));

import TeamOnboardingHub from './pages/TeamOnboardingHub';
import HRPayroll from './pages/HRPayroll';
import MarketingCampaigns from './pages/MarketingCampaigns';
import PatientSegments from './pages/PatientSegments';
import BusinessHoursSettings from './pages/BusinessHoursSettings';
import OnlineBookingSettings from './pages/OnlineBookingSettings';
import OtherSettings from './pages/OtherSettings';
import SmsSettings from './pages/SmsSettings';
import WorkflowDefaults from './pages/WorkflowDefaults';
import ClinicIntegrations from './pages/ClinicIntegrations';
import LeaveManagement from './pages/LeaveManagement';
import PerformanceDashboard from './pages/PerformanceDashboard';
import StaffAttendance from './pages/StaffAttendance';
import AttendanceSettings from './pages/AttendanceSettings';
import PromotionalHub from './pages/promotions/PromotionalHub';
import MyAttendance from '@/shared/components/attendance/MyAttendance';
import StaffTasks from './pages/StaffTasks';
import RoleAccessGuide from './pages/RoleAccessGuide';
import StaffOnboarding from './pages/StaffOnboarding';
import DoctorOnboarding from './pages/DoctorOnboarding';
import UnifiedUserManagement from './pages/UnifiedUserManagement';
import RoleResponsibilityMatrix from './pages/RoleResponsibilityMatrix';
// AI Insights pages
import AIInsights from './pages/AIInsights';
import NoShowPredictions from './pages/NoShowPredictions';
import InventoryForecasts from './pages/InventoryForecasts';
import BusinessQueryPage from './pages/BusinessQueryPage';
// Communications pages
import BroadcastMessages from './pages/BroadcastMessages';
import ClinicPushNotifications from './pages/ClinicPushNotifications';
import MessageTemplatesPage from './pages/MessageTemplatesPage';
import AutomatedReminderSettings from './pages/AutomatedReminderSettings';
import ProcedureReminders from './pages/ProcedureReminders';
const SettlementAuditLogs = lazy(() => import('./pages/SettlementAuditLogs'));
const FinancialAuditTrail = lazy(() => import('./pages/FinancialAuditTrail'));
import CashReconciliation from './pages/CashReconciliation';
import InsuranceProviders from './pages/InsuranceProviders';
import StockoutAlerts from './pages/StockoutAlerts';
// New Analytics Reports
import ARAgingReport from './pages/ARAgingReport';
import PatientRetentionReport from './pages/PatientRetentionReport';
import PaymentMethodReport from './pages/PaymentMethodReport';
import BranchComparisonReport from './pages/BranchComparisonReport';
import InventoryExpiryReport from './pages/InventoryExpiryReport';
// MIS Reports - Extended
import BranchPLReport from './pages/BranchPLReport';
import BranchCostingPage from './pages/BranchCostingPage';
import TaxSummaryReport from './pages/TaxSummaryReport';
import TreatmentCompletionReport from './pages/TreatmentCompletionReport';
import ComplicationRateReport from './pages/ComplicationRateReport';
import LeadConversionReport from './pages/LeadConversionReport';
import AverageTicketSizeReport from './pages/AverageTicketSizeReport';
import StockAgingReport from './pages/StockAgingReport';
// Inventory Reports - Extended
import StockSummaryReport from './pages/StockSummaryReport';
import ConsumptionReport from './pages/ConsumptionReport';
import PurchaseReport from './pages/PurchaseReport';
import InventoryValuationReport from './pages/InventoryValuationReport';
import VendorPerformanceReport from './pages/VendorPerformanceReport';
// Inventory Reports Session 2
import ProcedureCostingReport from './pages/ProcedureCostingReport';
import WastageReport from './pages/WastageReport';
import StockTransferReport from './pages/StockTransferReport';
import InventoryProfitabilityReport from './pages/InventoryProfitabilityReport';
import CategoryPerformanceReport from './pages/CategoryPerformanceReport';
import VendorProductMapping from './pages/VendorProductMapping';
import RetailPOS from './pages/RetailPOS';
// Setup Wizard
import { ClinicSetupWizard } from './components/setup-wizard/ClinicSetupWizard';
// Shared Marketing Module
import {
  MarketingDashboard,
  CreateMarketingPost,
  ManageConsents,
  MarketingHistory,
  MarketingAnalytics,
  BulkPostCreation,
  ReferralManagement,
  RecallCampaigns,
} from '@/shared/modules/marketing';
import ClinicAdminPackages from './pages/ClinicAdminPackages';
import ClinicAdminLoyalty from './pages/ClinicAdminLoyalty';
import PackagesLoyaltyHub from './pages/PackagesLoyaltyHub';
import ClinicAdminInsuranceClaims from './pages/ClinicAdminInsuranceClaims';
import ClinicAdminProcedures from './pages/ClinicAdminProcedures';
import UnifiedTreatmentHub from './pages/UnifiedTreatmentHub';
import ClinicAdminDocuments from './pages/ClinicAdminDocuments';
import CasesheetScanImport from './pages/CasesheetScanImport';
import UserGuide from '@/shared/components/help/UserGuide';
import WalkInEnquiryManagement from './pages/WalkInEnquiryManagement';
import LeadsManager from './pages/LeadsManager';
import WhatsAppAIChatbotHub from './pages/WhatsAppAIChatbotHub';
import UnifiedWhatsAppHub from './pages/UnifiedWhatsAppHub';
import FollowUpsManagement from './pages/FollowUpsManagement';
import VoucherAnalytics from './pages/VoucherAnalytics';
import ManageVouchers from './pages/ManageVouchers';
import CouponROIDashboard from './pages/CouponROIDashboard';
import CounsellingDashboard from './pages/CounsellingDashboard';
import CentralPricingEngine from './pages/CentralPricingEngine';
import DiscountApprovalWorkflow from './pages/DiscountApprovalWorkflow';
import BranchRankingDashboard from './pages/BranchRankingDashboard';
import RevenueSharingRoyalty from './pages/RevenueSharingRoyalty';
import LeadConversionFunnel from './pages/LeadConversionFunnel';
import MarketingROIDashboard from './pages/MarketingROIDashboard';
import RecallLookup from './pages/RecallLookup';
import UnifiedInventoryHub from './pages/UnifiedInventoryHub';
import UnifiedPatientsHub from './pages/UnifiedPatientsHub';
const PatientImportWizard = lazy(() => import('./pages/PatientImportWizard'));
const MasterOnboardingChecklist = lazy(() => import('./pages/MasterOnboardingChecklist'));
import UnifiedOperationsHub from './pages/UnifiedOperationsHub';
import UnifiedUsersHub from './pages/UnifiedUsersHub';
import UnifiedReportsHub from './pages/UnifiedReportsHub';
import UnifiedMastersHub from './pages/UnifiedMastersHub';
import UnifiedBillingHub from './pages/UnifiedBillingHub';
import CommissionRules from './pages/CommissionRules';
import CommissionPayouts from './pages/CommissionPayouts';
import AuditTrailViewer from './pages/AuditTrailViewer';
import DPDPAComplianceDashboard from './pages/DPDPAComplianceDashboard';
// Clinical Trials pages
import ClinicTrialApplication from './pages/clinical-trials/ClinicTrialApplication';
import ClinicTrialSubjects from './pages/clinical-trials/ClinicTrialSubjects';
import ClinicTrialECRF from './pages/clinical-trials/ClinicTrialECRF';
import ClinicTrialAdverseEvents from './pages/clinical-trials/ClinicTrialAdverseEvents';
import ClinicTrialConcordance from './pages/clinical-trials/ClinicTrialConcordance';
import ClinicTrialDashboard from './pages/clinical-trials/ClinicTrialDashboard';
import { ClinicTrialGuard } from './components/ClinicTrialGuard';
// Core CMS pages
import PatientRegistry from './pages/PatientRegistry';
import DoctorManagement from './pages/DoctorManagement';
import BranchManagement from './pages/BranchManagement';
import WorkforceHub from './pages/WorkforceHub';
import ClinicAppointments from './pages/ClinicAppointments';
import LabOrdersOverview from './pages/LabOrdersOverview';
import PatientProfilePage from '@/pages/PatientProfilePage';
import AccessManagement from './pages/AccessManagement';
// AI Marketing Studio
const MarketingStudioLayout = lazy(() => import('./pages/marketing-studio/MarketingStudioLayout'));
const MarketingStudioDashboard = lazy(() => import('./pages/marketing-studio/MarketingStudioDashboard'));
const ComposePost = lazy(() => import('./pages/marketing-studio/ComposePost'));
const AvatarStudio = lazy(() => import('./pages/marketing-studio/AvatarStudio'));
const ContentCalendar = lazy(() => import('./pages/marketing-studio/ContentCalendar'));
const MarketingApprovals = lazy(() => import('./pages/marketing-studio/MarketingApprovals'));
const ConnectedAccounts = lazy(() => import('./pages/marketing-studio/ConnectedAccounts'));
const MarketingAnalyticsHub = lazy(() => import('./pages/marketing-studio/MarketingAnalyticsHub'));
export const ClinicAdminRoutes = () => {
  return (
    <Routes>
      {/* Setup Wizard - No layout wrapper for full-screen experience */}
      <Route path="setup-wizard" element={
        <ClinicAdminProtectedRoute>
          <ClinicSetupWizard />
        </ClinicAdminProtectedRoute>
      } />

      {/* Default: Appointments Calendar */}
      <Route path="" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ClinicAppointments />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Dashboard */}
      <Route path="dashboard" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ClinicAdminDashboard />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Queue Management */}
      <Route path="queue" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <QueueManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Billing */}
      <Route path="billing" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <BillingPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Legacy alias → canonical billing */}
      <Route path="invoices" element={<Navigate to="/clinic-admin/billing" replace />} />


      <Route path="billing/invoice-settings" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InvoiceSettingsPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Billing Dashboard */}
      <Route path="billing-dashboard" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <AdminBillingDashboard />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Unified Inventory Hub */}
      <Route path="inventory-hub" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <UnifiedInventoryHub />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Unified Hubs */}
      <Route path="onboarding-checklist" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><MasterOnboardingChecklist /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="patient-import" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><PatientImportWizard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="patients-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedPatientsHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="operations-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedOperationsHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="users-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedUsersHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="reports-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedReportsHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="masters-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedMastersHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="billing-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedBillingHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Executive Dashboards */}
      <Route path="ceo-dashboard" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><CEODashboard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="cfo-dashboard" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><CFODashboard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-quality" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><ClinicalQualityDashboard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="patient-economics" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><PatientEconomicsDashboard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="package-liability" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><PackageLiabilityDashboard /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Inventory Dashboard */}
      <Route path="inventory-dashboard" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InventoryDashboard />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Inventory */}
      <Route path="inventory" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InventoryManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Toxin Reconstitution & Cold Chain Log */}
      <Route path="inventory/toxin-reconstitution" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ToxinReconstitutionPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* ===== MASTERS SECTION ===== */}
      <Route path="master/procedure-types" element={<Navigate to="/clinic-admin/master/treatment-categories" replace />} />
      <Route path="master/procedures" element={<Navigate to="/clinic-admin/treatments?tab=procedures" replace />} />

      <Route path="master/pricing-catalog" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterPricingCatalog /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      {/* Legacy redirects */}
      <Route path="master/procedure-catalog" element={<Navigate to="/clinic-admin/master/pricing-catalog" replace />} />
      <Route path="master/services" element={<Navigate to="/clinic-admin/master/pricing-catalog" replace />} />

      <Route path="master/booking-templates" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AppointmentTemplatesManager /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/medicines" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterMedicines /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/rx-templates" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterRxTemplates /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/consumables-map" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ProcedureConsumablesMapping /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/resource-requirements" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ResourceRequirementsMapping /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/lab-tests" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterLabTests /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/product-categories" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterProductCategories /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/treatment-categories" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterTreatmentCategories /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/storage-locations" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterStorageLocations /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/pricing-tiers" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterPricingTiers /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/practitioner-profiles" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterPractitionerProfiles /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/brands" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterBrands /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/service-areas" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterServiceAreas /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/devices" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterDevices /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/departments" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterDepartments /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/assessment-types" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MasterAssessmentTypes /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="purchase-requisitions" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PurchaseRequisitions /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="purchase-returns" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PurchaseReturns /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="quotation-comparison" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><QuotationComparison /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="refunds" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RefundManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="post-care" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PostCareHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="financial-forecast" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><FinancialForecast /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="master/intake-forms" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><IntakeFormTemplates /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Legacy aliases → canonical master routes */}
      <Route path="consumables-map" element={<Navigate to="/clinic-admin/master/consumables-map" replace />} />
      <Route path="appointment-templates" element={<Navigate to="/clinic-admin/master/booking-templates" replace />} />


      <Route path="consent-templates" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ConsentTemplateLibrary />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />
      <Route path="pharmacy" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PharmacyHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="dispensing" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <DispensingPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Inventory Transfers */}
      <Route path="inventory-transfers" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InventoryTransfers />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="clinic-360" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Clinic360Overview /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="treatments/:id/360" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Procedure360View /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Multi-Branch Dashboard */}
      <Route path="multi-branch" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <MultiBranchDashboard />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Enterprise Features */}
      <Route path="central-pricing" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CentralPricingEngine /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="discount-approvals" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><DiscountApprovalWorkflow /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="branch-ranking" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BranchRankingDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="revenue-sharing" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RevenueSharingRoyalty /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* MIS Reports */}
      <Route path="reports" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <DrillDownProvider>
              <MISReports />
            </DrillDownProvider>
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Unified Users & HR */}
      <Route path="users" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <UnifiedUserManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Role Responsibility Matrix */}
      <Route path="role-permissions" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <RoleResponsibilityMatrix />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Staff Management (legacy) */}
      <Route path="staff" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <StaffManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Staff Rosters */}
      <Route path="staff-rosters" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <StaffRosters />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Expenses */}
      <Route path="notifications" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <NotificationsPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="expenses" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ExpenseManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="expense-categories" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ExpenseCategoriesPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="subscription" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <SubscriptionPage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Audit Logs */}
      <Route path="audit-logs" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <AuditLogs />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Waiting Room TV Display - Public Route */}
      <Route path="waiting-room" element={<WaitingRoomDisplay />} />

      {/* Membership Programs */}
      <Route path="memberships" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <MembershipPrograms />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Promo Codes */}
      <Route path="promo-codes" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <PromoCodesManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Resource Setup */}
      <Route path="resources" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ResourceSetup />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Resource Calendar */}
      <Route path="resource-calendar" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ResourceCalendar />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Maintenance Management */}
      <Route path="maintenance" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <MaintenanceManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Equipment Management - Maintenance & Calibration */}
      <Route path="equipment" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <EquipmentManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Procurement Routes */}
      <Route path="vendors" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <VendorManagement />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="purchase-orders" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <PurchaseOrders />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="grn" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <GoodsReceivedNotes />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="variance" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <VarianceReport />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="stock-audits" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <StockAudits />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="stock-ledger" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <StockLedger />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="staff-product-issuance" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <StaffProductIssuance />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="inventory-settings" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InventorySettings />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="inventory-duplicates" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <InventoryDuplicateMerger />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="cogs-report" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <COGSReport />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Analytics Routes */}
      <Route path="appointment-reports" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <AppointmentReports />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      <Route path="patient-demographics" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <PatientDemographics />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Alert Settings */}
      <Route path="alert-settings" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <AlertSettings />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* GST Reports */}
      <Route path="gst-reports" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <GSTReports />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Clinic Settings - Unified Hub */}
      <Route path="settings" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ClinicSettingsHub />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />
      <Route path="settings/general" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <ClinicSettings />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />
      <Route path="settings/branding" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}>
              <ClinicBrandingPortal />
            </Suspense>
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />


      {/* HR & Payroll */}
      <Route path="hr-payroll" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <HRPayroll />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Operational Reports */}
      <Route path="staff-productivity" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StaffProductivityReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="resource-utilization" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ResourceUtilization /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="peak-hours" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PeakHoursHeatmap /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      
      {/* Clinical Reports */}
      <Route path="treatment-success" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><TreatmentSuccessReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="procedure-duration" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ProcedureDurationReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-outcomes" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicalOutcomesDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* AI Insights Routes */}
      <Route path="ai-insights" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AIInsights /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="ai-query" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BusinessQueryPage /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="no-show-risk" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><NoShowPredictions /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="inventory-forecast" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><InventoryForecasts /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Communications Routes */}
      <Route path="app-notifications" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicPushNotifications /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="broadcasts" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BroadcastMessages /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="templates" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MessageTemplatesPage /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="automated-reminders" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AutomatedReminderSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="procedure-reminders" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ProcedureReminders /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      
      {/* Cash Management & Financial Audit */}
      <Route path="settlement-audit" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><SettlementAuditLogs /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="financial-audit" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}><FinancialAuditTrail /></Suspense></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="cash-reconciliation" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CashReconciliation /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="insurance-providers" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><InsuranceProviders /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="stockout-alerts" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StockoutAlerts /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Enhanced Analytics Reports */}
      <Route path="ar-aging" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ARAgingReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="patient-retention" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PatientRetentionReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="payment-methods" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PaymentMethodReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="branch-comparison" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BranchComparisonReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="inventory-expiry" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><InventoryExpiryReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* MIS Reports - Extended */}
      <Route path="branch-pl" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BranchPLReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="branch-costing" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BranchCostingPage /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="tax-summary" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><TaxSummaryReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="treatment-completion" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><TreatmentCompletionReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="complication-rate" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ComplicationRateReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="lead-conversion" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LeadConversionReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="avg-ticket-size" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AverageTicketSizeReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="stock-aging" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StockAgingReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      {/* Inventory Reports - Extended */}
      <Route path="stock-summary" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StockSummaryReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="consumption-report" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ConsumptionReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="purchase-report" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PurchaseReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="inventory-valuation" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><InventoryValuationReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="vendor-performance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><VendorPerformanceReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      {/* Inventory Reports Session 2 */}
      <Route path="procedure-costing" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ProcedureCostingReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="wastage-report" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><WastageReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="stock-transfer-report" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StockTransferReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="inventory-profitability" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><InventoryProfitabilityReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="category-performance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CategoryPerformanceReport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="vendor-product-mapping" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><VendorProductMapping /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="retail-pos" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RetailPOS /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      {/* Marketing & Growth Routes */}
      <Route path="marketing" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MarketingDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/create" element={<ClinicAdminProtectedRoute><CreateMarketingPost /></ClinicAdminProtectedRoute>} />
      <Route path="marketing/consents" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ManageConsents /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/history" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MarketingHistory /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/analytics" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MarketingAnalytics /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/bulk" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BulkPostCreation /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="referrals" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ReferralManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="recall-campaigns" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RecallCampaigns /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* AI Marketing Studio */}
      <Route path="marketing-studio" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading Marketing Studio…</div>}>
              <MarketingStudioLayout />
            </Suspense>
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      }>
        <Route index element={<Suspense fallback={null}><MarketingStudioDashboard /></Suspense>} />
        <Route path="compose" element={<Suspense fallback={null}><ComposePost /></Suspense>} />
        <Route path="avatar-studio" element={<Suspense fallback={null}><AvatarStudio /></Suspense>} />
        <Route path="calendar" element={<Suspense fallback={null}><ContentCalendar /></Suspense>} />
        <Route path="approvals" element={<Suspense fallback={null}><MarketingApprovals /></Suspense>} />
        <Route path="accounts" element={<Suspense fallback={null}><ConnectedAccounts /></Suspense>} />
        <Route path="analytics" element={<Suspense fallback={null}><MarketingAnalyticsHub /></Suspense>} />
      </Route>


      {/* Programs Routes (expanded) */}
      <Route path="packages" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PackagesLoyaltyHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="loyalty" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicAdminLoyalty /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="vouchers" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><VoucherAnalytics /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="manage-vouchers" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ManageVouchers /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="coupon-roi" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CouponROIDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Billing (expanded) */}
      <Route path="insurance-claims" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicAdminInsuranceClaims /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Unified Treatment Hub */}
      <Route path="treatments" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedTreatmentHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      {/* Legacy alias → canonical treatments hub */}
      <Route path="procedures" element={<Navigate to="/clinic-admin/treatments" replace />} />


      {/* Documents */}
      <Route path="documents" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicAdminDocuments /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="documents/casesheet-scan" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CasesheetScanImport /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* HR Module - Onboarding, Leave, Performance, Attendance, Tasks, Role Access */}
      <Route path="team-onboarding" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><TeamOnboardingHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="staff-onboarding" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StaffOnboarding /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="doctor-onboarding" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><DoctorOnboarding /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="leave-management" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LeaveManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="performance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PerformanceDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="attendance-settings" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AttendanceSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="my-attendance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MyAttendance /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/promotions" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PromotionalHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="staff-attendance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StaffAttendance /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="staff-tasks" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><StaffTasks /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="role-access" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RoleAccessGuide /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* User Guide */}
      <Route path="user-guide" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UserGuide /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Walk-In Enquiries */}
      <Route path="whatsapp-ai-chatbot" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><WhatsAppAIChatbotHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="whatsapp-hub" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><UnifiedWhatsAppHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="leads-manager" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LeadsManager /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="walk-in-enquiries" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><WalkInEnquiryManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="follow-ups" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><FollowUpsManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="counselling" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CounsellingDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="lead-funnel" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LeadConversionFunnel /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing-roi" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MarketingROIDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Recall & Batch Tracking */}
      <Route path="recall-lookup" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><RecallLookup /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Commission Engine */}
      <Route path="commission-rules" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CommissionRules /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="commission-payouts" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><CommissionPayouts /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Enhanced Audit Trail */}
      <Route path="audit-trail" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AuditTrailViewer /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* DPDPA Compliance */}
      <Route path="dpdpa-compliance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><DPDPAComplianceDashboard /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Clinical Trials */}
      <Route path="clinical-trials" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialApplication /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-trials/subjects" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialGuard><ClinicTrialSubjects /></ClinicTrialGuard></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-trials/ecrf/:subjectId" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialGuard><ClinicTrialECRF /></ClinicTrialGuard></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-trials/adverse-events" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialGuard><ClinicTrialAdverseEvents /></ClinicTrialGuard></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-trials/concordance" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialGuard><ClinicTrialConcordance /></ClinicTrialGuard></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="clinical-trials/dashboard" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicTrialGuard><ClinicTrialDashboard /></ClinicTrialGuard></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Core CMS Pages */}
      <Route path="patients" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PatientRegistry /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="doctors" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><DoctorManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="branches" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BranchManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="workforce" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><WorkforceHub /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="appointments" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicAppointments /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="lab-orders" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LabOrdersOverview /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="lab-orders/:orderId" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><LabOrderDetailScreen mode="clinic-admin" backHref="/clinic-admin/lab-orders" /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Phase E — Marketing & Settings */}
      <Route path="marketing/campaigns" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><MarketingCampaigns /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="marketing/segments" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><PatientSegments /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/business-hours" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><BusinessHoursSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/online-booking" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><OnlineBookingSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/other" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><OtherSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/sms" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><SmsSettings /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/integrations" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><ClinicIntegrations /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />
      <Route path="settings/workflow-defaults" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><WorkflowDefaults /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      <Route path="access-management" element={<ClinicAdminProtectedRoute><ClinicAdminLayout><AccessManagement /></ClinicAdminLayout></ClinicAdminProtectedRoute>} />

      {/* Real 404 — logs the attempted path so broken nav links surface */}
      <Route path="*" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <PortalNotFound portal="Clinic Admin" homeHref="/clinic-admin/dashboard" homeLabel="Back to dashboard" />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />

      {/* Patient Profile Hub - 360 View */}
      <Route path="case-sheet/:patientId" element={
        <ClinicAdminProtectedRoute>
          <DermaSheetView />
        </ClinicAdminProtectedRoute>
      } />
      <Route path="patient-profile/:id" element={
        <ClinicAdminProtectedRoute>
          <ClinicAdminLayout>
            <PatientProfilePage />
          </ClinicAdminLayout>
        </ClinicAdminProtectedRoute>
      } />
    </Routes>
  );
};