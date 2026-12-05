import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DermatoscopeProtectedRoute } from './components/DermatoscopeProtectedRoute';
import { DermatoscopeDashboard } from './pages/DermatoscopeDashboard';
import { DermatoscopeScanPage } from './pages/DermatoscopeScanPage';
import { DermatoscopeReportPage } from './pages/DermatoscopeReportPage';
import { DermatoscopeLivePage } from './pages/DermatoscopeLivePage';
import { DermatoscopeReportsListPage } from './pages/DermatoscopeReportsListPage';
import { DermatoscopeProfilePage } from './pages/DermatoscopeProfilePage';
import { DermatoscopePredictionScanPage } from './pages/DermatoscopePredictionScanPage';
import PredictionScanReport from './components/MobilePredictionReport';
import { ActivePractitionerProvider } from '@/contexts/ActivePractitionerContext';
import { DermatoscopePractitionerGate } from './components/DermatoscopePractitionerGate';

const Protected: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <DermatoscopeProtectedRoute>
    <DermatoscopePractitionerGate>{children}</DermatoscopePractitionerGate>
  </DermatoscopeProtectedRoute>
);

export const DermatoscopeRoutes: React.FC = () => {
  return (
    <ActivePractitionerProvider>
      <Routes>
        <Route
          path="login"
          element={<Navigate to="/dermatoscope-login" state={{ returnTo: '/dermatoscope' }} replace />}
        />
        <Route path="/" element={<Protected><DermatoscopeDashboard /></Protected>} />
        <Route path="live" element={<Protected><DermatoscopeLivePage /></Protected>} />
        <Route path="reports" element={<Protected><DermatoscopeReportsListPage /></Protected>} />
        <Route path="profile" element={<Protected><DermatoscopeProfilePage /></Protected>} />
        <Route path="scan" element={<Protected><DermatoscopeScanPage /></Protected>} />
        <Route path="prediction" element={<Protected><DermatoscopePredictionScanPage /></Protected>} />
        <Route path="prediction/report/:id" element={<Protected><PredictionScanReport /></Protected>} />
        <Route path="report/:type/:id" element={<Protected><DermatoscopeReportPage /></Protected>} />
        <Route path="*" element={<Navigate to="/dermatoscope" replace />} />
      </Routes>
    </ActivePractitionerProvider>
  );
};

export default DermatoscopeRoutes;
