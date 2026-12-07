import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { MaterialIcon } from './MaterialIcon';

/**
 * Full-screen true OLED black (#000000) Gym / Pocket Lock Mode.
 * - Acquires the browser Screen Wake Lock API so the device never sleeps in your pocket
 *   and YouTube audio plays uninterrupted during workouts.
 * - Includes an ultra-dim touch-locked "Pocket Blackout" state with press-and-hold unlock
 *   so sweat or gym shorts never accidentally pause or skip tracks.
 */
export const GymLockOverlay: React.FC = () => {
  const {
    gymLockOpen,
    setGymLockOpen,
    currentTrack,
    isPlaying,
    progressSec,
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
  const progressPct = Math.min(
    100,
    Math.max(0, (progressSec / Math.max(1, currentTrack.durationSec)) * 100)
  );

  const resetIdleAutoBlackout = useCallback(() => {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (!gymLockOpen || blackout || showPowerTip) return;
    idleTimerRef.current = window.setTimeout(() => {
      setBlackout(true);
    }, 15000);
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

  // Auto-blackout after 15s inactivity in Gym Lock controls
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
    const HOLD_DURATION_MS = 950;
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

  // PURE OLED BLACKOUT TOUCH-LOCKED STATE
  if (blackout) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gym Pocket Blackout Lock"
        className="fixed inset-0 z-[100] bg-black text-white select-none touch-none flex flex-col items-center justify-between px-6 py-12"
      >
        <div className="flex flex-col items-center gap-1 opacity-30 pointer-events-none">
          <span className="font-display text-[56px] leading-none font-light tracking-tight tabular-nums">
            {clockText}
          </span>
          <span className="font-caption text-[12px] tracking-widest uppercase">
            Pocket Lock Active · {isPlaying ? 'Playing' : 'Paused'}
          </span>
        </div>

        <div className="flex flex-col items-center text-center gap-1 max-w-xs opacity-35 pointer-events-none">
          <p className="font-title text-[16px] font-semibold truncate w-full">
            {currentTrack.title}
          </p>
          <p className="font-caption text-[13px] truncate w-full">
            {currentTrack.artistName}
          </p>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onPointerDown={startHoldToWake}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-24 h-24 rounded-full border border-white/20 flex flex-col items-center justify-center text-white/60 active:scale-95 transition-transform overflow-hidden"
            aria-label="Press and hold to wake Gym controls"
          >
            <div
              className="absolute inset-x-0 bottom-0 bg-brand-primary/35 transition-[height] duration-75"
              style={{ height: `${holdProgress}%` }}
            />
            <MaterialIcon name="lock_open" className="relative z-10 text-[28px]" />
            <span className="relative z-10 font-caption text-[11px] font-medium mt-0.5">
              Hold
            </span>
          </button>
          <p className="font-caption text-[12px] text-white/30">
            Hold button to wake controls · Screen touches locked
          </p>
        </div>
      </div>
    );
  }

  // GYM QUICK CONTROLS STATE (OLED BLACK)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gym Lock Mode"
      onPointerDown={resetIdleAutoBlackout}
      className="fixed inset-0 z-[100] bg-black text-text-primary select-none flex flex-col justify-between px-6 py-7 sm:py-10 overflow-y-auto"
    >
      {/* Top Bar */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-full bg-brand-primary/15 border border-brand-primary/40 flex items-center justify-center text-brand-primary shrink-0">
            <MaterialIcon name="fitness_center" className="text-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="font-label text-[14px] font-semibold text-white truncate">
              Gym Pocket Lock
            </p>
            <p className="font-caption text-[11px] text-white/55 truncate">
              {wakeLockActive
                ? 'Screen kept awake · Zero pause'
                : 'OLED Pocket Mode · Lock-screen controls active'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setGymLockOpen(false);
            showToast('Exited Gym Lock Mode');
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-label text-[13px] font-semibold transition-colors"
        >
          <MaterialIcon name="lock_open" className="text-[16px]" />
          <span>Unlock</span>
        </button>
      </header>

      {/* Center: Clock, Track Info & Giant Sweat-Proof Transport */}
      <main className="w-full max-w-md mx-auto my-auto py-6 flex flex-col items-center gap-7 text-center">
        <div className="font-display text-[52px] sm:text-[64px] leading-none font-bold text-white/90 tabular-nums tracking-tight">
          {clockText}
        </div>

        <div className="w-full min-w-0 px-2">
          <h2
            title={currentTrack.title}
            className="font-headline text-[22px] sm:text-[26px] font-bold text-white line-clamp-2 break-words"
          >
            {currentTrack.title}
          </h2>
          <p
            title={currentTrack.artistName}
            className="font-body text-[15px] text-white/60 truncate mt-1"
          >
            {currentTrack.artistName}
          </p>
        </div>

        {/* Clean Progress Indicator */}
        <div className="w-full flex flex-col gap-1.5">
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-primary transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-caption text-[12px] text-white/50 tabular-nums">
            <span>{formatTime(progressSec)}</span>
            <span>{formatTime(currentTrack.durationSec)}</span>
          </div>
        </div>

        {/* Oversized Gym Controls */}
        <div className="w-full flex items-center justify-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous song"
            className="w-16 h-16 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/10 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_previous" filled className="text-[36px]" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-24 h-24 rounded-full bg-brand-primary hover:bg-brand-hover active:scale-95 text-on-brand-primary flex items-center justify-center shadow-2xl transition"
          >
            <MaterialIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              filled
              className="text-[46px]"
            />
          </button>

          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next song"
            className="w-16 h-16 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/10 flex items-center justify-center text-white transition"
          >
            <MaterialIcon name="skip_next" filled className="text-[36px]" />
          </button>
        </div>

        {/* Quick Actions: Pocket Blackout + Like */}
        <div className="w-full flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setBlackout(true)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white text-black hover:bg-white/90 active:scale-[0.98] font-label text-[14px] font-bold transition"
          >
            <MaterialIcon name="bedtime" filled className="text-[19px]" />
            <span>Pocket Blackout</span>
          </button>
          <button
            type="button"
            onClick={() => toggleLikeTrack(currentTrack.id)}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            className={`w-13 h-13 shrink-0 rounded-full border flex items-center justify-center transition ${
              isLiked
                ? 'bg-brand-primary/20 border-brand-primary text-brand-primary'
                : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
            }`}
          >
            <MaterialIcon name="favorite" filled={isLiked} className="text-[22px]" />
          </button>
        </div>
      </main>

      {/* Bottom: Hardware Lock Button Tip */}
      <footer className="w-full max-w-md mx-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setShowPowerTip((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-left text-white/75 hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2 font-caption text-[12px] font-medium">
            <MaterialIcon name="info" className="text-[16px] text-brand-primary shrink-0" />
            <span>Tip: Using your phone&apos;s side lock button?</span>
          </span>
          <MaterialIcon
            name={showPowerTip ? 'expand_less' : 'expand_more'}
            className="text-[18px] shrink-0"
          />
        </button>

        {showPowerTip && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-left font-caption text-[12px] leading-relaxed text-white/70 space-y-2">
            <p>
              <strong className="text-white">Best for Gym Pockets (YouTube songs):</strong> Tap{' '}
              <strong className="text-white">Pocket Blackout</strong> above instead of the phone&apos;s
              side power button. Your screen goes pure black (OLED battery saver) and touch-locked so
              YouTube never pauses in your pocket.
            </p>
            <p>
              <strong className="text-white">Hardware Side Lock Button:</strong> Mobile Safari and
              Chrome restrict embedded YouTube iframes when the physical screen locks. You can tap{' '}
              <strong className="text-white">Play on your Bluetooth earbuds / lock screen</strong> to
              resume, use <strong className="text-white">Brave / Firefox</strong> with background play
              enabled, or add direct <strong className="text-white">.mp3 / .m4a</strong> links in your
              Google Sheet for 100% native screen-off playback.
            </p>
          </div>
        )}
      </footer>
    </div>
  );
};
