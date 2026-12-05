import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  /** Screen name. Rendered as a visually hidden <h1> — the visible title lives in the portal top bar. */
  title: string;
  /** Optional short description shown under the top bar. */
  description?: ReactNode;
  /** Optional action buttons aligned to the right. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Shared page header for every portal screen (clinic admin, doctor, staff, consumer).
 *
 * The portal shells already render the screen name in the single fixed top bar, so
 * pages must NOT print their own visible title — that is what caused doubled titles.
 * This component keeps the accessible/SEO heading (screen-reader only) and renders
 * just the description and action row.
 */
export const PageHeader = ({ title, description, actions, className }: PageHeaderProps) => (
  <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
    <div className="min-w-0">
      <h1 className="sr-only">{title}</h1>
      {description ? (
        <p className="text-sm text-muted-foreground">{description}</p>
      ) : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
  </div>
);

export default PageHeader;
