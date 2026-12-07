import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

/**
 * Full-screen true OLED black (#000000) Gym / Pocket Lock Mode.
 * - Acquires the browser Screen Wake Lock API so the device never sleeps in your pocket
 *   and audio plays uninterrupted during workouts.
 * - Displays crisp square artwork, horizontal 2-line track title, H:MM:SS / M:SS timestamps,
 *   draggable seek bar, balanced circular controls, and touch-locked Pocket Blackout mode.
 */
export const GymLockOverlay: React.FC = () => {
  const {
    gymLockOpen,
    setGymLockOpen,
    currentTrack,
    isPlaying,
    progressSec,
    activeDevice,
    likedTrackIds,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    toggleLikeTrack,
    showToast,
  } = useLoka();

  const [blackout, setBlackout] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [showPowerTip, setShowPowerTip] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  // Hold-to-unlock progress (0..100) for blackout touch guard
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const duration = Math.max(1, currentTrack.durationSec);
  const progressPct = Math.min(100, Math.max(0, (progressSec / duration) * 100));
  const audioSourceLabel = currentTrack.audioUrl
    ? 'Direct Audio'
    : currentTrack.youtubeVideoId
    ? 'YouTube Audio'
    : 'Studio Audio';

  const resetIdleAutoBlackout = useCallback(() => {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (!gymLockOpen || blackout || showPowerTip) return;
    idleTimerRef.current = window.setTimeout(() => {
      setBlackout(true);
    }, 20000);
  }, [blackout, gymLockOpen, showPowerTip]);

  // Reset sub-states when opening/closing
  useEffect(() => {
    if (!gymLockOpen) {
      setBlackout(false);
      setShowPowerTip(false);
      setHoldProgress(0);
    }
  }, [gymLockOpen]);

  // Live clock update
  useEffect(() => {
    if (!gymLockOpen) return;
    const updateClock = () =>
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    updateClock();
    const t = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(t);
  }, [gymLockOpen]);

  // Screen Wake Lock acquisition & re-acquisition on visibility restore
  useEffect(() => {
    if (!gymLockOpen) return;

    let cancelled = false;

    const acquireWakeLock = async () => {
      if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    };

    void acquireWakeLock();

    const onVisibility = () => {
      if (!document.hidden && !cancelled) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Prevent background body scroll while Gym Lock is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      document.body.style.overflow = prevOverflow;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
    };
  }, [gymLockOpen]);

  // Auto-blackout after 20s inactivity in Gym Lock controls
  useEffect(() => {
    resetIdleAutoBlackout();
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleAutoBlackout]);

  // Escape key closes Gym Lock on desktop
  useEffect(() => {
    if (!gymLockOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGymLockOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gymLockOpen, setGymLockOpen]);

  const stopHold = useCallback(() => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  const startHoldToWake = useCallback(() => {
    stopHold();
    holdStartRef.current = Date.now();
    const HOLD_DURATION_MS = 850;
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        stopHold();
        setBlackout(false);
      }
    }, 30);
  }, [stopHold]);

  useEffect(() => {
    return () => stopHold();
  }, [stopHold]);

  if (!gymLockOpen) return null;

  // PURE OLED BLACKOUT TOUCH-LOCKED STATE (Glanceable Audio Name + Hold-to-Wake)
  if (blackout) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gym Pocket Blackout Lock"
        className="fixed inset-0 z-[100] h-[100dvh] w-full bg-black text-white select-none touch-none flex flex-col items-center justify-between px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-hidden"
      >
        {/* Top: Time & Lock Status */}
        <div className="w-full max-w-md flex flex-col items-center gap-1.5 text-center pointer-events-none">
          <span className="font-display text-[44px] sm:text-[56px] leading-none font-light tracking-tight tabular-nums text-white/65">
            {clockText}
          </span>
          <span className="font-caption text-[12px] tracking-wider text-white/45">
            Pocket Lock · {isPlaying ? 'Playing' : 'Paused'}
          </span>
        </div>

        {/* Center: Clear Glanceable Audio Track Info */}
        <div className="w-full max-w-md flex flex-col items-center text-center gap-3.5 px-2 pointer-events-none">
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-24 h-24 shrink-0 aspect-square rounded-2xl object-cover border border-white/15 opacity-80"
          />

          <div className="flex items-center justify-center gap-1.5 text-brand-primary/85 w-full">
            <MaterialIcon
              name={isPlaying ? 'graphic_eq' : 'pause_circle'}
              className="text-[17px] shrink-0"
            />
            <span className="font-caption text-[12px] font-semibold truncate">
              {audioSourceLabel} · {activeDevice.name}
            </span>
          </div>

          <div className="w-full">
            <p className="w-full whitespace-normal font-headline text-[20px] sm:text-[24px] leading-snug font-bold text-white/95 line-clamp-2 break-words">
              {currentTrack.title}
            </p>
            <p className="w-full font-body text-[14px] text-white/65 truncate mt-1">
              {currentTrack.artistName}
              {currentTrack.albumTitle ? ` · ${currentTrack.albumTitle}` : ''}
            </p>
          </div>

          <div className="w-full flex flex-col gap-1.5 pt-1">
            <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-primary/85 transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="w-full flex items-center justify-between gap-4 font-caption text-[12px] text-white/50 tabular-nums">
              <span className="shrink-0">{formatTime(progressSec)}</span>
              <span className="shrink-0">{formatTime(currentTrack.durationSec)}</span>
            </div>
          </div>
        </div>

        {/* Bottom: Hold-to-Wake Guard */}
        <div className="w-full max-w-md flex flex-col items-center gap-2.5">
          <button
            type="button"
            onPointerDown={startHoldToWake}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full border border-white/25 bg-white/[0.04] flex flex-col items-center justify-center text-white/80 active:scale-95 transition-transform overflow-hidden"
            aria-label="Press and hold to wake Gym controls"
          >
            <div
              className="absolute inset-x-0 bottom-0 bg-brand-primary/45 transition-[height] duration-75"
              style={{ height: `${holdProgress}%` }}
            />
            <MaterialIcon name="lock_open" className="relative z-10 text-[26px]" />
            <span className="relative z-10 font-caption text-[11px] font-semibold mt-0.5">
              Hold
            </span>
          </button>
          <p className="font-caption text-[12px] text-white/45 text-center">
            Press &amp; hold to wake controls · Screen touches locked
          </p>
        </div>
      </div>
    );
  }

  // GYM QUICK CONTROLS STATE (True OLED Black, Balanced Mobile Layout)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gym Lock Mode"
      onPointerDown={resetIdleAutoBlackout}
      className="fixed inset-0 z-[100] h-[100dvh] w-full bg-black text-text-primary select-none flex flex-col justify-between px-5 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      {/* Top Bar: Cleanly separated identity on left, Unlock button on right */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-full bg-brand-primary/15 border border-brand-primary/40 flex items-center justify-center text-brand-primary shrink-0">
            <MaterialIcon name="fitness_center" className="text-[20px]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-label text-[14px] font-semibold text-white truncate">
              Pocket Lock
            </p>
            <p className="font-caption text-[12px] text-white/55 truncate">
              {wakeLockActive ? 'Screen Awake' : 'OLED Saver'} · {clockText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setGymLockOpen(false);
            showToast('Exited Pocket Lock');
          }}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap"
        >
          <MaterialIcon name="lock_open" className="text-[16px] shrink-0" />
          <span>Unlock</span>
        </button>
      </header>

      {/* Center: Square Artwork, Horizontal Track Title, Interactive Progress & Balanced Controls */}
      <main className="w-full max-w-md mx-auto my-auto py-4 flex flex-col items-center gap-5 text-center">
        {/* Square 180px+ Artwork Container */}
        <div className="relative shrink-0">
          <div className="w-44 h-44 sm:w-48 sm:h-48 aspect-square shrink-0 rounded-2xl overflow-hidden border border-white/15 bg-surface shadow-2xl">
            <ArtworkImg
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-full h-full object-cover"
            />
          </div>
          <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-black border border-brand-primary/60 font-caption text-[11px] font-semibold text-brand-primary whitespace-nowrap shadow">
            {isPlaying ? 'Playing' : 'Paused'}
          </span>
        </div>

        {/* Full-Width Horizontal Track Title & Artist */}
        <div className="w-full flex flex-col items-center gap-1 pt-1">
          <p className="w-full font-caption text-[12px] text-white/55 truncate">
            {audioSourceLabel} · {activeDevice.name}
          </p>
          <h2
            title={currentTrack.title}
            className="w-full whitespace-normal font-headline text-[21px] sm:text-[24px] leading-snug font-bold text-white line-clamp-2 break-words"
          >
            {currentTrack.title}
          </h2>
          <p
            title={currentTrack.artistName}
            className="w-full font-body text-[14px] sm:text-[15px] text-white/65 truncate"
          >
            {currentTrack.artistName}
          </p>
        </div>

        {/* Full-Width Draggable Progress Bar (6px track + visible thumb + 36px touch target) */}
        <div className="w-full flex flex-col gap-1">
          <div className="relative w-full h-9 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-primary transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-brand-primary ring-2 ring-white shadow-md transition-[left] duration-150"
              style={{ left: `${progressPct}%` }}
            />
            <input
              type="range"
              aria-label="Seek track position"
              min={0}
              max={duration}
              value={Math.floor(progressSec)}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="loka-range absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <div className="w-full flex items-center justify-between gap-4 font-caption text-[12px] font-medium text-white/60 tabular-nums">
            <span className="shrink-0">{formatTime(progressSec)}</span>
            <span className="shrink-0">{formatTime(currentTrack.durationSec)}</span>
          </div>
        </div>

        {/* Balanced Circular Transport Controls on Same Horizontal Axis */}
        <div className="w-full flex items-center justify-center gap-7">
          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous song"
            className="w-14 h-14 shrink-0 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/15 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_previous" filled className="text-[30px]" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-[72px] h-[72px] shrink-0 rounded-full bg-brand-primary hover:bg-brand-hover active:scale-95 text-on-brand-primary flex items-center justify-center shadow-2xl transition"
          >
            <MaterialIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              filled
              className="text-[38px]"
            />
          </button>

          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next song"
            className="w-14 h-14 shrink-0 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/15 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_next" filled className="text-[30px]" />
          </button>
        </div>

        {/* Primary Action Row: Pocket Blackout + Like */}
        <div className="w-full flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setBlackout(true)}
            className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-black hover:bg-white/90 active:scale-[0.98] font-label text-[14px] font-bold min-h-[48px] transition whitespace-nowrap"
          >
            <MaterialIcon name="bedtime" filled className="text-[19px] shrink-0" />
            <span>Pocket Blackout</span>
          </button>
          <button
            type="button"
            onClick={() => toggleLikeTrack(currentTrack.id)}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            className={`w-12 h-12 shrink-0 rounded-full border flex items-center justify-center transition ${
              isLiked
                ? 'bg-brand-primary/20 border-brand-primary text-brand-primary'
                : 'bg-white/10 border-white/15 text-white/80 hover:text-white'
            }`}
          >
            <MaterialIcon name="favorite" filled={isLiked} className="text-[22px]" />
          </button>
        </div>
      </main>

      {/* Bottom: Unified Expandable Lock-Button Guide */}
      <footer className="w-full max-w-md mx-auto shrink-0">
        <div className="w-full rounded-2xl bg-white/[0.06] border border-white/12 overflow-hidden">
          <button
            type="button"
            aria-expanded={showPowerTip}
            onClick={() => setShowPowerTip((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-white/85 hover:text-white transition-colors min-h-[46px]"
          >
            <span className="flex items-center gap-2.5 min-w-0 flex-1 font-caption text-[13px] font-medium">
              <MaterialIcon name="info" className="text-[18px] text-brand-primary shrink-0" />
              <span className="truncate">Using your phone&apos;s side lock button?</span>
            </span>
            <MaterialIcon
              name={showPowerTip ? 'expand_less' : 'expand_more'}
              className="text-[20px] text-white/70 shrink-0"
            />
          </button>

          {showPowerTip && (
            <div className="px-4 pb-3.5 pt-1 border-t border-white/10 text-left font-caption text-[12px] leading-relaxed text-white/70 space-y-2">
              <p>
                <strong className="text-white">Best for Gym Pockets:</strong> Tap{' '}
                <strong className="text-white">Pocket Blackout</strong> above instead of the side
                power button. Your screen goes pure OLED black and touch-locked while showing the
                current audio name.
              </p>
              <p>
                <strong className="text-white">Side Lock Button:</strong> Resume via your Bluetooth
                earbuds or lock-screen controls, or add direct{' '}
                <strong className="text-white">.mp3 / .m4a</strong> links in your sheet for native
                screen-off playback.
              </p>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
