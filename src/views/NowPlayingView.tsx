import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { SleepTimerValue } from '../types/music';
import { buildDeepLinkUrl, getAmbientColorsForTrack } from '../utils/clientFeatures';
import { ArtworkImg } from '../components/ArtworkImg';
import { DevicePickerModal } from '../components/DevicePickerModal';
import { MaterialIcon } from '../components/MaterialIcon';
import { VIDEO_STAGE_SLOT_ID } from '../components/YouTubeAudioBridge';

const SPEED_PRESETS = [
  { val: 0.75, label: '0.75x Slowed' },
  { val: 1.0, label: '1.0x' },
  { val: 1.25, label: '1.25x' },
  { val: 1.5, label: '1.5x Sped-Up' },
];

const QUICK_TAGS = ['Gym', 'Drive', 'Focus', 'Chill', 'Banger'];

export const NowPlayingView: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    progressSec,
    volume,
    shuffle,
    repeat,
    playbackSpeed,
    sleepTimerMin,
    sleepTimerRemainingSec,
    abLoop,
    ambilightEnabled,
    toggleAmbilight,
    activeDevice,
    likedTrackIds,
    trackRatings,
    trackTags,
    sheetUrl,
    togglePlayPause,
    seekTo,
    skipToHook,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    setPlaybackSpeed,
    setSleepTimerMin,
    setLoopPointA,
    setLoopPointB,
    clearAbLoop,
    toggleLikeTrack,
    setTrackRating,
    toggleTrackTag,
    setGymLockOpen,
    setCarModeOpen,
    setPomodoroOpen,
    goBack,
    navigate,
    showToast,
  } = useLoka();

  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const hasYouTubeVideo = Boolean(currentTrack.youtubeVideoId);
  const [stageMode, setStageMode] = useState<'video' | 'artwork'>(
    hasYouTubeVideo ? 'video' : 'artwork'
  );
  const [cinemaWide, setCinemaWide] = useState(false);
  const [teleprompterOpen, setTeleprompterOpen] = useState(false);
  const [studioToolsOpen, setStudioToolsOpen] = useState(false);
  const [screensaverActive, setScreensaverActive] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    setStageMode(hasYouTubeVideo ? 'video' : 'artwork');
    if (!hasYouTubeVideo) {
      setCinemaWide(false);
    }
  }, [currentTrack.id, hasYouTubeVideo]);

  // Cinema Screensaver auto-trigger after 60s of inactivity when playing in Cover Art mode
  useEffect(() => {
    if (!isPlaying) return;
    let idleId = window.setTimeout(() => {
      if (stageMode === 'artwork') setScreensaverActive(true);
    }, 60000);

    const resetIdle = () => {
      window.clearTimeout(idleId);
      setScreensaverActive(false);
      idleId = window.setTimeout(() => {
        if (stageMode === 'artwork') setScreensaverActive(true);
      }, 60000);
    };

    window.addEventListener('pointermove', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle);
    return () => {
      window.clearTimeout(idleId);
      window.removeEventListener('pointermove', resetIdle);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [isPlaying, stageMode]);

  useEffect(() => {
    if (!screensaverActive) return;
    const t = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => window.clearInterval(t);
  }, [screensaverActive]);

  const showLiveVideo = hasYouTubeVideo && stageMode === 'video' && !screensaverActive;
  const ambientColors = useMemo(() => getAmbientColorsForTrack(currentTrack), [currentTrack]);

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const currentRating = trackRatings[currentTrack.id] ?? 0;
  const currentTags = trackTags[currentTrack.id] ?? [];
  const duration = Math.max(1, currentTrack.durationSec);
  const progressPct = Math.min(100, Math.max(0, (progressSec / duration) * 100));

  const loopStartPct =
    abLoop.startSec !== null ? Math.min(100, (abLoop.startSec / duration) * 100) : null;
  const loopEndPct =
    abLoop.endSec !== null ? Math.min(100, (abLoop.endSec / duration) * 100) : null;

  const activeLyricIndex = currentTrack.lyrics.reduce((acc, line, idx) => {
    return progressSec >= line.time ? idx : acc;
  }, 0);
  const activeLyric = currentTrack.lyrics[activeLyricIndex] ?? currentTrack.lyrics[0];
  const nextLyric = currentTrack.lyrics[activeLyricIndex + 1];

  const cycleSleepTimer = () => {
    const options: SleepTimerValue[] = [null, 15, 30, 45, 60, 'end-of-song'];
    const idx = options.indexOf(sleepTimerMin);
    const next = options[(idx + 1) % options.length];
    setSleepTimerMin(next);
    showToast(
      next === null
        ? 'Sleep timer off'
        : next === 'end-of-song'
        ? 'Sleep timer: pause at End of Song'
        : `Sleep timer: ${next}m (with gentle fade-out)`
    );
  };

  const handleDeepLinkShare = () => {
    const url = buildDeepLinkUrl({
      sheetUrl,
      trackId: currentTrack.id,
      timeSec: progressSec,
    });
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
    }
    showToast(`Copied deep-link for "${currentTrack.title}" at ${formatTime(progressSec)}`);
  };

  // Cinema / Screensaver Mode (#17)
  if (screensaverActive) {
    return (
      <div
        onClick={() => setScreensaverActive(false)}
        className="fixed inset-0 z-50 bg-black text-white flex flex-col items-center justify-center p-8 cursor-pointer select-none overflow-hidden"
      >
        <ArtworkImg
          src={currentTrack.coverUrl}
          alt={currentTrack.title}
          className="absolute inset-0 w-full h-full object-cover opacity-25 blur-2xl scale-110"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 35% 40%, ${ambientColors.primary}, transparent 60%), radial-gradient(circle at 70% 65%, ${ambientColors.secondary}, transparent 60%)`,
          }}
        />
        <div className="relative z-10 flex flex-col items-center text-center gap-5 max-w-2xl">
          <span className="font-display text-[64px] sm:text-[92px] leading-none font-extralight tracking-tight tabular-nums text-white/90">
            {clockText}
          </span>
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-40 h-40 sm:w-52 sm:h-52 rounded-2xl object-cover shadow-2xl border border-white/15"
          />
          <div>
            <h1 className="font-display text-[28px] sm:text-[38px] font-bold text-white line-clamp-2 break-words">
              {currentTrack.title}
            </h1>
            <p className="font-headline text-[18px] text-white/70 mt-1">{currentTrack.artistName}</p>
          </div>
          <p className="font-caption text-[12px] text-white/45 tracking-widest uppercase mt-2">
            Cinema Screensaver · Tap anywhere to exit
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] relative overflow-x-hidden flex flex-col justify-between px-4 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-8">
      {/* Dynamic Ambient Cinema Glow (Ambilight Mode #15) */}
      <div className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-700">
        {ambilightEnabled ? (
          <>
            <div
              className="absolute top-1/3 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full blur-3xl transition-colors duration-700"
              style={{ background: ambientColors.primary }}
            />
            <div
              className="absolute bottom-1/4 right-1/4 w-[520px] h-[520px] rounded-full blur-3xl transition-colors duration-700"
              style={{ background: ambientColors.secondary }}
            />
          </>
        ) : (
          <div className="absolute top-1/2 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-brand-primary/10 blur-3xl" />
        )}
      </div>

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between max-w-[1280px] w-full mx-auto gap-2 sm:gap-3">
        <button
          type="button"
          onClick={goBack}
          aria-label="Minimize player"
          className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
        >
          <MaterialIcon name="keyboard_arrow_down" className="text-[22px]" />
        </button>

        <div className="text-center min-w-0 flex-1 overflow-hidden px-1">
          <p className="font-caption text-[11px] sm:text-[12px] font-medium text-text-secondary uppercase tracking-wider truncate">
            {currentTrack.source === 'youtube' ? 'YouTube Library' : 'Now Playing'}
          </p>
          <button
            type="button"
            onClick={() =>
              currentTrack.source === 'youtube'
                ? navigate('youtube-library')
                : navigate('album', { id: currentTrack.albumId })
            }
            title={currentTrack.albumTitle}
            className="font-label text-[13px] sm:text-[14px] font-semibold text-text-primary hover:text-brand-primary truncate max-w-full sm:max-w-[420px] block mx-auto"
          >
            {currentTrack.albumTitle}
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setScreensaverActive(true)}
            aria-label="Cinema Screensaver Mode"
            title="Cinema Screensaver Mode"
            className="hidden sm:flex w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
          >
            <MaterialIcon name="tv" className="text-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => setCarModeOpen(true)}
            aria-label="Car Driving Mode"
            title="Car / Driving Mode"
            className="hidden sm:flex w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 items-center justify-center text-text-secondary hover:text-brand-primary transition-colors"
          >
            <MaterialIcon name="directions_car" className="text-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => setGymLockOpen(true)}
            aria-label="Gym Pocket Lock"
            title="Pocket Lock — OLED black touch-locked screen"
            className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3 rounded-full bg-elevated/80 backdrop-blur-xl border border-brand-primary/35 text-brand-primary hover:bg-brand-primary hover:text-on-brand-primary font-label text-[13px] font-semibold transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="fitness_center" className="text-[18px]" />
            <span className="hidden md:inline">Pocket Lock</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('queue')}
            aria-label="Open queue"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
          >
            <MaterialIcon name="queue_music" className="text-[20px]" />
          </button>
        </div>
      </header>

      {/* Main Immersive Stage */}
      <main
        className={`relative z-10 w-full mx-auto my-auto py-3 sm:py-5 lg:py-6 ${
          showLiveVideo && cinemaWide
            ? 'max-w-[1180px] flex flex-col gap-5 lg:gap-6'
            : 'max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 lg:gap-10 items-center'
        }`}
      >
        {/* Left / Top: Live YouTube Video Stage or Album Artwork + Visualizer */}
        <div
          className={`${
            showLiveVideo && cinemaWide
              ? 'w-full'
              : showLiveVideo
              ? 'lg:col-span-7'
              : 'lg:col-span-6'
          } flex flex-col items-center gap-4 min-w-0`}
        >
          {showLiveVideo ? (
            <div
              className={`relative w-full ${
                cinemaWide ? 'max-w-[1040px]' : 'max-w-[680px]'
              } aspect-video rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl`}
            >
              <ArtworkImg
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div id={VIDEO_STAGE_SLOT_ID} className="relative z-10 w-full h-full" />
            </div>
          ) : (
            <div className="relative w-full max-w-[240px] sm:max-w-[320px] lg:max-w-md aspect-square rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-black">
              <ArtworkImg
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="w-full h-full object-cover"
              />
              {/* Spinning Vinyl Emblem + Live Ambient Audio Visualizer (#18) */}
              <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-end justify-between gap-3">
                <div className="flex items-end gap-1 h-7 sm:h-9" aria-hidden="true">
                  {[0.55, 0.9, 0.45, 1.0, 0.65, 0.85, 0.5, 0.95, 0.6].map((h, i) => (
                    <span
                      key={i}
                      style={{
                        height: isPlaying ? `${Math.round(h * 100)}%` : '22%',
                        animationDelay: `${i * 90}ms`,
                        animationDuration: `${(0.75 / playbackSpeed).toFixed(2)}s`,
                      }}
                      className={`w-1.5 rounded-full bg-brand-primary transition-[height] duration-300 ${
                        isPlaying ? 'animate-eq-2' : 'opacity-45'
                      }`}
                    />
                  ))}
                </div>
                <div
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 border-white/25 bg-black/70 flex items-center justify-center ${
                    isPlaying ? 'animate-vinyl-spin' : ''
                  }`}
                  title={isPlaying ? 'Vinyl spinning' : 'Paused'}
                >
                  <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-brand-primary" />
                </div>
              </div>
            </div>
          )}

          {/* Stage Controls: Video/Cover Art, Theater (desktop), Ambilight, Inline Teleprompter */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {hasYouTubeVideo && (
              <div className="inline-flex items-center p-1 rounded-full bg-elevated/80 backdrop-blur-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setStageMode('video')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-label text-[12px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    stageMode === 'video'
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <MaterialIcon name="smart_display" className="text-[16px]" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStageMode('artwork');
                    setCinemaWide(false);
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-label text-[12px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    stageMode === 'artwork'
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <MaterialIcon name="album" className="text-[16px]" />
                  <span>Cover</span>
                </button>
              </div>
            )}

            {showLiveVideo && (
              <button
                type="button"
                onClick={() => setCinemaWide((w) => !w)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  cinemaWide
                    ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                    : 'bg-elevated/80 border-white/10 text-text-secondary hover:text-text-primary'
                }`}
              >
                <MaterialIcon
                  name={cinemaWide ? 'close_fullscreen' : 'open_in_full'}
                  className="text-[15px]"
                />
                <span>{cinemaWide ? 'Split' : 'Theater'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleAmbilight}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                ambilightEnabled
                  ? 'bg-brand-primary/15 border-brand-primary/45 text-brand-primary'
                  : 'bg-elevated/80 border-white/10 text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="auto_awesome" className="text-[15px]" />
              <span>Ambilight</span>
            </button>

            <button
              type="button"
              onClick={() => setTeleprompterOpen((t) => !t)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                teleprompterOpen
                  ? 'bg-brand-primary/15 border-brand-primary/45 text-brand-primary'
                  : 'bg-elevated/80 border-white/10 text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="lyrics" className="text-[15px]" />
              <span>Lyrics</span>
            </button>
          </div>
        </div>

        {/* Right / Bottom: Track Metadata, Controls, A-B Loop, Rating/Tags & Teleprompter */}
        <div
          className={`${
            showLiveVideo && cinemaWide
              ? 'w-full max-w-[820px] mx-auto'
              : showLiveVideo
              ? 'lg:col-span-5'
              : 'lg:col-span-6'
          } min-w-0 flex flex-col gap-5`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 overflow-hidden">
              <h1
                title={currentTrack.title}
                className="font-headline text-[22px] sm:text-[26px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
              >
                {currentTrack.title}
              </h1>
              <button
                type="button"
                onClick={() => navigate('artist', { id: currentTrack.artistId })}
                title={currentTrack.artistName}
                className="font-headline text-[17px] sm:text-[19px] font-semibold text-text-secondary hover:text-brand-primary transition-colors text-left truncate block w-full max-w-full mt-0.5"
              >
                {currentTrack.artistName}
              </button>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack.id)}
                aria-label={isLiked ? 'Unlike track' : 'Like track'}
                className={`w-10 h-10 rounded-full bg-elevated/70 border border-white/10 flex items-center justify-center transition-colors ${
                  isLiked ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <MaterialIcon name="favorite" filled={isLiked} className="text-[20px]" />
              </button>
              <button
                type="button"
                onClick={handleDeepLinkShare}
                aria-label="Share deep-link with timestamp"
                title="Copy shareable link with sheet, track & timestamp"
                className="w-10 h-10 rounded-full bg-elevated/70 border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
              >
                <MaterialIcon name="share" className="text-[19px]" />
              </button>
            </div>
          </div>

          {/* Interactive Progress Bar with A-B Loop Range Marker */}
          <div className="flex flex-col gap-1.5">
            <div className="relative w-full h-5 flex items-center">
              <div className="relative w-full h-2 rounded-full bg-border-subtle overflow-hidden">
                {loopStartPct !== null && loopEndPct !== null && (
                  <div
                    className="absolute inset-y-0 bg-warning/50"
                    style={{
                      left: `${loopStartPct}%`,
                      width: `${Math.max(2, loopEndPct - loopStartPct)}%`,
                    }}
                  />
                )}
                <div
                  className="relative h-full rounded-full bg-brand-primary transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Seek progress"
                min={0}
                max={duration}
                value={Math.floor(progressSec)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="loka-range absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-caption text-[13px] text-text-secondary tabular-nums">
                {formatTime(progressSec)}
              </span>
              <span className="font-caption text-[13px] text-text-secondary tabular-nums">
                {formatTime(currentTrack.durationSec)}
              </span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={`p-2.5 transition-colors ${
                shuffle ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="shuffle" className="text-[23px]" />
            </button>
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="p-2.5 text-text-primary hover:text-brand-primary transition-colors"
            >
              <MaterialIcon name="skip_previous" filled className="text-[32px]" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shadow-xl transition-transform duration-180 hover:scale-105"
            >
              <MaterialIcon
                name={isPlaying ? 'pause' : 'play_arrow'}
                filled
                className="text-[32px]"
              />
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="p-2.5 text-text-primary hover:text-brand-primary transition-colors"
            >
              <MaterialIcon name="skip_next" filled className="text-[32px]" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`p-2.5 transition-colors ${
                repeat !== 'off'
                  ? 'text-brand-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon
                name={repeat === 'one' ? 'repeat_one' : 'repeat'}
                className="text-[23px]"
              />
            </button>
          </div>

          {/* Mobile Quick Studio Bar (keeps phone view uncluttered; full panel always visible on lg+) */}
          <div className="flex lg:hidden items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStudioToolsOpen((v) => !v)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border font-label text-[12px] font-semibold min-h-[42px] transition-colors whitespace-nowrap ${
                studioToolsOpen
                  ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                  : 'bg-surface/80 border-white/10 text-text-primary'
              }`}
            >
              <MaterialIcon name="tune" className="text-[17px]" />
              <span>{studioToolsOpen ? 'Hide Studio Tools' : 'Loop · Speed · Rate'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCarModeOpen(true)}
              aria-label="Car Mode"
              className="px-3.5 py-2.5 rounded-xl bg-surface/80 border border-white/10 text-text-primary font-label text-[12px] font-semibold min-h-[42px] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MaterialIcon name="directions_car" className="text-[17px] text-brand-primary" />
              <span>Car</span>
            </button>
            <button
              type="button"
              onClick={() => setScreensaverActive(true)}
              aria-label="Cinema Screensaver"
              className="w-[42px] h-[42px] rounded-xl bg-surface/80 border border-white/10 text-text-secondary flex items-center justify-center shrink-0"
            >
              <MaterialIcon name="tv" className="text-[18px]" />
            </button>
          </div>

          {/* Power Playback Bar: Skip-to-Hook (#11), A-B Loop (#8), Speed Presets (#9) */}
          <div
            className={`${
              studioToolsOpen ? 'flex' : 'hidden lg:flex'
            } rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-3.5 flex-col gap-3`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={skipToHook}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-primary/15 border border-brand-primary/40 text-brand-primary hover:bg-brand-primary hover:text-on-brand-primary font-label text-[12px] font-semibold transition-colors whitespace-nowrap"
              >
                <MaterialIcon name="bolt" className="text-[15px]" />
                <span>
                  Skip to Hook{' '}
                  {typeof currentTrack.hookSec === 'number'
                    ? `(${formatTime(currentTrack.hookSec)})`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={setLoopPointA}
                className={`px-3 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  abLoop.startSec !== null
                    ? 'bg-warning/20 border-warning/60 text-warning'
                    : 'bg-elevated border-white/10 text-text-secondary hover:text-text-primary'
                }`}
              >
                A{abLoop.startSec !== null ? ` ${formatTime(abLoop.startSec)}` : ''}
              </button>
              <button
                type="button"
                onClick={setLoopPointB}
                className={`px-3 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  abLoop.endSec !== null
                    ? 'bg-warning/20 border-warning/60 text-warning'
                    : 'bg-elevated border-white/10 text-text-secondary hover:text-text-primary'
                }`}
              >
                B{abLoop.endSec !== null ? ` ${formatTime(abLoop.endSec)}` : ''}
              </button>
              {(abLoop.startSec !== null || abLoop.endSec !== null) && (
                <button
                  type="button"
                  onClick={clearAbLoop}
                  className="px-2.5 py-1.5 rounded-full bg-elevated border border-white/10 text-text-secondary hover:text-error font-label text-[12px] font-semibold whitespace-nowrap"
                >
                  Clear Loop
                </button>
              )}
            </div>

            {/* Speed & Pitch Presets (#9) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SPEED_PRESETS.map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setPlaybackSpeed(preset.val)}
                  className={`px-2.5 py-1 rounded-full font-caption text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    playbackSpeed === preset.val
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'bg-elevated/80 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Personal 1-5 Star Rating & Quick Tags (#22) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-0.5" aria-label="Rate this track">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setTrackRating(currentTrack.id, star)}
                    aria-label={`Rate ${star} stars`}
                    className={`p-0.5 transition-colors ${
                      star <= currentRating ? 'text-warning' : 'text-text-muted hover:text-warning/70'
                    }`}
                  >
                    <MaterialIcon
                      name="star"
                      filled={star <= currentRating}
                      className="text-[18px]"
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {QUICK_TAGS.map((tag) => {
                  const has = currentTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTrackTag(currentTrack.id, tag)}
                      className={`px-2 py-0.5 rounded-full font-caption text-[11px] font-medium transition-colors whitespace-nowrap ${
                        has
                          ? 'bg-brand-primary/20 text-brand-primary border border-brand-primary/40'
                          : 'bg-elevated text-text-secondary hover:text-text-primary border border-white/5'
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Inline Synced Lyrics / Notes Teleprompter (#16) or Preview Card */}
          {teleprompterOpen ? (
            <div className="w-full min-w-0 rounded-2xl bg-elevated/75 backdrop-blur-2xl border border-brand-primary/35 p-5 flex flex-col gap-3 max-h-[240px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="font-label text-[13px] font-semibold text-brand-primary uppercase tracking-wider">
                  Synced Teleprompter &amp; Notes
                </span>
                <button
                  type="button"
                  onClick={() => navigate('lyrics')}
                  className="font-caption text-[12px] text-text-secondary hover:text-text-primary"
                >
                  Full Screen →
                </button>
              </div>
              {currentTrack.notes && (
                <p className="font-caption text-[13px] text-text-secondary bg-surface/70 rounded-xl p-3 border border-white/10">
                  {currentTrack.notes}
                </p>
              )}
              <div className="flex flex-col gap-2">
                {currentTrack.lyrics.map((line, idx) => (
                  <button
                    key={`${line.time}-${idx}`}
                    type="button"
                    onClick={() => seekTo(line.time)}
                    className={`text-left font-headline text-[16px] leading-snug transition-colors ${
                      idx === activeLyricIndex
                        ? 'text-brand-primary font-bold'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {line.en}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('lyrics')}
              className="w-full min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-5 flex flex-col gap-1.5 text-left transition-colors"
            >
              <div className="flex items-center justify-between w-full gap-2">
                <span className="font-label text-[13px] font-semibold text-brand-primary">
                  Lyrics &amp; Notes Preview
                </span>
                <MaterialIcon name="open_in_full" className="text-[17px] text-text-secondary shrink-0" />
              </div>
              {activeLyric && (
                <p className="font-headline text-[17px] font-semibold text-text-primary break-words line-clamp-2 w-full">
                  {activeLyric.en}
                </p>
              )}
              {nextLyric && (
                <p className="font-body text-[14px] text-text-secondary break-words line-clamp-1 w-full">
                  {nextLyric.en}
                </p>
              )}
            </button>
          )}
        </div>
      </main>

      {/* Bottom Utility Bar */}
      <footer className="relative z-10 max-w-[1280px] w-full mx-auto flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => setDeviceModalOpen(true)}
          className="flex items-center gap-2 text-success hover:brightness-110 transition min-w-0 max-w-[190px] sm:max-w-[260px]"
        >
          <MaterialIcon name={activeDevice.icon} className="text-[19px] shrink-0" />
          <span className="font-caption text-[12px] sm:text-[13px] font-medium truncate">
            {activeDevice.name}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="hidden sm:flex items-center gap-2 w-32">
            <button
              type="button"
              onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              className="text-text-secondary hover:text-text-primary"
            >
              <MaterialIcon
                name={volume === 0 ? 'volume_off' : 'volume_up'}
                className="text-[20px]"
              />
            </button>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-border-subtle overflow-hidden">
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
            onClick={() => setPomodoroOpen(true)}
            className="font-caption text-[13px] font-medium text-text-secondary hover:text-brand-primary transition-colors inline-flex items-center gap-1"
          >
            <MaterialIcon name="timer" className="text-[16px]" />
            <span>Pomodoro</span>
          </button>

          <button
            type="button"
            onClick={cycleSleepTimer}
            className={`font-caption text-[13px] font-medium transition-colors ${
              sleepTimerMin
                ? 'text-brand-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Sleep:{' '}
            {sleepTimerMin === 'end-of-song'
              ? 'End of Song'
              : sleepTimerRemainingSec !== null
              ? formatTime(sleepTimerRemainingSec)
              : 'Off'}
          </button>
        </div>
      </footer>

      <DevicePickerModal open={deviceModalOpen} onClose={() => setDeviceModalOpen(false)} />
    </div>
  );
};
