import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface UseLazyPaginationOptions {
  initialSize?: number;
  pageSize?: number;
  resetKey?: string | number;
}

/**
 * Lightweight client-side pagination with automatic IntersectionObserver infinite lazy loading.
 * Keeps DOM size tiny even for 2,500+ track playlists while letting users scroll effortlessly.
 */
export function useLazyPagination<T>(
  items: T[],
  options?: UseLazyPaginationOptions
) {
  const initialSize = options?.initialSize ?? 25;
  const pageSize = options?.pageSize ?? 25;
  const resetKey = options?.resetKey;

  const [visibleCount, setVisibleCount] = useState<number>(initialSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(initialSize);
  }, [initialSize, resetKey]);

  const totalCount = items.length;
  const clampedCount = Math.min(visibleCount, totalCount);
  const hasMore = clampedCount < totalCount;

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + pageSize, totalCount));
  }, [pageSize, totalCount]);

  useEffect(() => {
    if (!hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: '280px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore, clampedCount]);

  const visibleItems = useMemo(
    () => items.slice(0, clampedCount),
    [clampedCount, items]
  );

  return {
    visibleItems,
    visibleCount: clampedCount,
    totalCount,
    hasMore,
    loadMore,
    pageSize,
    sentinelRef,
  };
}

interface LazyLoadFooterProps {
  visibleCount: number;
  totalCount: number;
  hasMore: boolean;
  pageSize?: number;
  itemLabel?: string;
  onLoadMore: () => void;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
}

export const LazyLoadFooter: React.FC<LazyLoadFooterProps> = ({
  visibleCount,
  totalCount,
  hasMore,
  pageSize = 25,
  itemLabel = 'songs',
  onLoadMore,
  sentinelRef,
}) => {
  if (totalCount === 0) return null;

  const remaining = Math.max(0, totalCount - visibleCount);
  const nextChunk = Math.min(pageSize, remaining);

  return (
    <div
      ref={sentinelRef}
      className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-4 border-t border-border-subtle/70"
    >
      <p className="font-caption text-[13px] text-text-secondary tabular-nums">
        Showing {visibleCount} of {totalCount} {itemLabel}
      </p>

      {hasMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap"
        >
          <MaterialIcon name="expand_more" className="text-[18px] text-brand-primary" />
          <span>
            Load {nextChunk} more ({remaining} left)
          </span>
        </button>
      ) : (
        totalCount > pageSize && (
          <span className="font-caption text-[12px] text-text-muted">
            All {totalCount} {itemLabel} loaded
          </span>
        )
      )}
    </div>
  );
};
