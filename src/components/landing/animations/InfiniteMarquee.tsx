import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface InfiniteMarqueeProps {
  children: ReactNode;
  speed?: number;
  direction?: 'left' | 'right';
  pauseOnHover?: boolean;
  className?: string;
}

export const InfiniteMarquee = ({
  children,
  speed = 30,
  direction = 'left',
  pauseOnHover = true,
  className = ''
}: InfiniteMarqueeProps) => {
  const baseVelocity = direction === 'left' ? -speed : speed;

  return (
    <div className={`overflow-hidden ${className}`}>
      <motion.div
        className="flex whitespace-nowrap"
        animate={{
          x: direction === 'left' ? ['0%', '-50%'] : ['-50%', '0%']
        }}
        transition={{
          x: {
            repeat: Infinity,
            repeatType: 'loop',
            duration: 100 / speed,
            ease: 'linear'
          }
        }}
        whileHover={pauseOnHover ? { animationPlayState: 'paused' } : undefined}
        style={{ willChange: 'transform' }}
      >
        <div className="flex items-center gap-8 px-4">
          {children}
        </div>
        <div className="flex items-center gap-8 px-4">
          {children}
        </div>
      </motion.div>
    </div>
  );
};
