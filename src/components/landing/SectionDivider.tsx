import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { LucideIcon } from 'lucide-react';

interface SectionDividerProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  variant?: 'provider' | 'consumer' | 'default';
  id?: string;
}

export const SectionDivider = ({ 
  title, 
  subtitle, 
  icon: Icon, 
  variant = 'default',
  id 
}: SectionDividerProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  // Monolithic palette: all variants use emerald accent
  const styles = {
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    borderColor: 'border-emerald-200',
    lineColor: 'from-transparent via-neutral-200 to-transparent'
  };

  return (
    <div 
      ref={ref}
      id={id}
      className="relative py-4 md:py-5 bg-white"
    >
      <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r ${styles.lineColor}`} />
      
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={isInView ? { scale: 1 } : {}}
            transition={{ duration: 0.5, delay: 0.2, type: "spring" }}
            className={`w-14 h-14 rounded-xl ${styles.iconBg} flex items-center justify-center mb-4 border ${styles.borderColor}`}
          >
            <Icon className={`w-7 h-7 ${styles.iconColor}`} />
          </motion.div>

          <h2 className="text-heading-lg md:text-display-xs text-neutral-900 font-bold mb-1">
            {title}
          </h2>

          {subtitle && (
            <p className="text-body-md text-neutral-600 max-w-md">
              {subtitle}
            </p>
          )}
        </motion.div>
      </div>

      <div className={`absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r ${styles.lineColor}`} />
    </div>
  );
};
