import React, { Children } from 'react';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AnimatedTabContentProps {
  tabKey: string;
  children: React.ReactNode;
  className?: string;
}

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

const staggerItem: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] } },
};

export const AnimatedTabContent: React.FC<AnimatedTabContentProps> = ({
  tabKey,
  children,
  className = '',
}) => {
  const childArray = Children.toArray(children);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={tabKey}
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        exit="exit"
        className={cn('relative', className)}
      >
        {/* Content-ready pulse border */}
        <motion.div
          className="absolute inset-0 rounded-lg border-2 border-primary/20 pointer-events-none"
          initial={{ opacity: 0.6, scale: 1.005 }}
          animate={{ opacity: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />

        {childArray.map((child, i) => (
          <motion.div key={i} variants={staggerItem}>
            {child}
          </motion.div>
        ))}
      </motion.div>
    </AnimatePresence>
  );
};
