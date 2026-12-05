import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { AdminHeaderActionsProvider, useAdminHeaderActions } from '@/admin/hooks/useAdminHeaderActions';

interface AdminLayoutProps {
  children: ReactNode;
}

const getPageTitle = (pathname: string): string => {
  const segments = pathname.split('/').filter(Boolean);
  const lastSegment = segments[segments.length - 1];
  
  const titleMap: Record<string, string> = {
    'admin': 'Dashboard',
    'dashboard': 'Dashboard',
    'users': 'User Management',
    'doctors': 'Doctor Management',
    'analytics': 'Analytics Dashboard',
    'settings': 'Admin Settings',
    'prompts': 'Prompt Management',
    'templates': 'Template Management',
    'procedure-types': 'Procedure Types',
    'procedure-categories': 'Procedure Categories',
    'advanced': 'Advanced Dashboard',
    'enhanced-analytics': 'Enhanced Analytics',
    'enhanced-prompts': 'AI Prompt Management',
    'enhanced-templates': 'Report Templates',
    'report-templates': 'Report Templates',
    'staff': 'Staff Management',
    'system': 'System Settings',
    'clinics': 'Clinic Management',
    'verifications': 'Doctor Verifications',
    'user-guide': 'Platform User Guide',
    'clinical-trials-docs': 'Clinical Trials Documentation',
    'subjects': 'Trial Subject Enrollment',
    'adverse-events': 'Adverse Event Log',
    'concordance': 'Concordance Dashboard',
    
  };

  return titleMap[lastSegment] || lastSegment?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Admin';
};

const AdminLayoutContent = ({ children }: AdminLayoutProps) => {
  const location = useLocation();
  const { actions } = useAdminHeaderActions();
  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-background">
      {/* Fixed Sidebar */}
      <AdminSidebar />
      
      {/* Main content with left padding for sidebar */}
      <div className="md:pl-64">
        <AdminHeader pageTitle={pageTitle} actions={actions} />
        <main className="px-6 pt-3 pb-6">
          <div className="w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export const AdminLayout = ({ children }: AdminLayoutProps) => {
  return (
    <AdminHeaderActionsProvider>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </AdminHeaderActionsProvider>
  );
};