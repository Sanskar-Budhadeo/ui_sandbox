import React from 'react';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface PremiumGreetingBannerProps {
  userName?: string;
  subtitle?: string;
  stats?: { label: string; value: string | number; color?: string }[];
  children?: React.ReactNode;
  /** Show the full name (e.g. a clinic name) instead of the first word only. */
  fullName?: boolean;
}

export const PremiumGreetingBanner: React.FC<PremiumGreetingBannerProps> = ({
  userName = 'Doctor',
  subtitle,
  stats = [],
  children,
  fullName = false,
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-2xl gradient-mesh-bg border border-border/40"
    >
      <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-36 h-36 rounded-full bg-scoring-excellent/8 blur-3xl pointer-events-none" />

      <div className="relative px-6 py-5 flex items-center gap-5">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 200 }}
        >
          <Avatar className="h-14 w-14 border-2 border-primary/20 shadow-lg">
            <AvatarFallback className="bg-gradient-to-br from-primary to-primary/70 text-primary-foreground font-bold text-lg">
              {initials}
            </AvatarFallback>
          </Avatar>
        </motion.div>

        <div className="flex-1 min-w-0">
          <motion.h2
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="text-xl font-bold text-foreground leading-tight"
          >
            {getGreeting()}, {fullName ? userName : userName.split(' ')[0]}
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-sm text-muted-foreground mt-0.5"
          >
            {subtitle || new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </motion.p>
        </div>

        {stats.length > 0 && (
          <div className="hidden md:flex items-center gap-3">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
                className="px-4 py-2 rounded-xl bg-card/80 backdrop-blur-sm border border-border/40 text-center"
              >
                <div className={`text-lg font-bold tabular-nums ${stat.color || 'text-foreground'}`}>
                  {stat.value}
                </div>
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {children && (
          <div className="hidden md:flex items-center">
            {children}
          </div>
        )}
      </div>
    </motion.div>
  );
};
