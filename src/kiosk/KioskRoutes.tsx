import { Routes, Route, Navigate } from 'react-router-dom';
import { KioskLogin } from './pages/KioskLogin';
import { KioskDashboard } from './pages/KioskDashboard';
import { KioskPredictionScanPage } from './pages/KioskPredictionScanPage';
import { KioskProtectedRoute } from './components/KioskProtectedRoute';
import { KioskPractitionerGate } from './components/KioskPractitionerGate';
import { BranchProvider } from '@/contexts/BranchContext';
import { ActivePractitionerProvider } from '@/contexts/ActivePractitionerContext';
import PredictionScanReport from '@/components/reports/PredictionScanReport';

import { KioskShell } from './components/KioskShell';

export const KioskRoutes = () => {
  return (
    <BranchProvider>
      <ActivePractitionerProvider>
        <KioskShell>
          <Routes>
            <Route index element={<Navigate to="/kiosk/dashboard" replace />} />
            <Route path="login" element={<KioskLogin />} />
            <Route
              path="dashboard"
              element={
                <KioskProtectedRoute>
                  <KioskPractitionerGate>
                    <KioskDashboard />
                  </KioskPractitionerGate>
                </KioskProtectedRoute>
              }
            />
            <Route
              path="prediction"
              element={
                <KioskProtectedRoute>
                  <KioskPredictionScanPage />
                </KioskProtectedRoute>
              }
            />
            <Route
              path="prediction/report/:id"
              element={
                <KioskProtectedRoute>
                  <PredictionScanReport />
                </KioskProtectedRoute>
              }
            />
          </Routes>
        </KioskShell>
      </ActivePractitionerProvider>
    </BranchProvider>
  );
};
