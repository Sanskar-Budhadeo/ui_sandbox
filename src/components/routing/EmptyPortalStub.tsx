import React from 'react';

/**
 * EmptyPortalStub - lightweight placeholder route tree used during role-specific builds
 * to prune unused portal trees (e.g. excluding Doctor & Admin when building Consumer).
 */
export const EmptyPortalStub: React.FC = () => null;

export const ConsumerRoutes = EmptyPortalStub;
export const DoctorRoutes = EmptyPortalStub;
export const AdminRoutes = EmptyPortalStub;
export const StaffRoutes = EmptyPortalStub;
export const KioskRoutes = EmptyPortalStub;
export const ClinicAdminRoutes = EmptyPortalStub;
export const DermatoscopeRoutes = EmptyPortalStub;
export const GPRoutes = EmptyPortalStub;
export const GPDermaRoutes = EmptyPortalStub;
export const AcademyRoutes = EmptyPortalStub;
export const DermatoscopeLogin = EmptyPortalStub;
export const GPDermaOnboarding = EmptyPortalStub;

export default EmptyPortalStub;
