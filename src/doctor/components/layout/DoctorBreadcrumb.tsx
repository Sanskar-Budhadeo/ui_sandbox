import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

// Route configuration for breadcrumb labels
const routeLabels: Record<string, string> = {
  // Main sections
  'dashboard': 'Dashboard',
  'patients': 'Patients',
  'sessions': 'Sessions',
  'reports': 'Reports',
  'calendar': 'Calendar',
  'approvals': 'Approvals',
  'prescriptions': 'Prescriptions',
  'settings': 'Settings',
  'analysis': 'Analysis Center',
  
  // Session related
  'new': 'New Session',
  'active': 'Active Sessions',
  'completed': 'Completed',
  'pending': 'Pending Review',
  
  // Scan related
  'scan': 'Scan',
  'selection': 'Select Scan Type',
  'skin': 'Skin Analysis',
  'targeted-skin': 'Targeted Skin',
  'hair': 'Hair Analysis',
  
  // Patient related
  'timeline': 'Timeline',
  'analyses': 'Analyses',
};

interface BreadcrumbSegment {
  label: string;
  path: string;
  isLast: boolean;
}

export const DoctorBreadcrumb: React.FC = () => {
  const location = useLocation();
  
  // Parse pathname to generate breadcrumb segments
  const segments = React.useMemo((): BreadcrumbSegment[] => {
    const pathParts = location.pathname
      .split('/')
      .filter(part => part && part !== 'doctor'); // Remove empty and 'doctor' prefix
    
    if (pathParts.length === 0) {
      return [];
    }

    const breadcrumbs: BreadcrumbSegment[] = [];
    let currentPath = '/doctor';

    pathParts.forEach((part, index) => {
      currentPath += `/${part}`;
      
      // Skip UUID-like segments or numeric IDs
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(part);
      const isNumericId = /^\d+$/.test(part);
      
      if (isUUID || isNumericId) {
        // For IDs, show a generic "Details" label
        breadcrumbs.push({
          label: 'Details',
          path: currentPath,
          isLast: index === pathParts.length - 1,
        });
      } else {
        // Use custom label or format the path segment
        const label = routeLabels[part] || formatLabel(part);
        breadcrumbs.push({
          label,
          path: currentPath,
          isLast: index === pathParts.length - 1,
        });
      }
    });

    return breadcrumbs;
  }, [location.pathname]);

  // Don't show breadcrumbs on dashboard root
  if (segments.length === 0 || location.pathname === '/doctor') {
    return null;
  }

  return (
    <Breadcrumb>
      <BreadcrumbList className="text-xs">
        {/* Home/Dashboard link */}
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/doctor" className="flex items-center gap-1 hover:text-primary">
              <Home className="h-3 w-3" />
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        
        <BreadcrumbSeparator />
        
        {/* Dynamic segments */}
        {segments.map((segment, index) => (
          <React.Fragment key={segment.path}>
            <BreadcrumbItem>
              {segment.isLast ? (
                <BreadcrumbPage className="text-xs font-medium">{segment.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={segment.path} className="hover:text-primary text-xs">
                    {segment.label}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
            
            {!segment.isLast && <BreadcrumbSeparator />}
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

// Helper function to format labels from path segments
function formatLabel(segment: string): string {
  return segment
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
