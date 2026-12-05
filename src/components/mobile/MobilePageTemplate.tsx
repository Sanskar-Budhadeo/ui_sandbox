import React from 'react';
import { motion, type Variants } from 'framer-motion';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface MobilePageTemplateProps {
  children: React.ReactNode;
  loading?: boolean;
  stickyHeader?: React.ReactNode;
  className?: string;
  noPadding?: boolean;
  animateContent?: boolean;
  /** If provided, shows a sticky header with title, back button, and optional action. */
  title?: string;
  subtitle?: string;
  /** Show back button. Defaults to true when `title` is provided. */
  showBack?: boolean;
  /** Custom back handler. Defaults to navigate(-1). */
  onBack?: () => void;
  /** Action node rendered on the right side of the title bar (e.g., icon button). */
  action?: React.ReactNode;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      when: "beforeChildren",
      staggerChildren: 0.05
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: "easeOut" }
  }
};

export const MobilePageTemplate: React.FC<MobilePageTemplateProps> = ({
  children,
  loading = false,
  stickyHeader,
  className,
  noPadding = false,
  animateContent = true,
  title,
  subtitle,
  showBack,
  onBack,
  action,
}) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  const showTitleBar = !!title;
  const shouldShowBack = showBack ?? !!title;

  const titleBar = showTitleBar ? (
    <div
      className="flex items-center gap-2 px-3 py-2.5 min-h-[56px]"
    >
      {shouldShowBack && (
        <button
          onClick={onBack ?? (() => navigate(-1))}
          aria-label="Back"
          className="w-10 h-10 rounded-full flex items-center justify-center text-foreground active:scale-95 active:bg-muted transition-all -ml-1"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-base font-semibold text-foreground truncate leading-tight">{title}</h1>
        {subtitle && (
          <p className="text-xs text-muted-foreground truncate leading-tight">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  ) : null;

  const content = animateContent ? (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="space-y-4"
    >
      {React.Children.map(children, (child, index) => (
        <motion.div key={index} variants={itemVariants}>
          {child}
        </motion.div>
      ))}
    </motion.div>
  ) : (
    <div className="space-y-4">{children}</div>
  );

  return (
    <div
      className={cn("min-h-screen", className)}
      style={{
        background:
          'radial-gradient(ellipse 80% 50% at 50% -10%, hsl(var(--ld-accent-tint) / 0.6) 0%, hsl(var(--background)) 60%)',
      }}
    >
      {(titleBar || stickyHeader) && (
        <div
          className="sticky top-0 z-nav bg-background/85 backdrop-blur-md border-b"
          style={{
            borderColor: 'hsl(var(--ld-accent-border) / 0.5)',
            paddingTop: 'env(safe-area-inset-top)',
          }}
        >
          {titleBar}
          {stickyHeader}
        </div>
      )}
      <div className={cn(
        "pb-24",
        !noPadding && "px-4 py-4"
      )}>
        {content}
      </div>
    </div>
  );
};

// Loading skeleton component for consistent loading states
export const MobilePageSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3 px-4 py-4">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="bg-card border border-border rounded-xl p-4 animate-pulse">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-muted rounded-lg" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-muted rounded w-2/3" />
            <div className="h-3 bg-muted rounded w-1/3" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export default MobilePageTemplate;
