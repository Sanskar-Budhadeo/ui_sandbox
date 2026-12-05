
import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface GlowPulseProps {
  children: ReactNode;
  className?: string;
  color?: 'primary' | 'accent' | 'success';
  intensity?: 'subtle' | 'medium' | 'strong';
}

export const GlowPulse = ({ 
  children, 
  className = '',
  color = 'primary',
  intensity = 'medium'
}: GlowPulseProps) => {
  const intensityValues = {
    subtle: { blur: '40px', opacity: 0.2 },
    medium: { blur: '60px', opacity: 0.35 },
    strong: { blur: '80px', opacity: 0.5 },
  };

  const colorValues = {
    primary: 'hsl(var(--primary))',
    accent: 'hsl(var(--accent))',
    success: 'hsl(var(--success))',
  };

  const { blur, opacity } = intensityValues[intensity];

  return (
    <div className={`relative ${className}`}>
      {/* Glow effect */}
      <motion.div
        className="absolute inset-0 rounded-full -z-10"
        style={{
          background: colorValues[color],
          filter: `blur(${blur})`,
        }}
        animate={{
          scale: [1, 1.1, 1],
          opacity: [opacity * 0.6, opacity, opacity * 0.6],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
      
      {/* Secondary pulse ring */}
      <motion.div
        className="absolute inset-[-20%] rounded-full -z-20"
        style={{
          background: `radial-gradient(circle, ${colorValues[color]} 0%, transparent 70%)`,
        }}
        animate={{
          scale: [0.8, 1.2, 0.8],
          opacity: [opacity * 0.3, opacity * 0.5, opacity * 0.3],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.5,
        }}
      />
      
      {children}
    </div>
  );
};
