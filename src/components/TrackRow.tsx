import React from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { Track } from '../types/music';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

interface TrackRowProps {
  track: Track;
  index: number;
  queueContext?: string[];
  showArtwork?: boolean;
  showPlays?: boolean;
  subtitleMode?: 'artist' | 'artist-album';
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  queueContext,
  showArtwork = true,
  showPlays = false,
  subtitleMode = 'artist-album',
}) => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    likedTrackIds,
    trackRatings,
    toggleLikeTrack,
    toggleHideTrack,
    addToQueue,
    playNext,
    navigate,
  } = useLoka();

  const isActive = currentTrack.id === track.id;
  const isLiked = likedTrackIds.includes(track.id);
  const rating = trackRatings[track.id] ?? 0;

  const handleRowClick = () => {
    if (isActive) {
      togglePlayPause();
    } else {
      playTrack(track.id, queueContext);
    }
  };

  return (
    <div
      className={`group flex items-center justify-between gap-2 sm:gap-4 p-3 sm:p-4 min-w-0 overflow-hidden transition-colors duration-180 ${
        isActive ? 'bg-brand-primary/10' : 'hover:bg-elevated/50'
      }`}
    >
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden">
        <button
          type="button"
          onClick={handleRowClick}
          aria-label={isActive && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="w-6 text-center shrink-0 flex items-center justify-center"
        >
          {isActive ? (
            <MaterialIcon name="equalizer" className="text-[20px] text-brand-primary" />
          ) : (
            <>
              <span className="font-caption text-[13px] text-text-secondary tabular-nums group-hover:hidden">
                {index + 1}
              </span>
              <MaterialIcon
                name="play_arrow"
                filled
                className="text-[20px] text-brand-primary hidden group-hover:inline-block"
              />
            </>
          )}
        </button>

        {showArtwork && (
          <button
            type="button"
            onClick={handleRowClick}
            className="shrink-0 rounded-md overflow-hidden"
            aria-label={`Play ${track.title}`}
          >
            <ArtworkImg
              src={track.coverUrl}
              alt={track.title}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-md object-cover"
            />
          </button>
        )}

        <div className="min-w-0 flex-1 overflow-hidden">
          <button
            type="button"
            onClick={handleRowClick}
            title={track.title}
            className={`font-title text-[15px] sm:text-[16px] font-semibold truncate block text-left w-full ${
              isActive ? 'text-brand-primary' : 'text-text-primary hover:text-brand-primary'
            }`}
          >
            {track.title}
          </button>
          <p
            title={`${track.artistName}${subtitleMode === 'artist-album' ? ` · ${track.albumTitle}` : ''}`}
            className="font-caption text-[13px] text-text-secondary truncate w-full"
          >
            <button
              type="button"
              onClick={() => navigate('artist', { id: track.artistId })}
              className="hover:text-text-primary hover:underline max-w-full truncate align-bottom"
            >
              {track.artistName}
            </button>
            {subtitleMode === 'artist-album' && (
              <>
                <span aria-hidden="true"> · </span>
                <button
                  type="button"
                  onClick={() => navigate('album', { id: track.albumId })}
                  className="hover:text-text-primary hover:underline max-w-full truncate align-bottom"
                >
                  {track.albumTitle}
                </button>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {rating > 0 && (
          <span className="hidden sm:inline-flex items-center gap-0.5 font-caption text-[11px] font-semibold text-warning">
            {rating}★
          </span>
        )}
        {showPlays && (
          <span className="font-caption text-[13px] text-text-secondary tabular-nums hidden md:inline max-w-[140px] truncate">
            {track.plays}
          </span>
        )}
        <button
          type="button"
          onClick={() => playNext(track.id)}
          aria-label={`Play ${track.title} next`}
          title="Play Next"
          className="text-text-secondary hover:text-brand-primary p-1.5 rounded-full opacity-70 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        >
          <MaterialIcon name="queue_play_next" className="text-[19px]" />
        </button>
        <button
          type="button"
          onClick={() => addToQueue(track.id)}
          aria-label={`Add ${track.title} to queue`}
          title="Add to queue"
          className="text-text-secondary hover:text-text-primary p-1.5 rounded-full opacity-70 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        >
          <MaterialIcon name="playlist_add" className="text-[20px]" />
        </button>
        <button
          type="button"
          onClick={() => toggleHideTrack(track.id)}
          aria-label={`Hide ${track.title} from recommendations`}
          title="Not Interested (hide from shuffles)"
          className="hidden sm:inline-flex text-text-secondary hover:text-error p-1.5 rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        >
          <MaterialIcon name="visibility_off" className="text-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => toggleLikeTrack(track.id)}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`p-1.5 rounded-full transition-colors ${
            isLiked
              ? 'text-brand-primary'
              : 'text-text-secondary hover:text-text-primary opacity-60 group-hover:opacity-100'
          }`}
        >
          <MaterialIcon name="favorite" filled={isLiked} className="text-[20px]" />
        </button>
        <span className="font-caption text-[13px] text-text-secondary tabular-nums w-10 text-right">
          {formatTime(track.durationSec)}
        </span>
      </div>
    </div>
  );
};
