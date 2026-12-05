
import { motion } from 'framer-motion';
import { useMemo } from 'react';

interface FloatingParticlesProps {
  count?: number;
  className?: string;
  variant?: 'default' | 'medical' | 'tech';
}

export const FloatingParticles = ({ 
  count = 20, 
  className = '',
  variant = 'default'
}: FloatingParticlesProps) => {
  const particles = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 4 + 2,
      duration: Math.random() * 20 + 15,
      delay: Math.random() * 5,
    }));
  }, [count]);

  const getParticleStyle = (size: number) => {
    switch (variant) {
      case 'medical':
        return {
          background: `radial-gradient(circle, hsl(var(--primary) / 0.3) 0%, transparent 70%)`,
          boxShadow: `0 0 ${size * 2}px hsl(var(--primary) / 0.2)`,
        };
      case 'tech':
        return {
          background: `radial-gradient(circle, hsl(var(--accent) / 0.4) 0%, transparent 70%)`,
          boxShadow: `0 0 ${size * 2}px hsl(var(--accent) / 0.2)`,
        };
      default:
        return {
          background: `radial-gradient(circle, hsl(var(--primary) / 0.2) 0%, transparent 70%)`,
        };
    }
  };

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {particles.map((particle) => (
        <motion.div
          key={particle.id}
          className="absolute rounded-full"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: particle.size,
            height: particle.size,
            ...getParticleStyle(particle.size),
          }}
          animate={{
            y: [0, -30, 0],
            x: [0, Math.random() * 20 - 10, 0],
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.7, 0.3],
          }}
          transition={{
            duration: particle.duration,
            delay: particle.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
};
