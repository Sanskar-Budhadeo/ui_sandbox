
import React from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface BackgroundPatternProps {
  className?: string;
  animated?: boolean;
  pattern?: 'grid' | 'dots' | 'waves' | 'circles';
  intensity?: 'light' | 'medium' | 'heavy';
  color?: string;
}

export const BackgroundPattern = ({
  className,
  animated = true,
  pattern = 'grid',
  intensity = 'light',
  color = '#6b7280'
}: BackgroundPatternProps) => {
  // Set opacity based on intensity
  const opacityMap = {
    light: '0.03',
    medium: '0.07',
    heavy: '0.12'
  };
  
  const opacity = opacityMap[intensity];
  
  // Generate SVG pattern based on type
  const getPatternSvg = () => {
    switch(pattern) {
      case 'dots':
        return `url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='${encodeURIComponent(color)}' fill-opacity='${opacity}' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='3'/%3E%3Ccircle cx='13' cy='13' r='3'/%3E%3C/g%3E%3C/svg%3E")`;
      case 'waves':
        return `url("data:image/svg+xml,%3Csvg width='100' height='20' viewBox='0 0 100 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M21.184 20c.357-.13.72-.264.888-.14 1.24.19 1.64.39 1.84.39.78 0 1.76-.48 2.54-.65.46-.08 1.28.16 1.7.19 1.05.13 1.92-.7 2.54-1.42.35-.41.86-1.44 1.27-1.96.4-.52.76-1.17 1.13-1.75.2-.35.63-.8.89-1.09.3-.32.56-.67.93-.91.42-.26 1.04-.51 1.54-.52.44-.01 1.06.05 1.48.21.37.17.7.34 1.03.67.2.22.38.41.64.72.3.35.54.36.85.58.56.36 1.47.9 2.23 1.05.4.09.94.14 1.35.25.77.16 1.36.33 2.24.34.05 0 .43.17.5.17h.04c.53.01 1.07-.16 1.6-.23.7-.1 1.34-.18 2.04-.08.55.05 1.18.25 1.72.11.25-.07.48-.23.73-.34.5-.23 1.1-.39 1.58-.67.25-.16.5-.26.76-.39.55-.23.88-.65 1.41-.8.42-.12 1.01.03 1.45.1.27.05.53.18.76.27.46.17.96.18 1.45.13.26-.03.5-.1.74-.15.6-.12 1.3-.3 1.91-.35.32-.04.67.04.96.13.48.13.9.37 1.35.59.45.2.94.35 1.46.35.45 0 1.12-.2 1.52-.1.2.05.38.14.58.23l.02.01c.46.22.92.35 1.43.24.3-.06.75-.24.98-.45.1-.13.13-.2.22-.42.14-.4.26-.42.47-.66.32-.36.64-.72 1.02-.97.38-.25.76-.5 1.22-.61.4-.1 1.1-.22 1.52-.16.05.04.15.14.2.18.5.4.9.76 1.33 1.2.32.34.6.75.97 1.06.42.32.8.75 1.27.96.44.21.92.31 1.42.34.58.02 1.24.1 1.8.14.28.02.54.12.82.1.15 0 .3-.05.47-.12.53-.2 1.07-.3 1.64-.3l.82.03c.46.04.88 0 1.32.17.42.14.89.48 1.33.5.5.02 1.03-.12 1.51-.2.4-.06.8-.04 1.18.04.25.06.45.16.67.32.26.17.46.35.7.56.45.39.94.82 1.5 1.02.34.14.59.3.98.3.42.02.89-.17 1.3-.28.59-.17 1.18-.36 1.78-.41.36-.03.86-.13 1.22-.05.37.1.74.2 1.12.19.4-.01.84-.07 1.22-.19.67-.28 1.3-.42 2.02-.42.35 0 .7.03 1.05.09 1.07.2 2.13.64 3.2.47.6-.08 1.2-.33 1.75-.58.2-.07.4-.12.6-.19.34-.05.68-.22 1.02-.22.72-.03 1.2.52 1.81.7.46.13.98.32 1.45.25.47-.06.92-.27 1.38-.42.39-.13.87-.38 1.3-.33.55.09 1.16.2 1.7.09.35-.09.68-.3.98-.47.25-.17.43-.4.64-.61.34-.43.67-.83 1.14-1.13.36-.26.73-.36 1.15-.43.86-.17 1.55-.67 2.37-.86V0H0v20h21.184z' fill='${encodeURIComponent(color)}' fill-opacity='${opacity}' fill-rule='evenodd'/%3E%3C/svg%3E")`;
      case 'circles':
        return `url("data:image/svg+xml,%3Csvg width='120' height='120' viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='${encodeURIComponent(color)}' fill-opacity='${opacity}' fill-rule='evenodd'%3E%3Ccircle cx='60' cy='60' r='58'/%3E%3Ccircle opacity='.3' cx='60' cy='60' r='46'/%3E%3Ccircle opacity='.3' cx='60' cy='60' r='34'/%3E%3Ccircle opacity='.3' cx='60' cy='60' r='22'/%3E%3Ccircle opacity='.3' cx='60' cy='60' r='10'/%3E%3C/g%3E%3C/svg%3E")`;
      default: // grid
        return `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='${encodeURIComponent(color)}' fill-opacity='${opacity}' fill-rule='evenodd'%3E%3Cpath d='M0 0h40v40H0V0zm40 40h40v40H40V40zm0-40h2v40H40V0z'/%3E%3C/g%3E%3C/svg%3E")`;
    }
  };

  const patternStyle = {
    backgroundImage: getPatternSvg(),
    backgroundRepeat: 'repeat',
  };

  if (!animated) {
    return (
      <div 
        className={cn("absolute inset-0 pointer-events-none z-0", className)}
        style={patternStyle} 
      />
    );
  }

  return (
    <motion.div 
      className={cn("absolute inset-0 pointer-events-none z-0", className)}
      style={patternStyle}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8 }}
    >
      {/* Animated overlay elements */}
      <motion.div
        className="absolute top-0 left-0 w-full h-full"
        animate={{
          background: [
            `radial-gradient(circle at 20% 20%, rgba(255,255,255,0.1) 0%, transparent 30%)`,
            `radial-gradient(circle at 80% 20%, rgba(255,255,255,0.1) 0%, transparent 30%)`,
            `radial-gradient(circle at 80% 80%, rgba(255,255,255,0.1) 0%, transparent 30%)`,
            `radial-gradient(circle at 20% 80%, rgba(255,255,255,0.1) 0%, transparent 30%)`,
            `radial-gradient(circle at 20% 20%, rgba(255,255,255,0.1) 0%, transparent 30%)`,
          ]
        }}
        transition={{
          duration: 25,
          ease: "linear",
          repeat: Infinity,
        }}
      />
    </motion.div>
  );
};
