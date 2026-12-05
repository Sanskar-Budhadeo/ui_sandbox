import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { GPProtectedRoute } from './components/GPProtectedRoute';
import { GPDashboard } from './pages/GPDashboard';
import { GPScanPage } from './pages/GPScanPage';
import { GPReportPage } from './pages/GPReportPage';
import { GPReferralPage } from './pages/GPReferralPage';
import { GPReferralsListPage } from './pages/GPReferralsListPage';

export const GPRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="login" element={<Navigate to="/portal-login" state={{ returnTo: '/gp' }} replace />} />
      
      <Route path="/" element={
        <GPProtectedRoute><GPDashboard /></GPProtectedRoute>
      } />
      
      <Route path="scan" element={
        <GPProtectedRoute><GPScanPage /></GPProtectedRoute>
      } />
      
      <Route path="report/:type/:id" element={
        <GPProtectedRoute><GPReportPage /></GPProtectedRoute>
      } />
      
      <Route path="refer/:patientId" element={
        <GPProtectedRoute><GPReferralPage /></GPProtectedRoute>
      } />

      <Route path="referrals" element={
        <GPProtectedRoute><GPReferralsListPage /></GPProtectedRoute>
      } />
      
      <Route path="*" element={<Navigate to="/gp" replace />} />
    </Routes>
  );
};

export default GPRoutes;
