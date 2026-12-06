import React from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

export const RightNowPlayingPanel: React.FC = () => {
  const {
    allTracks,
    currentTrack,
    likedTrackIds,
    toggleLikeTrack,
    queueIds,
    playTrack,
    navigate,
  } = useLoka();

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const nextTracks = queueIds
    .slice(0, 3)
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <aside className="hidden xl:flex flex-col w-80 shrink-0 p-4 min-h-screen">
      <div className="sticky top-4 rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="font-label text-[14px] font-semibold text-text-primary">
            Now Playing
          </span>
          <button
            type="button"
            onClick={() => navigate('now-playing')}
            aria-label="Expand now playing"
            className="text-text-secondary hover:text-text-primary p-1 rounded-lg transition-colors"
          >
            <MaterialIcon name="open_in_full" className="text-[20px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('now-playing')}
          className="block w-full text-left group"
        >
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-full aspect-square rounded-xl object-cover border border-white/10 group-hover:brightness-105 transition"
          />
        </button>

        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => navigate('album', { id: currentTrack.albumId })}
              title={currentTrack.title}
              className="font-headline text-[19px] font-semibold leading-[25px] text-text-primary hover:text-brand-primary line-clamp-2 break-words text-left w-full"
            >
              {currentTrack.title}
            </button>
            <button
              type="button"
              onClick={() => navigate('artist', { id: currentTrack.artistId })}
              title={currentTrack.artistName}
              className="font-body text-[14px] text-text-secondary hover:text-brand-primary truncate block text-left w-full mt-0.5"
            >
              {currentTrack.artistName}
            </button>
          </div>
          <button
            type="button"
            onClick={() => toggleLikeTrack(currentTrack.id)}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            className={`shrink-0 p-1.5 rounded-full transition-colors ${
              isLiked ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <MaterialIcon name="favorite" filled={isLiked} className="text-[22px]" />
          </button>
        </div>

        {/* Next in Queue */}
        <div className="pt-4 border-t border-border-subtle flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-[14px] font-semibold text-text-primary">
              Next in Queue
            </span>
            <button
              type="button"
              onClick={() => navigate('queue')}
              className="font-caption text-[13px] font-medium text-brand-primary hover:underline"
            >
              Open queue
            </button>
          </div>

          {nextTracks.length === 0 ? (
            <p className="font-caption text-[13px] text-text-secondary py-2">
              Queue is empty. Pick a track to play next.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {nextTracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => playTrack(t.id)}
                  title={`${t.title} — ${t.artistName}`}
                  className="w-full min-w-0 overflow-hidden flex items-center gap-2 p-2 rounded-lg bg-surface/60 hover:bg-surface border border-transparent hover:border-white/10 transition-colors text-left"
                >
                  <ArtworkImg
                    src={t.coverUrl}
                    alt={t.title}
                    className="w-10 h-10 rounded-md object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <p className="font-label text-[14px] font-semibold text-text-primary truncate">
                      {t.title}
                    </p>
                    <p className="font-caption text-[13px] text-text-secondary truncate">
                      {t.artistName}
                    </p>
                  </div>
                  <span className="shrink-0 font-caption text-[13px] text-text-secondary tabular-nums">
                    {formatTime(t.durationSec)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
