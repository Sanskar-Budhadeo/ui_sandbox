import React from 'react';
import { motion } from 'framer-motion';
import { Camera, FileText, Pill, Sparkles, Heart, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface QuickAction {
  icon: React.ReactNode;
  label: string;
  description?: string;
  path: string;
  color: string;
  bgColor: string;
}

const defaultActions: QuickAction[] = [
  {
    icon: <Camera className="h-5 w-5" />,
    label: 'Scan',
    description: 'Analyze products',
    path: '/scan',
    color: 'text-primary',
    bgColor: 'bg-primary/10'
  },
  {
    icon: <Pill className="h-5 w-5" />,
    label: 'Medicine',
    description: 'Check meds',
    path: '/scan?type=medicine',
    color: 'text-category-medicine',
    bgColor: 'bg-category-medicine/10'
  },
  {
    icon: <Sparkles className="h-5 w-5" />,
    label: 'Skin',
    description: 'Skin care',
    path: '/scan?type=skin',
    color: 'text-category-skin',
    bgColor: 'bg-category-skin/10'
  },
  {
    icon: <Heart className="h-5 w-5" />,
    label: 'Hair',
    description: 'Hair health',
    path: '/scan?type=hair',
    color: 'text-category-hair',
    bgColor: 'bg-category-hair/10'
  }
];

interface MobileQuickActionsProps {
  actions?: QuickAction[];
  variant?: 'horizontal' | 'grid' | 'compact';
  className?: string;
}

export const MobileQuickActions: React.FC<MobileQuickActionsProps> = ({
  actions = defaultActions,
  variant = 'grid',
  className
}) => {
  const navigate = useNavigate();

  // Compact pill buttons
  if (variant === 'compact') {
    return (
      <motion.div 
        className={cn("flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide", className)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        {actions.map((action, index) => (
          <motion.button
            key={action.label}
            onClick={() => navigate(action.path)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-full shrink-0",
              "bg-card border border-border/50 shadow-sm",
              "active:scale-95 transition-all duration-200"
            )}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <span className={action.color}>{action.icon}</span>
            <span className="text-sm font-medium text-foreground">{action.label}</span>
          </motion.button>
        ))}
      </motion.div>
    );
  }

  // Grid variant - 4 columns
  if (variant === 'grid') {
    return (
      <motion.div 
        className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3", className)}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {actions.map((action, index) => (
          <motion.button
            key={action.label}
            onClick={() => navigate(action.path)}
            className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-card border border-border/50 active:scale-95 transition-all duration-200 shadow-sm"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center", action.bgColor)}>
              <span className={action.color}>{action.icon}</span>
            </div>
            <span className="text-xs font-medium text-foreground">{action.label}</span>
          </motion.button>
        ))}
      </motion.div>
    );
  }

  // Horizontal scrolling variant with descriptions
  return (
    <motion.div 
      className={cn("flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide", className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {actions.map((action, index) => (
        <motion.button
          key={action.label}
          onClick={() => navigate(action.path)}
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-2xl shrink-0",
            "bg-card border border-border/50 shadow-sm",
            "active:scale-95 transition-all duration-200"
          )}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", action.bgColor)}>
            <span className={action.color}>{action.icon}</span>
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-foreground">{action.label}</p>
            {action.description && (
              <p className="text-xs text-muted-foreground">{action.description}</p>
            )}
          </div>
        </motion.button>
      ))}
    </motion.div>
  );
};

export default MobileQuickActions;
