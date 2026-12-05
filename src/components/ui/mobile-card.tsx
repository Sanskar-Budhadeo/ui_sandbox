import * as React from "react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

interface MobileCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'interactive' | 'highlight' | 'glass' | 'gradient'
  noPadding?: boolean
  animate?: boolean
}

const MobileCard = React.forwardRef<HTMLDivElement, MobileCardProps>(
  ({ className, variant = 'default', noPadding = false, animate = false, children, ...props }, ref) => {
    const baseClasses = cn(
      "rounded-2xl transition-all duration-200",
      !noPadding && "p-4",
      variant === 'default' && "bg-card border border-border shadow-[0_2px_8px_-4px_rgba(0,0,0,0.06)]",
      variant === 'interactive' && "bg-card border border-border shadow-[0_2px_8px_-4px_rgba(0,0,0,0.06)] active:scale-[0.98] cursor-pointer hover:shadow-[0_4px_16px_-6px_hsl(var(--ld-accent-soft)/0.15)] hover:border-[hsl(var(--ld-accent-border))]",
      variant === 'highlight' && "bg-[hsl(var(--ld-accent-tint))] border border-[hsl(var(--ld-accent-border))] shadow-[0_2px_8px_-4px_rgba(0,0,0,0.06)]",
      variant === 'glass' && "bg-white/70 backdrop-blur-xl border border-white/30 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.08)]",
      variant === 'gradient' && "bg-gradient-to-br from-card via-card to-[hsl(var(--ld-accent-tint)/0.4)] border border-border shadow-[0_2px_8px_-4px_rgba(0,0,0,0.06)]",
      className
    )

    if (animate) {
      return (
        <motion.div
          ref={ref as any}
          className={baseClasses}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          {...props as any}
        >
          {children}
        </motion.div>
      )
    }

    return (
      <div
        ref={ref}
        className={baseClasses}
        {...props}
      >
        {children}
      </div>
    )
  }
)
MobileCard.displayName = "MobileCard"

interface MobileCardRowProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode
  iconBg?: string
  label: string
  value?: React.ReactNode
  description?: string
  chevron?: boolean
}

const MobileCardRow = React.forwardRef<HTMLDivElement, MobileCardRowProps>(
  ({ className, icon, iconBg = "bg-muted/50", label, value, description, chevron = false, onClick, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "flex items-center gap-3 py-3.5 min-h-[52px]",
          onClick && "cursor-pointer active:bg-muted/30 -mx-4 px-4 transition-colors rounded-xl",
          className
        )}
        onClick={onClick}
        {...props}
      >
        {icon && (
          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", iconBg)}>
            {icon}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">{label}</p>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
        {value && (
          <div className="text-sm text-muted-foreground shrink-0">{value}</div>
        )}
        {chevron && (
          <svg 
            className="w-4 h-4 text-muted-foreground/50 shrink-0" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        )}
      </div>
    )
  }
)
MobileCardRow.displayName = "MobileCardRow"

interface MobileListProps extends React.HTMLAttributes<HTMLDivElement> {
  divided?: boolean
}

const MobileList = React.forwardRef<HTMLDivElement, MobileListProps>(
  ({ className, divided = true, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          divided && "[&>*:not(:last-child)]:border-b [&>*:not(:last-child)]:border-border/30",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
MobileList.displayName = "MobileList"

interface MobileEmptyStateProps {
  icon: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}

const MobileEmptyState: React.FC<MobileEmptyStateProps> = ({
  icon,
  title,
  description,
  action
}) => {
  return (
    <motion.div 
      className="flex flex-col items-center justify-center py-16 px-6 text-center"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <motion.div 
        className="w-20 h-20 rounded-3xl bg-gradient-to-br from-muted/80 to-muted/40 flex items-center justify-center mb-5 shadow-inner"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.1, type: 'spring' }}
      >
        {React.cloneElement(icon as React.ReactElement, {
          className: "w-9 h-9 text-muted-foreground/70"
        })}
      </motion.div>
      <h3 className="text-lg font-semibold text-foreground mb-1.5">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground mb-5 max-w-[280px] leading-relaxed">{description}</p>
      )}
      {action}
    </motion.div>
  )
}

interface MobileSectionHeaderProps {
  title: string
  action?: React.ReactNode
  className?: string
}

const MobileSectionHeader: React.FC<MobileSectionHeaderProps> = ({
  title,
  action,
  className
}) => {
  return (
    <div className={cn("flex items-center justify-between py-3", className)}>
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{title}</h2>
      {action}
    </div>
  )
}

// New: Stats Card for dashboard
interface MobileStatsCardProps {
  label: string
  value: string | number
  icon?: React.ReactNode
  trend?: 'up' | 'down' | 'neutral'
  trendValue?: string
  className?: string
}

const MobileStatsCard: React.FC<MobileStatsCardProps> = ({
  label,
  value,
  icon,
  trend,
  trendValue,
  className
}) => {
  return (
    <motion.div 
      className={cn(
        "bg-card rounded-2xl p-4 border border-border/40 shadow-sm",
        className
      )}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-start justify-between mb-2">
        <p className="text-xs text-muted-foreground font-medium">{label}</p>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            {icon}
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-foreground">{value}</p>
      {trend && trendValue && (
        <p className={cn(
          "text-xs font-medium mt-1",
          trend === 'up' && "text-scoring-excellent",
          trend === 'down' && "text-scoring-poor",
          trend === 'neutral' && "text-muted-foreground"
        )}>
          {trend === 'up' && '↑'} {trend === 'down' && '↓'} {trendValue}
        </p>
      )}
    </motion.div>
  )
}

export { 
  MobileCard, 
  MobileCardRow, 
  MobileList, 
  MobileEmptyState,
  MobileSectionHeader,
  MobileStatsCard
}
