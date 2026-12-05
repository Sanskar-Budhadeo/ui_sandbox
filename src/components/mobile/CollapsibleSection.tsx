import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ChevronDown, Check, AlertCircle } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  icon?: React.ReactNode;
  status?: 'complete' | 'incomplete' | 'none';
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  icon,
  status = 'none',
  defaultOpen = false,
  children,
  className
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-card rounded-2xl border border-border/40 overflow-hidden shadow-sm",
        className
      )}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-3 p-4 text-left transition-colors hover:bg-muted/30"
      >
        {icon && (
          <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
        
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground">{title}</p>
        </div>
        
        {status !== 'none' && (
          <div className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center shrink-0",
            status === 'complete' && "bg-scoring-excellent/10",
            status === 'incomplete' && "bg-scoring-average/10"
          )}>
            {status === 'complete' ? (
              <Check className="w-4 h-4 text-scoring-excellent" />
            ) : (
              <AlertCircle className="w-4 h-4 text-scoring-average" />
            )}
          </div>
        )}
        
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="shrink-0"
        >
          <ChevronDown className="w-5 h-5 text-muted-foreground" />
        </motion.div>
      </button>
      
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-0 border-t border-border/30">
              <div className="pt-4">
                {children}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default CollapsibleSection;
