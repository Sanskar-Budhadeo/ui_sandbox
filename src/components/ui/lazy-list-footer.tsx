import { Button } from '@/components/ui/button';

interface Props {
  hasMore: boolean;
  shown: number;
  total: number;
  onMore: () => void;
  sentinelRef: (node: HTMLElement | null) => void;
}

/** Footer for lazy lists: auto-loads on scroll, with a tap fallback. */
export const LazyListFooter = ({ hasMore, shown, total, onMore, sentinelRef }: Props) => {
  if (total === 0) return null;
  return (
    <div ref={sentinelRef} className="flex flex-col items-center gap-2 py-3">
      <span className="text-body-xs text-muted-foreground">
        Showing {Math.min(shown, total)} of {total}
      </span>
      {hasMore && (
        <Button variant="outline" size="sm" onClick={onMore}>
          Show more
        </Button>
      )}
    </div>
  );
};
