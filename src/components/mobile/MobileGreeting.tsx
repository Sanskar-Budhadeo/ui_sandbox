import React from 'react';
import { motion } from 'framer-motion';
import { Sun, Moon, CloudSun, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileGreetingProps {
  name: string;
  subtitle?: string;
  className?: string;
}

const getGreetingData = () => {
  const hour = new Date().getHours();
  if (hour < 12) {
    return {
      greeting: 'Good morning',
      icon: <Sun className="h-5 w-5" style={{ color: 'hsl(var(--ld-accent-soft))' }} />,
      emoji: '☀️',
    };
  }
  if (hour < 17) {
    return {
      greeting: 'Good afternoon',
      icon: <CloudSun className="h-5 w-5" style={{ color: 'hsl(var(--ld-accent-soft))' }} />,
      emoji: '🌤️',
    };
  }
  return {
    greeting: 'Good evening',
    icon: <Moon className="h-5 w-5" style={{ color: 'hsl(var(--ld-accent-soft))' }} />,
    emoji: '🌙',
  };
};

export const MobileGreeting: React.FC<MobileGreetingProps> = ({
  name,
  subtitle = "Ready to check your health today?",
  className
}) => {
  const { greeting, emoji } = getGreetingData();

  // Format name - first name only, properly capitalized
  const formattedName = name.split(' ')[0].charAt(0).toUpperCase() +
    name.split(' ')[0].slice(1).toLowerCase();

  return (
    <motion.div
      className={cn(
        "relative overflow-hidden rounded-2xl p-4 border",
        className
      )}
      style={{
        background:
          'radial-gradient(ellipse at top right, hsl(var(--ld-accent-tint)) 0%, hsl(var(--background)) 60%)',
        borderColor: 'hsl(var(--ld-accent-border) / 0.6)',
      }}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div
        className="pointer-events-none absolute -top-8 -right-8 w-32 h-32 rounded-full blur-3xl opacity-50"
        style={{ background: 'hsl(var(--ld-accent-soft) / 0.25)' }}
      />
      <div className="relative flex items-start justify-between">
        <div className="space-y-1">
          <motion.h1
            className="text-xl font-bold text-foreground"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            {greeting}, {formattedName} {emoji}
          </motion.h1>
          <motion.p
            className="text-sm text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            {subtitle}
          </motion.p>
        </div>

        <motion.div
          className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm"
          style={{
            background: 'linear-gradient(135deg, hsl(var(--ld-accent)) 0%, hsl(var(--ld-accent-soft)) 100%)',
          }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: 'spring' }}
        >
          <Sparkles className="h-5 w-5 text-white" />
        </motion.div>
      </div>
    </motion.div>
  );
};

export default MobileGreeting;
