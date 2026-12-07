import React, { useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

export const QueueView: React.FC = () => {
  const {
    allTracks,
    currentTrack,
    queueIds,
    recentlyPlayedIds,
    playTrack,
    moveQueueItem,
    reorderQueue,
    removeFromQueue,
    clearQueue,
    saveQueueAsPlaylist,
    navigate,
  } = useLoka();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const trackById = useMemo(
    () => new Map(allTracks.map((t) => [t.id, t])),
    [allTracks]
  );

  const nextTracks = useMemo(
    () =>
      queueIds
        .map((id, idx) => ({
          queueIdx: idx,
          track: trackById.get(id),
        }))
        .filter((item): item is { queueIdx: number; track: NonNullable<typeof item.track> } =>
          Boolean(item.track)
        ),
    [queueIds, trackById]
  );

  const recentTracks = useMemo(
    () =>
      recentlyPlayedIds
        .map((id) => trackById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [recentlyPlayedIds, trackById]
  );

  const nextPagination = useLazyPagination(nextTracks, {
    initialSize: 25,
    pageSize: 25,
  });

  const recentPagination = useLazyPagination(recentTracks, {
    initialSize: 20,
    pageSize: 20,
  });

  const handleSaveQueue = () => {
    const created = saveQueueAsPlaylist();
    if (created) {
      navigate('playlist', { id: created.id });
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto w-full flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
            Smart Play Queue
          </h1>
          <p className="font-caption text-[13px] text-text-secondary">
            Drag and drop tracks to reorder upcoming songs or save your queue as a local playlist.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveQueue}
            className="px-4 py-2 rounded-full bg-brand-primary/15 border border-brand-primary/40 text-brand-primary hover:bg-brand-primary hover:text-on-brand-primary font-label text-[13px] font-semibold min-h-[42px] inline-flex items-center gap-1.5 transition-colors"
          >
            <MaterialIcon name="playlist_add" className="text-[18px]" />
            <span>Save Queue as Playlist</span>
          </button>
          <button
            type="button"
            onClick={clearQueue}
            disabled={queueIds.length === 0}
            className="px-4 py-2 rounded-full bg-elevated/70 border border-white/10 text-text-secondary hover:text-text-primary font-label text-[13px] font-semibold min-h-[42px] disabled:opacity-40 transition-colors"
          >
            Clear queue
          </button>
        </div>
      </header>

      {/* Now Playing */}
      <section className="flex flex-col gap-3">
        <h2 className="font-label text-[14px] font-semibold text-text-secondary uppercase tracking-wider">
          Now Playing
        </h2>
        <div className="rounded-2xl bg-brand-primary/15 border border-brand-primary/40 p-3 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 overflow-hidden">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden">
            <MaterialIcon name="equalizer" className="text-[20px] text-brand-primary shrink-0" />
            <ArtworkImg
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-12 h-12 rounded-md object-cover shrink-0"
            />
            <div className="min-w-0 flex-1 overflow-hidden">
              <button
                type="button"
                onClick={() => navigate('now-playing')}
                title={currentTrack.title}
                className="font-title text-[16px] font-semibold text-brand-primary truncate block w-full text-left"
              >
                {currentTrack.title}
              </button>
              <button
                type="button"
                onClick={() => navigate('artist', { id: currentTrack.artistId })}
                title={currentTrack.artistName}
                className="font-caption text-[13px] text-text-secondary hover:text-text-primary truncate block w-full text-left"
              >
                {currentTrack.artistName}
              </button>
            </div>
          </div>
          <span className="font-caption text-[13px] text-text-secondary tabular-nums shrink-0">
            {formatTime(currentTrack.durationSec)}
          </span>
        </div>
      </section>

      {/* Next Up (Drag & Drop Reorderable + Lazy Loaded) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-label text-[14px] font-semibold text-text-secondary uppercase tracking-wider tabular-nums">
            Next Up ({nextTracks.length})
          </h2>
          {nextTracks.length > 1 && (
            <span className="font-caption text-[12px] text-text-muted">
              Drag handle or use arrows to reorder
            </span>
          )}
        </div>
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
          {nextTracks.length === 0 ? (
            <div className="p-6 text-center text-text-secondary font-body text-[15px]">
              Your upcoming queue is empty. Add songs or tap &ldquo;Play Next&rdquo; from Home, Search, or Playlists.
            </div>
          ) : (
            <>
              <div className="divide-y divide-border-subtle">
                {nextPagination.visibleItems.map(({ queueIdx, track }) => (
                  <div
                    key={`${track.id}-${queueIdx}`}
                    draggable
                    onDragStart={() => setDragIdx(queueIdx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (overIdx !== queueIdx) setOverIdx(queueIdx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIdx !== null && dragIdx !== queueIdx) {
                        reorderQueue(dragIdx, queueIdx);
                      }
                      setDragIdx(null);
                      setOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragIdx(null);
                      setOverIdx(null);
                    }}
                    className={`flex items-center justify-between gap-2 sm:gap-4 p-3 sm:p-4 transition-colors overflow-hidden ${
                      overIdx === queueIdx && dragIdx !== queueIdx
                        ? 'bg-brand-primary/15 border-t-2 border-brand-primary'
                        : 'hover:bg-elevated/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
                      <span
                        className="text-text-muted hover:text-text-primary cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder"
                      >
                        <MaterialIcon name="drag_indicator" className="text-[19px]" />
                      </span>
                      <div className="flex flex-col shrink-0">
                        <button
                          type="button"
                          onClick={() => moveQueueItem(queueIdx, 'up')}
                          disabled={queueIdx === 0}
                          aria-label={`Move ${track.title} up`}
                          className="text-text-secondary hover:text-text-primary disabled:opacity-25 leading-none"
                        >
                          <MaterialIcon name="keyboard_arrow_up" className="text-[18px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQueueItem(queueIdx, 'down')}
                          disabled={queueIdx === nextTracks.length - 1}
                          aria-label={`Move ${track.title} down`}
                          className="text-text-secondary hover:text-text-primary disabled:opacity-25 leading-none"
                        >
                          <MaterialIcon name="keyboard_arrow_down" className="text-[18px]" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => playTrack(track.id)}
                        className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden text-left"
                      >
                        <ArtworkImg
                          src={track.coverUrl}
                          alt={track.title}
                          className="w-12 h-12 rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <p
                            title={track.title}
                            className="font-title text-[16px] font-semibold text-text-primary hover:text-brand-primary truncate"
                          >
                            {track.title}
                          </p>
                          <p
                            title={track.artistName}
                            className="font-caption text-[13px] text-text-secondary truncate"
                          >
                            {track.artistName}
                          </p>
                        </div>
                      </button>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-caption text-[13px] text-text-secondary tabular-nums">
                        {formatTime(track.durationSec)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromQueue(queueIdx)}
                        aria-label="Remove from queue"
                        className="text-text-secondary hover:text-error p-1.5 rounded-full transition-colors"
                      >
                        <MaterialIcon name="close" className="text-[18px]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={nextPagination.visibleCount}
                totalCount={nextPagination.totalCount}
                hasMore={nextPagination.hasMore}
                pageSize={nextPagination.pageSize}
                itemLabel="queued songs"
                onLoadMore={nextPagination.loadMore}
                sentinelRef={nextPagination.sentinelRef}
              />
            </>
          )}
        </div>
      </section>

      {/* Recently Played History (Up to 50 tracks #20) */}
      <section className="flex flex-col gap-3">
        <h2 className="font-label text-[14px] font-semibold text-text-secondary uppercase tracking-wider tabular-nums">
          Recently Played History ({recentTracks.length})
        </h2>
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
          {recentTracks.length === 0 ? (
            <div className="p-6 text-center text-text-secondary font-body text-[15px]">
              No listening history yet. Play any song to build your recent history.
            </div>
          ) : (
            <>
              <div className="divide-y divide-border-subtle">
                {recentPagination.visibleItems.map((track) => (
                  <div
                    key={`recent-${track.id}`}
                    className="flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 hover:bg-elevated/50 transition-colors overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => playTrack(track.id)}
                      className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden text-left"
                    >
                      <ArtworkImg
                        src={track.coverUrl}
                        alt={track.title}
                        className="w-12 h-12 rounded-md object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <p
                          title={track.title}
                          className="font-title text-[16px] font-semibold text-text-primary hover:text-brand-primary truncate"
                        >
                          {track.title}
                        </p>
                        <p
                          title={`${track.artistName} · ${track.albumTitle}`}
                          className="font-caption text-[13px] text-text-secondary truncate"
                        >
                          {track.artistName} · {track.albumTitle}
                        </p>
                      </div>
                    </button>
                    <span className="font-caption text-[13px] text-text-secondary tabular-nums shrink-0">
                      {formatTime(track.durationSec)}
                    </span>
                  </div>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={recentPagination.visibleCount}
                totalCount={recentPagination.totalCount}
                hasMore={recentPagination.hasMore}
                pageSize={recentPagination.pageSize}
                itemLabel="recent songs"
                onLoadMore={recentPagination.loadMore}
                sentinelRef={recentPagination.sentinelRef}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
};
