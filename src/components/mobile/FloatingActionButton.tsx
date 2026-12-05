import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Camera, Calendar, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ConsumerAskMedikno } from './ConsumerAskMedikno';

interface FABAction {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  color?: string;
}

interface FloatingActionButtonProps {
  actions?: FABAction[];
  className?: string;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  actions,
  className
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const navigate = useNavigate();

  const defaultActions: FABAction[] = [
    {
      icon: <Camera className="h-5 w-5" />,
      label: 'Scan',
      onClick: () => navigate('/scan'),
      color: 'bg-primary'
    },
    {
      icon: <Calendar className="h-5 w-5" />,
      label: 'Book',
      onClick: () => navigate('/book-appointment'),
      color: 'bg-scoring-good'
    },
    {
      icon: <MessageCircle className="h-5 w-5" />,
      label: 'Ask Medikno',
      onClick: () => setIsChatOpen(true),
      color: 'bg-category-cosmetic'
    }
  ];

  const fabActions = actions || defaultActions;

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* FAB Container */}
      <div
        className={cn("fixed right-4 z-nav", className)}
        style={{ bottom: 'calc(var(--consumer-mobile-nav-height, 64px) + env(safe-area-inset-bottom) + 16px)' }}
      >
        {/* Action Buttons */}
        <AnimatePresence>
          {isOpen && (
            <div className="absolute bottom-16 right-0 flex flex-col-reverse gap-3 mb-2">
              {fabActions.map((action, index) => (
                <motion.button
                  key={index}
                  initial={{ opacity: 0, y: 20, scale: 0.8 }}
                  animate={{ 
                    opacity: 1, 
                    y: 0, 
                    scale: 1,
                    transition: { delay: index * 0.05 }
                  }}
                  exit={{ 
                    opacity: 0, 
                    y: 10, 
                    scale: 0.8,
                    transition: { delay: (fabActions.length - index - 1) * 0.03 }
                  }}
                  onClick={() => {
                    action.onClick();
                    setIsOpen(false);
                  }}
                  className="flex items-center gap-3 group"
                >
                  {/* Label */}
                  <motion.span 
                    className="bg-card border border-border px-3 py-1.5 rounded-full text-sm font-medium text-foreground shadow-lg whitespace-nowrap"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: index * 0.05 + 0.1 } }}
                  >
                    {action.label}
                  </motion.span>
                  
                  {/* Icon Button */}
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center text-white shadow-lg",
                    "active:scale-95 transition-transform",
                    action.color || 'bg-primary'
                  )}>
                    {action.icon}
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </AnimatePresence>

        {/* Main FAB */}
        <motion.button
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-14 h-14 rounded-full flex items-center justify-center shadow-xl",
            "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground",
            "active:scale-95 transition-all duration-200"
          )}
          animate={{ rotate: isOpen ? 45 : 0 }}
          whileTap={{ scale: 0.9 }}
        >
          {isOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <Plus className="h-6 w-6" />
          )}
        </motion.button>
      </div>

      {/* Consumer Ask Medikno Chat Drawer */}
      <ConsumerAskMedikno isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </>
  );
};

export default FloatingActionButton;
