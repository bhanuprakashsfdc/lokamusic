import React, { useEffect, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { playPomodoroChime } from '../utils/clientFeatures';
import { MaterialIcon } from './MaterialIcon';

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

/**
 * Built-in 25/5 Pomodoro Focus Player.
 * Starts music automatically during focus intervals, plays a gentle Web Audio chime
 * on break transitions, and tracks completed focus sessions locally.
 */
export const PomodoroWidget: React.FC = () => {
  const {
    pomodoroOpen,
    setPomodoroOpen,
    isPlaying,
    setPlayingState,
    playVibeRadio,
    showToast,
  } = useLoka();

  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [completedSessions, setCompletedSessions] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        playPomodoroChime();
        if (phase === 'focus') {
          setCompletedSessions((c) => c + 1);
          setPhase('break');
          setPlayingState(false);
          showToast('Focus interval complete! Time for a 5-min break.');
          return BREAK_SECONDS;
        } else {
          setPhase('focus');
          setPlayingState(true);
          showToast('Break over — back to Focus with music!');
          return FOCUS_SECONDS;
        }
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, running, setPlayingState, showToast]);

  if (!pomodoroOpen) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const total = phase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
  const pct = Math.min(100, Math.max(0, ((total - secondsLeft) / total) * 100));

  const toggleStart = () => {
    if (!running) {
      setRunning(true);
      if (phase === 'focus' && !isPlaying) {
        setPlayingState(true);
      }
    } else {
      setRunning(false);
    }
  };

  const resetTimer = (nextPhase: 'focus' | 'break') => {
    setRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(nextPhase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  return (
    <div
      role="dialog"
      aria-label="Pomodoro Focus Player"
      className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-[320px] rounded-2xl bg-surface/95 backdrop-blur-2xl border border-white/15 p-5 shadow-2xl flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MaterialIcon name="timer" className="text-[20px] text-brand-primary" />
          <h3 className="font-headline text-[16px] font-bold text-text-primary">
            Pomodoro Focus
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setPomodoroOpen(false)}
          aria-label="Close Pomodoro"
          className="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </button>
      </div>

      {/* Phase switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-elevated border border-white/10">
        <button
          type="button"
          onClick={() => resetTimer('focus')}
          className={`py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors ${
            phase === 'focus'
              ? 'bg-brand-primary text-on-brand-primary'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Focus (25m)
        </button>
        <button
          type="button"
          onClick={() => resetTimer('break')}
          className={`py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors ${
            phase === 'break'
              ? 'bg-success text-on-success'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          Break (5m)
        </button>
      </div>

      {/* Countdown */}
      <div className="flex flex-col items-center gap-2 py-1">
        <span className="font-display text-[44px] leading-none font-extrabold tabular-nums text-text-primary">
          {mins}:{secs}
        </span>
        <div className="w-full h-1.5 rounded-full bg-border-subtle overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              phase === 'focus' ? 'bg-brand-primary' : 'bg-success'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-caption text-[12px] text-text-secondary">
          {completedSessions} focus session{completedSessions === 1 ? '' : 's'} completed today
        </span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleStart}
          className="flex-1 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <MaterialIcon name={running ? 'pause' : 'play_arrow'} filled className="text-[18px]" />
          <span>{running ? 'Pause Timer' : 'Start Focus'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playVibeRadio('Focus');
            if (!running) setRunning(true);
          }}
          title="Start Focus Vibe Radio"
          className="px-3.5 py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[12px] font-semibold"
        >
          Focus Radio
        </button>
      </div>
    </div>
  );
};
