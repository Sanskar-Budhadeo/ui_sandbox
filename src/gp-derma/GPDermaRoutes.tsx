import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { GPDermaProtectedRoute } from './components/GPDermaProtectedRoute';
import { GPDermaLogin } from './pages/GPDermaLogin';
import { GPDermaRegister } from './pages/GPDermaRegister';
import { GPDermaStatus } from './pages/GPDermaStatus';
import { GPDermaDashboard } from './pages/GPDermaDashboard';
import { GPDermaScanPage } from './pages/GPDermaScanPage';
import { GPDermaReportPage } from './pages/GPDermaReportPage';
import { GPDermaSettings } from './pages/GPDermaSettings';
import { GPDermaAccount } from './pages/GPDermaAccount';
import { GPDermaSubscription } from './pages/GPDermaSubscription';
import { GPDermaPatients } from './pages/GPDermaPatients';
import { GPDermaPatientDetail } from './pages/GPDermaPatientDetail';
import { GPDermaDayReports } from './pages/GPDermaDayReports';
import { GPDermaReferrals } from './pages/GPDermaReferrals';
import { GPDermaCompliance } from './pages/GPDermaCompliance';
import { GPDermaPrivacy } from './pages/GPDermaPrivacy';
import { GPDermaTerms } from './pages/GPDermaTerms';
import { GPDermaSupport } from './pages/GPDermaSupport';
import { GPDermaDeleteAccount } from './pages/GPDermaDeleteAccount';
import { GPDermaShell } from './components/GPDermaShell';

const P: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <GPDermaProtectedRoute>{children}</GPDermaProtectedRoute>
);

export const GPDermaRoutes: React.FC = () => (
  <GPDermaShell>
    <Routes>
      <Route path="login" element={<GPDermaLogin />} />
      <Route path="register" element={<GPDermaRegister />} />
      <Route path="status" element={<GPDermaStatus />} />
      <Route path="/" element={<P><GPDermaDashboard /></P>} />
      <Route path="scan/:patientId/:scanType" element={<P><GPDermaScanPage /></P>} />
      <Route path="report/:reportId" element={<P><GPDermaReportPage /></P>} />

      <Route path="settings" element={<P><GPDermaSettings /></P>} />
      <Route path="settings/account" element={<P><GPDermaAccount /></P>} />
      <Route path="settings/subscription" element={<P><GPDermaSubscription /></P>} />
      <Route path="settings/patients" element={<P><GPDermaPatients /></P>} />
      <Route path="settings/patients/:patientId" element={<P><GPDermaPatientDetail /></P>} />
      <Route path="settings/day-reports" element={<P><GPDermaDayReports /></P>} />
      <Route path="settings/referrals" element={<P><GPDermaReferrals /></P>} />
      <Route path="settings/compliance" element={<P><GPDermaCompliance /></P>} />
      <Route path="settings/privacy" element={<P><GPDermaPrivacy /></P>} />
      <Route path="settings/terms" element={<P><GPDermaTerms /></P>} />
      <Route path="settings/support" element={<P><GPDermaSupport /></P>} />
      <Route path="settings/delete-account" element={<P><GPDermaDeleteAccount /></P>} />

      <Route path="*" element={<Navigate to="/gp-derma" replace />} />
    </Routes>
  </GPDermaShell>
);

export default GPDermaRoutes;

