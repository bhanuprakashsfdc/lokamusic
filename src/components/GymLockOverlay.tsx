import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

/**
 * Full-screen true OLED black (#000000) Gym / Pocket Lock Mode.
 * - Acquires the browser Screen Wake Lock API so the device never sleeps in your pocket
 *   and audio plays uninterrupted during workouts.
 * - Shows clear, glanceable audio track title, artist, source, and live progress in BOTH
 *   active controls and touch-locked Pocket Blackout modes.
 * - Engineered for 100dvh mobile viewports with safe-area insets so nothing clips on phones.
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

  // PURE OLED BLACKOUT TOUCH-LOCKED STATE (Glanceable Audio Info + Hold-to-Wake)
  if (blackout) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gym Pocket Blackout Lock"
        className="fixed inset-0 z-[100] h-[100dvh] w-full bg-black text-white select-none touch-none flex flex-col items-center justify-between px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-hidden"
      >
        {/* Top: Time & Lock Status */}
        <div className="flex flex-col items-center gap-1.5 text-center pointer-events-none">
          <span className="font-display text-[44px] sm:text-[54px] leading-none font-light tracking-tight tabular-nums text-white/60">
            {clockText}
          </span>
          <span className="font-caption text-[11px] tracking-wider uppercase text-white/45">
            Pocket Lock · {isPlaying ? 'Playing' : 'Paused'}
          </span>
        </div>

        {/* Center: Clear Glanceable Audio Track Info */}
        <div className="w-full max-w-sm flex flex-col items-center text-center gap-3 px-2 pointer-events-none">
          <div className="flex items-center gap-2 text-brand-primary/80">
            <MaterialIcon
              name={isPlaying ? 'graphic_eq' : 'pause_circle'}
              className="text-[18px]"
            />
            <span className="font-caption text-[12px] font-semibold">
              {audioSourceLabel} · {activeDevice.name}
            </span>
          </div>

          <div className="w-full min-w-0">
            <p className="font-headline text-[20px] sm:text-[24px] leading-snug font-bold text-white/90 line-clamp-2 break-words">
              {currentTrack.title}
            </p>
            <p className="font-body text-[14px] text-white/60 truncate mt-1">
              {currentTrack.artistName}
              {currentTrack.albumTitle ? ` · ${currentTrack.albumTitle}` : ''}
            </p>
          </div>

          <div className="w-full max-w-[260px] flex flex-col gap-1 pt-1">
            <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-primary/80 transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-caption text-[11px] text-white/45 tabular-nums">
              <span>{formatTime(progressSec)}</span>
              <span>{formatTime(currentTrack.durationSec)}</span>
            </div>
          </div>
        </div>

        {/* Bottom: Hold-to-Wake Guard */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onPointerDown={startHoldToWake}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-white/25 bg-white/[0.03] flex flex-col items-center justify-center text-white/75 active:scale-95 transition-transform overflow-hidden"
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
          <p className="font-caption text-[11px] text-white/40 text-center">
            Press &amp; hold to wake controls · Screen touches locked
          </p>
        </div>
      </div>
    );
  }

  // GYM QUICK CONTROLS STATE (True OLED Black, Phone-First 100dvh Fit)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gym Lock Mode"
      onPointerDown={resetIdleAutoBlackout}
      className="fixed inset-0 z-[100] h-[100dvh] w-full bg-black text-text-primary select-none flex flex-col justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      {/* Compact Top Bar */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-brand-primary/15 border border-brand-primary/40 flex items-center justify-center text-brand-primary shrink-0">
            <MaterialIcon name="fitness_center" className="text-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="font-label text-[14px] font-semibold text-white truncate">
              Pocket Lock
            </p>
            <p className="font-caption text-[11px] text-white/55 truncate">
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
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap"
        >
          <MaterialIcon name="lock_open" className="text-[16px]" />
          <span>Unlock</span>
        </button>
      </header>

      {/* Center: Audio Track Card, Progress & Sweat-Proof Transport */}
      <main className="w-full max-w-md mx-auto my-auto py-3 flex flex-col items-center gap-5 sm:gap-6 text-center">
        {/* Audio Identity Card (Artwork + Audio Name + Source) */}
        <div className="w-full flex flex-col items-center gap-3">
          <div className="relative">
            <ArtworkImg
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border border-white/15 shadow-2xl"
            />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black border border-brand-primary/50 font-caption text-[10px] font-semibold text-brand-primary whitespace-nowrap">
              {isPlaying ? 'Playing' : 'Paused'}
            </span>
          </div>

          <div className="w-full min-w-0 px-1 pt-1">
            <p className="font-caption text-[12px] text-white/50 truncate">
              {audioSourceLabel} · {activeDevice.name}
            </p>
            <h2
              title={currentTrack.title}
              className="font-headline text-[20px] sm:text-[24px] leading-snug font-bold text-white line-clamp-2 break-words mt-0.5"
            >
              {currentTrack.title}
            </h2>
            <p
              title={currentTrack.artistName}
              className="font-body text-[14px] text-white/65 truncate mt-0.5"
            >
              {currentTrack.artistName}
            </p>
          </div>
        </div>

        {/* Clean Progress Indicator */}
        <div className="w-full flex flex-col gap-1.5">
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-primary transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-caption text-[12px] text-white/55 tabular-nums">
            <span>{formatTime(progressSec)}</span>
            <span>{formatTime(currentTrack.durationSec)}</span>
          </div>
        </div>

        {/* Oversized Gym Transport Controls */}
        <div className="w-full flex items-center justify-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous song"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/10 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_previous" filled className="text-[32px] sm:text-[36px]" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-brand-primary hover:bg-brand-hover active:scale-95 text-on-brand-primary flex items-center justify-center shadow-2xl transition"
          >
            <MaterialIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              filled
              className="text-[40px] sm:text-[46px]"
            />
          </button>

          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next song"
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/10 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_next" filled className="text-[32px] sm:text-[36px]" />
          </button>
        </div>

        {/* Quick Actions: Pocket Blackout + Like */}
        <div className="w-full flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setBlackout(true)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-black hover:bg-white/90 active:scale-[0.98] font-label text-[14px] font-bold min-h-[48px] transition whitespace-nowrap"
          >
            <MaterialIcon name="bedtime" filled className="text-[19px]" />
            <span>Pocket Blackout</span>
          </button>
          <button
            type="button"
            onClick={() => toggleLikeTrack(currentTrack.id)}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            className={`w-12 h-12 shrink-0 rounded-full border flex items-center justify-center transition ${
              isLiked
                ? 'bg-brand-primary/20 border-brand-primary text-brand-primary'
                : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
            }`}
          >
            <MaterialIcon name="favorite" filled={isLiked} className="text-[22px]" />
          </button>
        </div>
      </main>

      {/* Bottom: Compact Hardware Lock Button Tip */}
      <footer className="w-full max-w-md mx-auto flex flex-col gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setShowPowerTip((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-left text-white/75 hover:text-white transition-colors min-h-[44px]"
        >
          <span className="flex items-center gap-2 font-caption text-[12px] font-medium truncate">
            <MaterialIcon name="info" className="text-[16px] text-brand-primary shrink-0" />
            <span className="truncate">Tip: Using your phone&apos;s side lock button?</span>
          </span>
          <MaterialIcon
            name={showPowerTip ? 'expand_less' : 'expand_more'}
            className="text-[18px] shrink-0"
          />
        </button>

        {showPowerTip && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-left font-caption text-[12px] leading-relaxed text-white/70 space-y-1.5">
            <p>
              <strong className="text-white">Best for Gym Pockets:</strong> Tap{' '}
              <strong className="text-white">Pocket Blackout</strong> above instead of the side
              power button. Your screen goes pure OLED black and touch-locked while showing the
              current song name.
            </p>
            <p>
              <strong className="text-white">Side Lock Button:</strong> Resume via your Bluetooth
              earbuds / lock-screen controls, or add direct{' '}
              <strong className="text-white">.mp3 / .m4a</strong> links in your sheet for native
              screen-off playback.
            </p>
          </div>
        )}
      </footer>
    </div>
  );
};
