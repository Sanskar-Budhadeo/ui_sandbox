import React from 'react';
import { motion } from 'framer-motion';
import { 
  ClipboardList, 
  Activity, 
  MapPin, 
  Stethoscope, 
  FileText,
  ChevronRight 
} from 'lucide-react';

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  isActive?: boolean;
}

interface ReportNavigationProps {
  currentSection?: string;
  onSectionChange?: (sectionId: string) => void;
}

export const ReportNavigation: React.FC<ReportNavigationProps> = ({
  currentSection = 'summary',
  onSectionChange
}) => {
  const navigationItems: NavigationItem[] = [
    {
      id: 'summary',
      label: 'Executive Summary',
      icon: <ClipboardList className="w-4 h-4" />,
      isActive: currentSection === 'summary'
    },
    {
      id: 'assessment',
      label: 'Clinical Assessment',
      icon: <Activity className="w-4 h-4" />,
      isActive: currentSection === 'assessment'
    },
    {
      id: 'regional',
      label: 'Regional Analysis',
      icon: <MapPin className="w-4 h-4" />,
      isActive: currentSection === 'regional'
    },
    {
      id: 'recommendations',
      label: 'Recommendations',
      icon: <Stethoscope className="w-4 h-4" />,
      isActive: currentSection === 'recommendations'
    },
    {
      id: 'technical',
      label: 'Technical Details',
      icon: <FileText className="w-4 h-4" />,
      isActive: currentSection === 'technical'
    }
  ];

  return (
    <motion.nav 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-card border border-border rounded-lg p-4 mb-6"
    >
      <h3 className="text-sm font-semibold text-foreground mb-3">Report Sections</h3>
      <div className="space-y-1">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onSectionChange?.(item.id)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
              item.isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <div className="flex items-center space-x-2">
              {item.icon}
              <span>{item.label}</span>
            </div>
            {item.isActive && <ChevronRight className="w-3 h-3" />}
          </button>
        ))}
      </div>
    </motion.nav>
  );
};