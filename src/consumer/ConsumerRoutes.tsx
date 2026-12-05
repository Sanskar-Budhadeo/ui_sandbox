import { Route, Routes, Navigate } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ConsumerAppLayout as AppLayout } from "./components/ConsumerAppLayout";
import { usePatientPortalBranding } from "@/hooks/usePatientPortalBranding";

import { CompleteProfilePhonePrompt } from "./components/CompleteProfilePhonePrompt";
import { useAuth } from "./hooks/useAuth";
import { useLocation } from "react-router-dom";

// Consumer pages
import Index from "./pages/Index";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Scan from "./pages/Scan";
import Reports from "./pages/Reports";
import ReportDetails from "./pages/ReportDetails";
import Profile from "./pages/Profile";
import ProfileSetup from "./pages/ProfileSetup";
import Subscription from "./pages/Subscription";
import SkinAnalysisReport from "./pages/SkinAnalysisReport";
import HairAnalysisReport from "./pages/HairAnalysisReport";
import HairProductAnalysisReport from "./pages/HairProductAnalysisReport";
import MedicineAnalysisReport from "./pages/MedicineAnalysisReport";
import CosmeticAnalysisReport from "./pages/CosmeticAnalysisReport";
import QuickScan from "./pages/QuickScan";
import Support from "./pages/Support";
import MyTickets from "./pages/MyTickets";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Refund from "./pages/Refund";
import Cancellation from "./pages/Cancellation";
import Compliance from "./pages/Compliance";
import { MyDoctorVisits } from "./pages/MyDoctorVisits";
import CheckInScreen from "./pages/CheckInScreen";
import PatientJourneyDashboard from "./pages/PatientJourneyDashboard";
import MyDocuments from "./pages/MyDocuments";
import Notifications from "./pages/Notifications";
import { MyWallet } from "./pages/MyWallet";
import { MyLoyaltyPoints } from "./pages/MyLoyaltyPoints";
import { BookAppointment } from "./pages/BookAppointment";
import { BookLabTest } from "./pages/BookLabTest";
import { MyPrescriptions } from "./pages/MyPrescriptions";
import { Messages } from "./pages/Messages";
import { VirtualConsultation } from "./pages/VirtualConsultation";
import ConsumerVideoRoom from "./components/tele/ConsumerVideoRoom";
import { LabOrderDetailScreen } from "@/shared/lab/LabOrderDetailScreen";
import { FamilyProvider } from "./context/FamilyContext";
import FamilyProfiles from "./pages/FamilyProfiles";
import MyTreatmentPlans from "./pages/MyTreatmentPlans";
import MyBills from "./pages/MyBills";

const ConsumerSideEffects = () => {
  // Always mount — components/hooks self-gate on auth/route internally.
  // Conditional mounting was causing HMR hook-order crashes.
  // AuthProvider already tracks every portal; do not create a second timer.
  // Wear the patient's clinic branding (tab title + favicon) across the portal.
  usePatientPortalBranding();
  return <CompleteProfilePhonePrompt />;
};


// Diet pages
import DietHome from "./pages/diet/DietHome";
import ScanDiet from "./pages/diet/ScanDiet";
import FamilyMeal from "./pages/diet/FamilyMeal";
import BloodTest from "./pages/diet/BloodTest";
import Insights from "./pages/diet/Insights";
import Coach from "./pages/diet/Coach";
import MealDetail from "./pages/diet/MealDetail";
import LabelHistory from "./pages/diet/LabelHistory";
import LabelDetail from "./pages/diet/LabelDetail";
import DietHistory from "./pages/diet/DietHistory";
import OptimizeDiet from "./pages/diet/OptimizeDiet";
import LifestyleTracker from "./pages/lifestyle/LifestyleTracker";

export const ConsumerRoutes = () => {
  return (
    <FamilyProvider>
      <ConsumerSideEffects />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="landing" element={<Index />} />

      <Route path="login" element={<Login />} />
      <Route path="subscription" element={
        <ProtectedRoute>
          <AppLayout>
            <Subscription />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      {/* Regular user routes - protected and wrapped in AppLayout */}
      <Route path="dashboard" element={
        <ProtectedRoute>
          <AppLayout>
            <Dashboard />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="scan" element={
        <ProtectedRoute>
          <AppLayout>
            <Scan />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="quick-scan" element={
        <ProtectedRoute>
          <QuickScan />
        </ProtectedRoute>
      } />
      <Route path="scan/:category" element={
        <ProtectedRoute>
          <AppLayout>
            <Scan />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="reports" element={
        <ProtectedRoute>
          <AppLayout>
            <Reports />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="report/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <ReportDetails />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="profile" element={
        <ProtectedRoute>
          <AppLayout>
            <Profile />
          </AppLayout>
        </ProtectedRoute>
      } />
      {/* Redirect /settings to /profile - settings merged into profile */}
      <Route path="settings" element={<Navigate to="/profile" replace />} />
      <Route path="skin-analysis/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <SkinAnalysisReport />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="hair-analysis/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <HairAnalysisReport />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="hair-product-analysis/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <HairProductAnalysisReport />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="medicine-analysis/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <MedicineAnalysisReport />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="cosmetic-analysis/:reportId" element={
        <ProtectedRoute>
          <AppLayout>
            <CosmeticAnalysisReport />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="doctor-visits" element={
        <ProtectedRoute>
          <AppLayout>
            <MyDoctorVisits />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="visits/:appointmentId/check-in" element={
        <ProtectedRoute>
          <AppLayout>
            <CheckInScreen />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="my-journey" element={
        <ProtectedRoute>
          <AppLayout>
            <PatientJourneyDashboard />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="my-documents" element={
        <ProtectedRoute>
          <AppLayout>
            <MyDocuments />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="notifications" element={
        <ProtectedRoute>
          <AppLayout>
            <Notifications />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      {/* Legal & Support Pages - wrapped in AppLayout for consistent header/nav */}
      <Route path="support" element={
        <ProtectedRoute>
          <AppLayout>
            <Support />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="support/my-tickets" element={
        <ProtectedRoute>
          <AppLayout>
            <MyTickets />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="privacy" element={<AppLayout><Privacy /></AppLayout>} />
      <Route path="terms" element={<AppLayout><Terms /></AppLayout>} />
      <Route path="refund" element={<AppLayout><Refund /></AppLayout>} />
      <Route path="cancellation" element={<AppLayout><Cancellation /></AppLayout>} />
      <Route path="compliance" element={<AppLayout><Compliance /></AppLayout>} />
      
      {/* Wallet & Loyalty */}
      <Route path="wallet" element={
        <ProtectedRoute>
          <AppLayout>
            <MyWallet />
          </AppLayout>
        </ProtectedRoute>
      } />
      {/* Bills & Payments */}
      <Route path="bills" element={
        <ProtectedRoute>
          <AppLayout>
            <MyBills />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="billing" element={<Navigate to="/bills" replace />} />
      <Route path="invoices" element={<Navigate to="/bills" replace />} />
      <Route path="loyalty" element={
        <ProtectedRoute>
          <AppLayout>
            <MyLoyaltyPoints />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      {/* Appointments & Prescriptions */}
      <Route path="book-appointment" element={
        <ProtectedRoute>
          <AppLayout>
            <BookAppointment />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="book-lab-test" element={
        <ProtectedRoute>
          <AppLayout>
            <BookLabTest />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="prescriptions" element={
        <ProtectedRoute>
          <AppLayout>
            <MyPrescriptions />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      {/* Messages */}
      <Route path="messages" element={
        <ProtectedRoute>
          <AppLayout>
            <Messages />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      {/* Virtual Consultation */}
      <Route path="virtual-consultation" element={
        <ProtectedRoute>
          <AppLayout>
            <VirtualConsultation />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="virtual-consultation/:roomId" element={
        <ProtectedRoute>
          <AppLayout>
            <ConsumerVideoRoom />
          </AppLayout>
        </ProtectedRoute>
      } />

      <Route path="lab-orders/:orderId" element={
        <ProtectedRoute>
          <AppLayout>
            <LabOrderDetailScreen mode="consumer" backHref="/doctor-visits" />
          </AppLayout>
        </ProtectedRoute>
      } />

      {/* Profile setup - no protection needed */}
      {/* Diet & Nutrition */}
      <Route path="diet" element={<ProtectedRoute><AppLayout><DietHome /></AppLayout></ProtectedRoute>} />
      <Route path="lifestyle" element={<ProtectedRoute><AppLayout><LifestyleTracker /></AppLayout></ProtectedRoute>} />
      <Route path="diet/scan" element={<ProtectedRoute><AppLayout><ScanDiet /></AppLayout></ProtectedRoute>} />
      <Route path="diet/scan-thali" element={<Navigate to="/diet/scan?mode=meal" replace />} />
      <Route path="diet/scan-label" element={<Navigate to="/diet/scan?mode=label" replace />} />
      <Route path="diet/family-meal" element={<ProtectedRoute><AppLayout><FamilyMeal /></AppLayout></ProtectedRoute>} />
      <Route path="diet/blood-test" element={<ProtectedRoute><AppLayout><BloodTest /></AppLayout></ProtectedRoute>} />
      <Route path="diet/insights" element={<ProtectedRoute><AppLayout><Insights /></AppLayout></ProtectedRoute>} />
      <Route path="diet/coach" element={<ProtectedRoute><AppLayout><Coach /></AppLayout></ProtectedRoute>} />
      <Route path="diet/meal/:id" element={<ProtectedRoute><AppLayout><MealDetail /></AppLayout></ProtectedRoute>} />
      <Route path="diet/labels" element={<ProtectedRoute><AppLayout><LabelHistory /></AppLayout></ProtectedRoute>} />
      <Route path="diet/label/:id" element={<ProtectedRoute><AppLayout><LabelDetail /></AppLayout></ProtectedRoute>} />
      <Route path="diet/history" element={<ProtectedRoute><AppLayout><DietHistory /></AppLayout></ProtectedRoute>} />
      <Route path="diet/optimize" element={<ProtectedRoute><AppLayout><OptimizeDiet /></AppLayout></ProtectedRoute>} />

      {/* Family profiles & treatment plans */}
      <Route path="family" element={
        <ProtectedRoute>
          <AppLayout>
            <FamilyProfiles />
          </AppLayout>
        </ProtectedRoute>
      } />
      <Route path="treatment-plans" element={
        <ProtectedRoute>
          <AppLayout>
            <MyTreatmentPlans />
          </AppLayout>
        </ProtectedRoute>
      } />

      <Route path="profile-setup" element={<ProfileSetup />} />
      </Routes>
    </FamilyProvider>
  );
};