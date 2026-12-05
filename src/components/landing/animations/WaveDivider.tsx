import { motion } from 'framer-motion';

interface WaveDividerProps {
  className?: string;
  flip?: boolean;
  color?: string;
  animated?: boolean;
}

export const WaveDivider = ({ 
  className = '',
  flip = false,
  color = 'hsl(var(--background))',
  animated = true
}: WaveDividerProps) => {
  return (
    <div 
      className={`w-full overflow-hidden leading-none ${flip ? 'rotate-180' : ''} ${className}`}
      style={{ marginTop: '-1px', marginBottom: '-1px' }}
    >
      <svg
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        className="w-full h-16 md:h-24"
        fill={color}
      >
        {animated ? (
          <motion.path
            d="M0,60 C150,120 350,0 600,60 C850,120 1050,0 1200,60 L1200,120 L0,120 Z"
            initial={{ d: "M0,60 C150,120 350,0 600,60 C850,120 1050,0 1200,60 L1200,120 L0,120 Z" }}
            animate={{
              d: [
                "M0,60 C150,120 350,0 600,60 C850,120 1050,0 1200,60 L1200,120 L0,120 Z",
                "M0,80 C150,20 350,100 600,40 C850,0 1050,100 1200,80 L1200,120 L0,120 Z",
                "M0,60 C150,120 350,0 600,60 C850,120 1050,0 1200,60 L1200,120 L0,120 Z"
              ]
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        ) : (
          <path d="M0,60 C150,120 350,0 600,60 C850,120 1050,0 1200,60 L1200,120 L0,120 Z" />
        )}
      </svg>
    </div>
  );
};
