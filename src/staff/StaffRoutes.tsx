import { Routes, Route, Navigate } from 'react-router-dom';
import { StaffProtectedRoute } from './components/StaffProtectedRoute';
import { StaffRoleRouter } from './components/StaffRoleRouter';
import { STAFF_LANDING_ROUTE } from './lib/staffLanding';
import { rolesForStaffRouteKey } from './lib/staffRoleScreens';
import { PortalNotFound } from '@/components/routing/PortalNotFound';

import { StaffLayout } from './components/StaffLayout';
import { StaffLogin } from './pages/StaffLogin';
import { LabTechnicianPortal } from './pages/LabTechnicianPortal';
import { PharmacyPortal } from './pages/PharmacyPortal';
import { FrontDeskDashboard } from './pages/FrontDeskDashboard';
import NotificationsPage from '@/shared/components/notifications/NotificationsPage';
import { VitalsStation } from './pages/VitalsStation';
import { BillingStation } from './pages/BillingStation';
import { BranchAdminConsole } from './pages/BranchAdminConsole';
import { WalletTopup } from './pages/WalletTopup';
import { RedemptionCenter } from './pages/RedemptionCenter';
import { QuickPatientRegistration } from './pages/QuickPatientRegistration';
import MyAttendance from '@/shared/components/attendance/MyAttendance';

import { DailyTasklist } from './pages/DailyTasklist';
import MarketingStaffDashboard from './pages/MarketingStaffDashboard';
import CustomerSupportDashboard from './pages/CustomerSupportDashboard';
import UserGuide from '@/shared/components/help/UserGuide';
import { FrontDeskCalendar } from './pages/FrontDeskCalendar';
import StaffSettings from './pages/StaffSettings';
import StaffCasesheetScan from './pages/StaffCasesheetScan';
import CashRegisterOpen from './pages/CashRegisterOpen';
import CashRegisterClose from './pages/CashRegisterClose';
import PettyCash from './pages/PettyCash';
import CashRegisterAudit from './pages/CashRegisterAudit';
import CounsellorStation from './pages/CounsellorStation';
import CaseSheetViewer from './pages/CaseSheetViewer';
import ShiftHandover from './pages/ShiftHandover';
import StaffTaskBoardPage from './pages/StaffTaskBoardPage';
import StaffTeamChatPage from './pages/StaffTeamChatPage';
import WalkIns from './pages/WalkIns';
import { LabOrderDetailScreen } from '@/shared/lab/LabOrderDetailScreen';
import { WaitingRoomQueueDisplay } from './pages/WaitingRoomQueueDisplay';
import { WhatsAppInbox } from './pages/WhatsAppInbox';
import PatientProfilePage from '@/pages/PatientProfilePage';
import DermaSheetView from '@/doctor/pages/DermaSheetView';
import DoctorSessionScan from '@/pages/DoctorSessionScan';
import StaffDermaSheetLauncher from './pages/StaffDermaSheetLauncher';
import PatientRegistry from '@/clinic-admin/pages/PatientRegistry';
import CareFollowUpPage from '@/components/clinical/FollowUpCalendar';

/** Roles allowed on a screen come from the single role→screens map. */
const roles = (routeKey: string) => rolesForStaffRouteKey(routeKey);


export const StaffRoutes = () => {
  return (
    <Routes>
      <Route path="login" element={<StaffLogin />} />
      {/* Portal switchers land on /staff; send that valid root to the shared calendar. */}
      <Route path="" element={<Navigate to={STAFF_LANDING_ROUTE} replace />} />
      {/* One dashboard route; /dashboard is a legacy alias. */}
      <Route path="dashboard" element={<Navigate to="/staff/overview" replace />} />

      <Route
        path="overview"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <StaffRoleRouter target="station" />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route path="my-attendance" element={<StaffProtectedRoute><StaffLayout><MyAttendance /></StaffLayout></StaffProtectedRoute>} />
      <Route
        path="notifications"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <NotificationsPage />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="front-desk"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:front-desk')}>
            <StaffLayout>
              <FrontDeskDashboard />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="support"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:support')}>
            <StaffLayout>
              <CustomerSupportDashboard />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      {/* One Vitals Station for nurse / therapist / paramedic (role-driven fields) */}
      <Route
        path="nurse"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:nurse')}>
            <StaffLayout>
              <VitalsStation />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="paramedic"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:paramedic')}>
            <StaffLayout>
              <VitalsStation />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="lab"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:lab')}>
            <StaffLayout>
              <LabTechnicianPortal />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="lab/:orderId"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:lab')}>
            <StaffLayout>
              <LabOrderDetailScreen mode="clinic-admin" backHref="/staff/lab" />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      {/* Visit workflow: staff/therapists open the same case sheet and scan screens as doctors */}
      <Route path="case-sheet/:patientId" element={<StaffProtectedRoute><DermaSheetView /></StaffProtectedRoute>} />
      <Route
        path="dermasheet"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:dermasheet')}>
            <StaffLayout>
              <StaffDermaSheetLauncher />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="dermasheet/:patientId"
        element={<StaffProtectedRoute allowedRoles={roles('staff:dermasheet')}><DermaSheetView /></StaffProtectedRoute>}
      />
      <Route
        path="patients"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:patients')}>
            <StaffLayout>
              <PatientRegistry />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route path="scan" element={<StaffProtectedRoute><DoctorSessionScan /></StaffProtectedRoute>} />
      <Route
        path="case-sheets"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:case-sheets')}>
            <StaffLayout>
              <CaseSheetViewer />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="counsellor"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:counsellor')}>
            <StaffLayout>
              <CounsellorStation />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="pharmacy"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:pharmacy')}>
            <StaffLayout>
              <PharmacyPortal />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="billing"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:billing')}>
            <StaffLayout>
              <BillingStation />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="branch-admin"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:branch-admin')}>
            <StaffLayout>
              <BranchAdminConsole />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="marketing"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:marketing')}>
            <StaffLayout>
              <MarketingStaffDashboard />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="wallet-topup"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:wallet-topup')}>
            <StaffLayout>
              <WalletTopup />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="redeem"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:redeem')}>
            <StaffLayout>
              <RedemptionCenter />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="cash-register/open"
        element={
          <StaffProtectedRoute allowedRoles={['billing_staff','branch_admin']}>
            <StaffLayout>
              <CashRegisterOpen />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="cash-register/close"
        element={
          <StaffProtectedRoute allowedRoles={['billing_staff','branch_admin']}>
            <StaffLayout>
              <CashRegisterClose />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="petty-cash"
        element={
          <StaffProtectedRoute allowedRoles={['billing_staff','branch_admin']}>
            <StaffLayout>
              <PettyCash />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="cash-register/audit"
        element={
          <StaffProtectedRoute allowedRoles={['billing_staff','branch_admin']}>
            <StaffLayout>
              <CashRegisterAudit />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="quick-register"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:quick-register')}>
            <StaffLayout>
              <QuickPatientRegistration />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="casesheet-scan"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:casesheet-scan')}>
            <StaffLayout>
              <StaffCasesheetScan />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />

      <Route
        path="tasks"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <DailyTasklist />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="handover"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <ShiftHandover />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="team-chat"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <StaffTeamChatPage />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="task-board"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <StaffTaskBoardPage />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="user-guide"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <UserGuide />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="walk-ins"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:walk-ins')}>
            <StaffLayout>
              <WalkIns />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="calendar"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <FrontDeskCalendar />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="settings"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <StaffSettings />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="queue-display"
        element={
          <StaffProtectedRoute>
            <WaitingRoomQueueDisplay />
          </StaffProtectedRoute>
        }
      />
      <Route
        path="whatsapp-inbox"
        element={
          <StaffProtectedRoute allowedRoles={roles('staff:whatsapp-inbox')}>
            <StaffLayout>
              <WhatsAppInbox />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route path="communications" element={<Navigate to="/staff/whatsapp-inbox" replace />} />
      <Route path="follow-ups" element={<StaffProtectedRoute><StaffLayout><CareFollowUpPage /></StaffLayout></StaffProtectedRoute>} />
      <Route
        path="patient-profile/:id"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <PatientProfilePage />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />
      <Route
        path="*"
        element={
          <StaffProtectedRoute>
            <StaffLayout>
              <PortalNotFound portal="Staff" homeHref={STAFF_LANDING_ROUTE} homeLabel="Back to calendar" />
            </StaffLayout>
          </StaffProtectedRoute>
        }
      />

    </Routes>
  );
};