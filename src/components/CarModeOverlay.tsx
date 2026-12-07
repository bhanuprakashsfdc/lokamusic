import React, { useEffect } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { MaterialIcon } from './MaterialIcon';

/**
 * High-contrast, oversized Mobile Car / Driving Mode interface.
 * Designed for safe, zero-squint, one-tap control on a dashboard mount.
 */
export const CarModeOverlay: React.FC = () => {
  const {
    carModeOpen,
    setCarModeOpen,
    currentTrack,
    isPlaying,
    progressSec,
    likedTrackIds,
    togglePlayPause,
    nextTrack,
    prevTrack,
    toggleLikeTrack,
    playSurpriseMe,
  } = useLoka();

  useEffect(() => {
    if (!carModeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCarModeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [carModeOpen, setCarModeOpen]);

  if (!carModeOpen) return null;

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const progressPct = Math.min(
    100,
    Math.max(0, (progressSec / Math.max(1, currentTrack.durationSec)) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Car Driving Mode"
      className="fixed inset-0 z-[105] bg-[#07080A] text-white flex flex-col justify-between p-6 sm:p-10 select-none overflow-y-auto"
    >
      {/* Top Bar */}
      <header className="w-full max-w-2xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-brand-primary/20 border border-brand-primary/50 text-brand-primary flex items-center justify-center">
            <MaterialIcon name="directions_car" filled className="text-[24px]" />
          </div>
          <div>
            <p className="font-headline text-[18px] font-bold leading-tight">LOKA Car Mode</p>
            <p className="font-caption text-[12px] text-white/60">High-contrast glanceable controls</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCarModeOpen(false)}
          className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 font-label text-[15px] font-bold text-white inline-flex items-center gap-2"
        >
          <MaterialIcon name="close" className="text-[20px]" />
          <span>Exit</span>
        </button>
      </header>

      {/* Center Track Info */}
      <main className="w-full max-w-2xl mx-auto my-auto py-6 flex flex-col gap-8">
        <div className="text-center flex flex-col gap-2">
          <h1 className="font-display text-[32px] sm:text-[46px] leading-tight font-extrabold text-white line-clamp-2 break-words">
            {currentTrack.title}
          </h1>
          <p className="font-headline text-[20px] sm:text-[24px] font-semibold text-white/70 truncate">
            {currentTrack.artistName}
          </p>
        </div>

        {/* High-Visibility Progress Bar */}
        <div className="flex flex-col gap-2">
          <div className="w-full h-3 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-primary transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex justify-between font-label text-[15px] font-semibold text-white/65 tabular-nums">
            <span>{formatTime(progressSec)}</span>
            <span>{formatTime(currentTrack.durationSec)}</span>
          </div>
        </div>

        {/* Oversized Touch Targets */}
        <div className="grid grid-cols-3 gap-4 sm:gap-6 items-center">
          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous Track"
            className="h-24 sm:h-28 rounded-3xl bg-white/10 hover:bg-white/15 active:scale-95 border border-white/15 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_previous" filled className="text-[48px] sm:text-[56px]" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="h-28 sm:h-32 rounded-3xl bg-brand-primary hover:bg-brand-hover active:scale-95 text-on-brand-primary flex items-center justify-center shadow-2xl transition"
          >
            <MaterialIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              filled
              className="text-[56px] sm:text-[64px]"
            />
          </button>

          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next Track"
            className="h-24 sm:h-28 rounded-3xl bg-white/10 hover:bg-white/15 active:scale-95 border border-white/15 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_next" filled className="text-[48px] sm:text-[56px]" />
          </button>
        </div>
      </main>

      {/* Bottom Oversized Quick Actions */}
      <footer className="w-full max-w-2xl mx-auto grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => toggleLikeTrack(currentTrack.id)}
          className={`h-16 rounded-2xl border font-label text-[16px] font-bold inline-flex items-center justify-center gap-2.5 transition ${
            isLiked
              ? 'bg-brand-primary/20 border-brand-primary text-brand-primary'
              : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
          }`}
        >
          <MaterialIcon name="favorite" filled={isLiked} className="text-[26px]" />
          <span>{isLiked ? 'Liked' : 'Like Song'}</span>
        </button>

        <button
          type="button"
          onClick={playSurpriseMe}
          className="h-16 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 font-label text-[16px] font-bold text-white inline-flex items-center justify-center gap-2.5 transition"
        >
          <MaterialIcon name="casino" className="text-[26px] text-brand-primary" />
          <span>Surprise Mix</span>
        </button>
      </footer>
    </div>
  );
};
