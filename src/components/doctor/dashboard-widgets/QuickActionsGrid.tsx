import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, Plus, UserPlus, Calendar, FileText, Scan, ClipboardList, FlaskConical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface QuickAction {
  title: string;
  description: string;
  icon: LucideIcon;
  gradient: string;
  href: string;
}

const actions: QuickAction[] = [
  {
    title: 'New Session',
    description: 'Start scan',
    icon: Plus,
    gradient: 'from-category-medicine to-category-medicine',
    href: '/doctor/new-session'
  },
  {
    title: 'Add Patient',
    description: 'Register new',
    icon: UserPlus,
    gradient: 'from-category-cosmetic to-category-cosmetic',
    href: '/doctor/patients?action=add'
  },
  {
    title: 'Calendar',
    description: 'Schedule',
    icon: Calendar,
    gradient: 'from-scoring-average to-scoring-average',
    href: '/doctor/calendar'
  },
  {
    title: 'Reports',
    description: 'View all',
    icon: FileText,
    gradient: 'from-scoring-good to-scoring-good',
    href: '/doctor/reports'
  },
  {
    title: 'Quick Scan',
    description: 'Fast scan',
    icon: Scan,
    gradient: 'from-category-skin to-category-skin',
    href: '/doctor/scan'
  },
  {
    title: 'Lab Orders',
    description: 'Order tests',
    icon: FlaskConical,
    gradient: 'from-category-cosmetic to-category-cosmetic',
    href: '/clinic-admin/operations-hub?tab=lab'
  }
];

export const QuickActionsGrid: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="bg-card rounded-lg border border-border p-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
        {actions.map((action, index) => (
          <motion.button
            key={action.title}
            className={cn(
              'relative p-1.5 rounded-lg border border-border bg-card',
              'hover:border-primary/30 hover:shadow-sm transition-all duration-200',
              'text-left group'
            )}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.03 }}
            whileHover={{ scale: 1.02, y: -2 }}
            onClick={() => navigate(action.href)}
          >
            <div className="flex flex-col items-center gap-1 text-center">
              <div className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center bg-gradient-to-br',
                action.gradient
              )}>
                <action.icon className="w-4 h-4 text-white" />
              </div>

              <div className="w-full">
                <h3 className="text-[10px] font-semibold text-foreground group-hover:text-primary transition-colors">
                  {action.title}
                </h3>
                <p className="text-[8px] text-muted-foreground">
                  {action.description}
                </p>
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
};
