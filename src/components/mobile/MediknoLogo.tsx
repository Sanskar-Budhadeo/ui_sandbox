
import React from 'react';
import { motion } from 'framer-motion';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

interface MediKnoLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  animated?: boolean;
}

export const MediKnoLogo = ({ size = 'lg', animated = true }: MediKnoLogoProps) => {
  const sizeClasses = {
    xs: 'w-10 h-10',  // 40px - ultra compact for mobile
    sm: 'w-16 h-16',  // 64px
    md: 'w-24 h-24',  // 96px
    lg: 'w-32 h-32'   // 128px
  };

  const LogoContent = () => (
    <div className={`${sizeClasses[size]} mx-auto rounded-3xl flex items-center justify-center overflow-hidden`}>
      <img 
        src={MEDIKNO_LOGO_URL}
        alt="MediKno Logo"
        className="w-full h-full object-contain"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.src !== window.location.origin + '/placeholder.svg') {
            img.src = '/placeholder.svg';
          }
        }}
      />
    </div>
  );

  if (!animated) {
    return <LogoContent />;
  }

  return (
    <motion.div
      initial={{ scale: 0, rotate: -180 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ 
        duration: 1.2, 
        type: "spring", 
        bounce: 0.4,
        delay: 0.2 
      }}
    >
      <LogoContent />
    </motion.div>
  );
};
