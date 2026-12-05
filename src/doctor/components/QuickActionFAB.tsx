import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, UserPlus, Calendar, Stethoscope, FileText, IndianRupee, RotateCcw, FlaskConical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface QuickAction {
  icon: React.ElementType;
  label: string;
  route: string;
  color: string;
}

const quickActions: QuickAction[] = [
  { icon: UserPlus, label: 'New Session', route: '/doctor/new-session', color: 'bg-category-medicine' },
  { icon: Stethoscope, label: 'DermaSheet', route: '/doctor/dermasheet', color: 'bg-category-skin' },
  { icon: Calendar, label: 'Schedule', route: '/doctor/calendar', color: 'bg-category-cosmetic' },
  { icon: FileText, label: 'Create Invoice', route: '/doctor/billing', color: 'bg-category-hair' },
  { icon: IndianRupee, label: 'Collect Payment', route: '/clinic-admin/billing-hub', color: 'bg-scoring-good' },
  { icon: FlaskConical, label: 'Lab Order', route: '/clinic-admin/operations-hub?tab=lab', color: 'bg-category-cosmetic' },
  { icon: RotateCcw, label: 'Refund', route: '/clinic-admin/refunds', color: 'bg-scoring-poor' },
];

export const QuickActionFAB = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const handleAction = (route: string) => {
    setIsOpen(false);
    navigate(route);
  };

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm md:hidden"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* FAB Container - only show on mobile */}
      <div className="fixed bottom-20 right-4 z-nav md:hidden">
        {/* Action buttons */}
        <AnimatePresence>
          {isOpen && (
            <motion.div 
              className="absolute bottom-16 right-0 flex flex-col gap-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {quickActions.map((action, index) => (
                <motion.button
                  key={action.label}
                  initial={{ opacity: 0, scale: 0, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0, y: 20 }}
                  transition={{ delay: (quickActions.length - 1 - index) * 0.05 }}
                  onClick={() => handleAction(action.route)}
                  className="flex items-center gap-3 group"
                >
                  {/* Label */}
                  <motion.span 
                    className="bg-card px-3 py-1.5 rounded-lg text-sm font-medium text-foreground shadow-lg border border-border/50 whitespace-nowrap"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (quickActions.length - 1 - index) * 0.05 + 0.1 }}
                  >
                    {action.label}
                  </motion.span>
                  
                  {/* Icon button */}
                  <div className={cn(
                    'w-12 h-12 rounded-full flex items-center justify-center shadow-lg',
                    action.color
                  )}>
                    <action.icon className="w-5 h-5 text-white" />
                  </div>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main FAB */}
        <motion.button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            'w-14 h-14 rounded-full flex items-center justify-center shadow-xl',
            isOpen ? 'bg-muted-foreground' : 'bg-primary'
          )}
          whileTap={{ scale: 0.9 }}
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          {isOpen ? (
            <X className="w-6 h-6 text-white" />
          ) : (
            <Plus className="w-6 h-6 text-white" />
          )}
        </motion.button>
      </div>
    </>
  );
};
