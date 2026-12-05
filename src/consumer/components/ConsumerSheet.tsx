import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

/**
 * ConsumerSheet — unified responsive modal for the consumer app.
 *
 * On mobile (<768px) renders a bottom sheet with sticky header,
 * scrollable body, sticky footer + iOS safe-area padding, and 44px tap targets.
 * On desktop renders the standard centered Radix Dialog.
 */
export interface ConsumerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Disables backdrop close + close button (e.g. while submitting). */
  dismissible?: boolean;
  /** Desktop max-width class. Defaults to `sm:max-w-md`. */
  desktopMaxWidth?: string;
  /** Removes default body padding (use for media-only previews). */
  bodyClassName?: string;
  className?: string;
}

export const ConsumerSheet: React.FC<ConsumerSheetProps> = ({
  open,
  onOpenChange,
  title,
  description,
  icon,
  children,
  footer,
  dismissible = true,
  desktopMaxWidth = 'sm:max-w-md',
  bodyClassName,
  className,
}) => {
  const isMobile = useIsMobile();

  const handleClose = () => {
    if (dismissible) onOpenChange(false);
  };

  if (!isMobile) {
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (!o && !dismissible) return;
          onOpenChange(o);
        }}
      >
          <DialogContent className={cn(desktopMaxWidth, 'max-h-[90dvh] overflow-hidden rounded-2xl flex flex-col', className)}>
          {(title || description) && (
            <DialogHeader>
              {title && (
                <DialogTitle className="flex items-center gap-2">
                  {icon}
                  {title}
                </DialogTitle>
              )}
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>
          )}
          <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4', bodyClassName)}>{children}</div>
          {footer && <DialogFooter className="gap-2">{footer}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-sheet"
            onClick={handleClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            role="dialog"
            aria-modal="true"
            className={cn(
              'fixed bottom-0 left-0 right-0 z-sheet bg-card rounded-t-3xl shadow-2xl flex flex-col',
              className
            )}
            style={{ maxHeight: '90dvh' }}
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            </div>

            {(title || description) && (
              <div className="flex items-start justify-between gap-3 px-4 pb-3 border-b border-border shrink-0">
                <div className="flex-1 min-w-0">
                  {title && (
                    <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                      {icon}
                      <span className="truncate">{title}</span>
                    </h2>
                  )}
                  {description && (
                    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                  )}
                </div>
                {dismissible && (
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close"
                    className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center hover:bg-muted active:bg-muted touch-manipulation shrink-0"
                  >
                    <X className="h-5 w-5 text-muted-foreground" />
                  </button>
                )}
              </div>
            )}

            <div
              className={cn(
                'flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4',
                bodyClassName
              )}
            >
              {children}
            </div>

            {footer && (
              <div
                className="border-t border-border bg-card px-4 pt-3 shrink-0"
                style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
              >
                <div className="flex flex-col-reverse sm:flex-row gap-2 [&>button]:flex-1 [&>button]:h-11">
                  {footer}
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ConsumerSheet;
