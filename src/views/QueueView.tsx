import React from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

export const QueueView: React.FC = () => {
  const {
    allTracks,
    currentTrack,
    queueIds,
    recentlyPlayedIds,
    playTrack,
    moveQueueItem,
    removeFromQueue,
    clearQueue,
    navigate,
  } = useLoka();

  const nextTracks = queueIds
    .map((id, idx) => ({
      queueIdx: idx,
      track: allTracks.find((t) => t.id === id),
    }))
    .filter((item): item is { queueIdx: number; track: NonNullable<typeof item.track> } =>
      Boolean(item.track)
    );

  const recentTracks = recentlyPlayedIds
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div className="max-w-[1040px] mx-auto w-full flex flex-col gap-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
          Play Queue
        </h1>
        <button
          type="button"
          onClick={clearQueue}
          disabled={queueIds.length === 0}
          className="px-4 py-2 rounded-full bg-elevated/70 border border-white/10 text-text-secondary hover:text-text-primary font-label text-[14px] font-semibold min-h-[44px] disabled:opacity-40 transition-colors"
        >
          Clear queue
        </button>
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

      {/* Next Up */}
      <section className="flex flex-col gap-3">
        <h2 className="font-label text-[14px] font-semibold text-text-secondary uppercase tracking-wider">
          Next Up
        </h2>
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle">
          {nextTracks.length === 0 ? (
            <div className="p-6 text-center text-text-secondary font-body text-[15px]">
              Your upcoming queue is empty. Add songs from Home, Search, or Playlists.
            </div>
          ) : (
            nextTracks.map(({ queueIdx, track }) => (
              <div
                key={`${track.id}-${queueIdx}`}
                className="flex items-center justify-between gap-2 sm:gap-4 p-3 sm:p-4 hover:bg-elevated/50 transition-colors overflow-hidden"
              >
                <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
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
            ))
          )}
        </div>
      </section>

      {/* Recently Played */}
      <section className="flex flex-col gap-3">
        <h2 className="font-label text-[14px] font-semibold text-text-secondary uppercase tracking-wider">
          Recently Played
        </h2>
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle">
          {recentTracks.map((track) => (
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
      </section>
    </div>
  );
};
