import React from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

export const PlaybackDock: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    progressSec,
    volume,
    shuffle,
    repeat,
    likedTrackIds,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    toggleLikeTrack,
    pipVideoOpen,
    setPipVideoOpen,
    setGymLockOpen,
    setCarModeOpen,
    setPomodoroOpen,
    navigate,
  } = useLoka();

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const progressPct = Math.min(100, Math.max(0, (progressSec / currentTrack.durationSec) * 100));

  return (
    <>
      {/* Desktop Persistent Floating Glass Playback Dock */}
      <footer className="hidden lg:flex fixed bottom-4 left-4 right-4 z-40 max-w-[1380px] mx-auto rounded-2xl bg-surface/90 backdrop-blur-2xl border border-white/10 px-6 py-3 items-center justify-between gap-4 shadow-2xl">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3 min-w-0 w-1/4 overflow-hidden">
          <button
            type="button"
            onClick={() => navigate('now-playing')}
            className="shrink-0 rounded-lg overflow-hidden"
            aria-label="Open Now Playing"
          >
            <ArtworkImg
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-12 h-12 rounded-lg object-cover border border-white/10"
            />
          </button>
          <div className="min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => navigate('now-playing')}
              title={currentTrack.title}
              className="font-title text-[15px] font-semibold text-text-primary hover:text-brand-primary truncate block text-left w-full"
            >
              {currentTrack.title}
            </button>
            <button
              type="button"
              onClick={() => navigate('artist', { id: currentTrack.artistId })}
              title={currentTrack.artistName}
              className="font-caption text-[13px] text-text-secondary hover:text-text-primary truncate block text-left w-full"
            >
              {currentTrack.artistName}
            </button>
          </div>
          <button
            type="button"
            onClick={() => toggleLikeTrack(currentTrack.id)}
            aria-label={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            className={`hidden sm:inline-flex shrink-0 p-2 rounded-full transition-colors ${
              isLiked ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <MaterialIcon name="favorite" filled={isLiked} className="text-[20px]" />
          </button>
        </div>

        {/* Center: Transport & Progress */}
        <div className="flex flex-col items-center gap-1 flex-1 min-w-0 max-w-xl">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={`p-1.5 transition-colors ${
                shuffle ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="shuffle" className="text-[20px]" />
            </button>
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="text-text-primary hover:text-brand-primary p-1.5 transition-colors"
            >
              <MaterialIcon name="skip_previous" filled className="text-[24px]" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center transition-transform duration-180 hover:scale-105"
            >
              <MaterialIcon
                name={isPlaying ? 'pause' : 'play_arrow'}
                filled
                className="text-[22px]"
              />
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="text-text-primary hover:text-brand-primary p-1.5 transition-colors"
            >
              <MaterialIcon name="skip_next" filled className="text-[24px]" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`p-1.5 transition-colors ${
                repeat !== 'off'
                  ? 'text-brand-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon
                name={repeat === 'one' ? 'repeat_one' : 'repeat'}
                className="text-[20px]"
              />
            </button>
          </div>

          <div className="w-full flex items-center gap-2">
            <span className="font-caption text-[13px] text-text-secondary tabular-nums w-10 text-right">
              {formatTime(progressSec)}
            </span>
            <div className="relative flex-1 h-4 flex items-center group">
              <div className="w-full h-1.5 rounded-full bg-border-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-primary transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Seek track progress"
                min={0}
                max={currentTrack.durationSec}
                value={Math.floor(progressSec)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="loka-range absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="font-caption text-[13px] text-text-secondary tabular-nums w-10">
              {formatTime(currentTrack.durationSec)}
            </span>
          </div>
        </div>

        {/* Right: Extra Controls */}
        <div className="flex items-center justify-end gap-1 w-1/4">
          {currentTrack.youtubeVideoId && (
            <button
              type="button"
              onClick={() => setPipVideoOpen(!pipVideoOpen)}
              aria-label="Floating Picture-in-Picture Video"
              title="Floating Mini Video (V)"
              className={`p-2 rounded-lg transition-colors ${
                pipVideoOpen
                  ? 'text-brand-primary bg-brand-primary/15'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="picture_in_picture_alt" className="text-[19px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setPomodoroOpen(true)}
            aria-label="Pomodoro Focus Timer"
            title="Pomodoro 25/5 Focus Player"
            className="text-text-secondary hover:text-brand-primary p-2 rounded-lg transition-colors"
          >
            <MaterialIcon name="timer" className="text-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => setCarModeOpen(true)}
            aria-label="Car Driving Mode"
            title="Car / Driving Mode"
            className="text-text-secondary hover:text-brand-primary p-2 rounded-lg transition-colors"
          >
            <MaterialIcon name="directions_car" className="text-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => setGymLockOpen(true)}
            aria-label="Gym Pocket Lock"
            title="Gym Pocket Lock Mode"
            className="text-brand-primary hover:bg-brand-primary/15 p-2 rounded-lg transition-colors"
          >
            <MaterialIcon name="fitness_center" className="text-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => navigate('queue')}
            aria-label="Queue"
            className="text-text-secondary hover:text-text-primary p-2 rounded-lg transition-colors"
          >
            <MaterialIcon name="queue_music" className="text-[20px]" />
          </button>
          <div className="flex items-center gap-1.5 w-24">
            <button
              type="button"
              onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              className="text-text-secondary hover:text-text-primary"
            >
              <MaterialIcon
                name={volume === 0 ? 'volume_off' : volume < 0.45 ? 'volume_down' : 'volume_up'}
                className="text-[18px]"
              />
            </button>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 rounded-full bg-border-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-text-primary"
                  style={{ width: `${Math.round(volume * 100)}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                className="loka-range absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('now-playing')}
            aria-label="Fullscreen player"
            className="text-text-secondary hover:text-text-primary p-2 rounded-lg transition-colors"
          >
            <MaterialIcon name="fullscreen" className="text-[20px]" />
          </button>
        </div>
      </footer>
    </>
  );
};
