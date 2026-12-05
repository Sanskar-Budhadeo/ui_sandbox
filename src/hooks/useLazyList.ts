import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shows a list a page at a time and loads the next page automatically when
 * the user scrolls near the end (phone & tablet friendly lazy loading).
 */
export function useLazyList<T>(items: T[], pageSize = 10) {
  const [count, setCount] = useState(pageSize);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => setCount(pageSize), [items.length, pageSize]);

  const hasMore = count < items.length;
  const loadMore = useCallback(() => setCount(c => c + pageSize), [pageSize]);

  const sentinelRef = useCallback(
    (node: HTMLElement | null) => {
      observerRef.current?.disconnect();
      if (!node || !hasMore) return;
      observerRef.current = new IntersectionObserver(
        entries => entries[0]?.isIntersecting && loadMore(),
        { rootMargin: '200px' },
      );
      observerRef.current.observe(node);
    },
    [hasMore, loadMore],
  );

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return { visible: items.slice(0, count), hasMore, loadMore, sentinelRef, total: items.length };
}
