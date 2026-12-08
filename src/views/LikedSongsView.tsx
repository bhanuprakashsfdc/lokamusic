import React, { useMemo } from 'react';
import { useLoka } from '../context/LokaContext';
import { USER_PROFILE } from '../data/catalog';
import { MaterialIcon } from '../components/MaterialIcon';
import { TrackRow } from '../components/TrackRow';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

export const LikedSongsView: React.FC = () => {
  const { allTracks, likedTrackIds, playList, navigate } = useLoka();

  const trackById = useMemo(
    () => new Map(allTracks.map((t) => [t.id, t])),
    [allTracks]
  );

  const likedTracks = useMemo(
    () =>
      likedTrackIds
        .map((id) => trackById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [likedTrackIds, trackById]
  );

  const queueIds = useMemo(() => likedTracks.map((t) => t.id), [likedTracks]);

  const pagination = useLazyPagination(likedTracks, {
    initialSize: 25,
    pageSize: 25,
  });

  const totalMin = useMemo(
    () => Math.round(likedTracks.reduce((acc, t) => acc + t.durationSec, 0) / 60),
    [likedTracks]
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="rounded-2xl bg-gradient-to-br from-brand-primary/25 via-surface to-surface border border-white/10 p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-end gap-6">
        <div className="w-36 h-36 lg:w-40 lg:h-40 rounded-2xl bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0 shadow-2xl">
          <MaterialIcon name="favorite" filled className="text-[64px]" />
        </div>
        <div className="flex flex-col gap-2 flex-1 min-w-0 w-full">
          <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest">
            Personal Collection
          </span>
          <h1 className="font-display text-[32px] lg:text-[56px] leading-tight font-extrabold text-text-primary break-words">
            Liked Songs
          </h1>
          <p className="font-body text-[15px] text-text-secondary tabular-nums break-words">
            {USER_PROFILE.name} · {likedTracks.length} songs · {totalMin} min
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => playList(queueIds, false)}
              disabled={likedTracks.length === 0}
              className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play All</span>
            </button>
            <button
              type="button"
              onClick={() => playList(queueIds, true)}
              disabled={likedTracks.length === 0}
              className="px-6 py-3 rounded-full bg-elevated/70 border border-white/10 hover:bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="shuffle" className="text-[20px]" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </header>

      {/* Track List */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
        {likedTracks.length === 0 ? (
          <div className="p-8 flex flex-col items-center gap-3 text-center">
            <MaterialIcon name="favorite_border" className="text-[36px] text-text-secondary" />
            <p className="font-body text-[15px] text-text-secondary">
              No liked songs yet. Tap the heart icon on any track to save it here.
            </p>
            <button
              type="button"
              onClick={() => navigate('explore')}
              className="px-5 py-2.5 rounded-full bg-brand-primary text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
            >
              Discover Music
            </button>
          </div>
        ) : (
          <>
            <div className="divide-y divide-border-subtle">
              {pagination.visibleItems.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  queueContext={queueIds}
                />
              ))}
            </div>
            <LazyLoadFooter
              visibleCount={pagination.visibleCount}
              totalCount={pagination.totalCount}
              hasMore={pagination.hasMore}
              pageSize={pagination.pageSize}
              itemLabel="liked songs"
              onLoadMore={pagination.loadMore}
              sentinelRef={pagination.sentinelRef}
            />
          </>
        )}
      </section>
    </div>
  );
};
