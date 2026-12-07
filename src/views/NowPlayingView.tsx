import React, { useEffect, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { DevicePickerModal } from '../components/DevicePickerModal';
import { MaterialIcon } from '../components/MaterialIcon';
import { VIDEO_STAGE_SLOT_ID } from '../components/YouTubeAudioBridge';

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
    activeDevice,
    likedTrackIds,
    audioQuality,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    cyclePlaybackSpeed,
    setSleepTimerMin,
    toggleLikeTrack,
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

  // Automatically show video when switching to a YouTube track in fullscreen
  useEffect(() => {
    setStageMode(hasYouTubeVideo ? 'video' : 'artwork');
    if (!hasYouTubeVideo) {
      setCinemaWide(false);
    }
  }, [currentTrack.id, hasYouTubeVideo]);

  const showLiveVideo = hasYouTubeVideo && stageMode === 'video';

  const isLiked = likedTrackIds.includes(currentTrack.id);
  const progressPct = Math.min(100, Math.max(0, (progressSec / currentTrack.durationSec) * 100));

  // Find active lyric snippet for preview card
  const activeLyricIndex = currentTrack.lyrics.reduce((acc, line, idx) => {
    return progressSec >= line.time ? idx : acc;
  }, 0);
  const activeLyric = currentTrack.lyrics[activeLyricIndex] ?? currentTrack.lyrics[0];
  const nextLyric = currentTrack.lyrics[activeLyricIndex + 1];

  const cycleSleepTimer = () => {
    const options: Array<number | null> = [null, 15, 30, 60];
    const next = options[(options.indexOf(sleepTimerMin) + 1) % options.length];
    setSleepTimerMin(next);
    showToast(next ? `Sleep timer set for ${next} min` : 'Sleep timer turned off');
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(
        `Listening to "${currentTrack.title}" by ${currentTrack.artistName} on LOKA`
      );
    }
    showToast(`Copied share link for "${currentTrack.title}"`);
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden flex flex-col justify-between p-6 lg:p-8">
      {/* Ambient Artwork Glow */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-1/2 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-brand-primary/15 blur-3xl" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between max-w-[1280px] w-full mx-auto gap-4">
        <button
          type="button"
          onClick={goBack}
          aria-label="Minimize player"
          className="w-11 h-11 shrink-0 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
        >
          <MaterialIcon name="keyboard_arrow_down" className="text-[22px]" />
        </button>

        <div className="text-center min-w-0 flex-1 overflow-hidden px-1">
          <p className="font-caption text-[12px] font-medium text-text-secondary uppercase tracking-widest truncate">
            {currentTrack.source === 'youtube' ? 'Playing from YouTube Library' : 'Playing from Album'}
          </p>
          <button
            type="button"
            onClick={() =>
              currentTrack.source === 'youtube'
                ? navigate('youtube-library')
                : navigate('album', { id: currentTrack.albumId })
            }
            title={currentTrack.albumTitle}
            className="font-label text-[14px] font-semibold text-text-primary hover:text-brand-primary truncate max-w-[200px] sm:max-w-[420px] block mx-auto"
          >
            {currentTrack.albumTitle}
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-block font-caption text-[13px] font-medium text-brand-primary px-3 py-1.5 rounded-full bg-elevated/70 border border-white/10">
            {currentTrack.source === 'youtube'
              ? 'YouTube Stream'
              : audioQuality === 'Lossless'
              ? 'Lossless 24-bit'
              : `${audioQuality} Audio`}
          </span>
          <button
            type="button"
            onClick={() => navigate('queue')}
            aria-label="Open queue"
            className="w-11 h-11 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
          >
            <MaterialIcon name="queue_music" className="text-[20px]" />
          </button>
        </div>
      </header>

      {/* Main Immersive Stage */}
      <main
        className={`relative z-10 w-full mx-auto my-auto py-5 lg:py-6 ${
          showLiveVideo && cinemaWide
            ? 'max-w-[1180px] flex flex-col gap-6'
            : 'max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center'
        }`}
      >
        {/* Left / Top: Live YouTube Video Stage or Album Artwork */}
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
              {/* Instant artwork poster underneath while YouTube player docks */}
              <ArtworkImg
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              {/* Persistent YouTubeAudioBridge docks its live iframe directly over this slot */}
              <div id={VIDEO_STAGE_SLOT_ID} className="relative z-10 w-full h-full" />
            </div>
          ) : (
            <div className="relative w-full max-w-md aspect-square rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
              <ArtworkImg
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Video / Cover Art & Theater Controls for YouTube Tracks */}
          {hasYouTubeVideo && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center p-1 rounded-full bg-elevated/80 backdrop-blur-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setStageMode('video')}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-[13px] font-semibold transition-colors ${
                    stageMode === 'video'
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <MaterialIcon name="smart_display" className="text-[17px]" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStageMode('artwork');
                    setCinemaWide(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-[13px] font-semibold transition-colors ${
                    stageMode === 'artwork'
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <MaterialIcon name="album" className="text-[17px]" />
                  <span>Cover Art</span>
                </button>
              </div>

              {showLiveVideo && (
                <button
                  type="button"
                  onClick={() => setCinemaWide((w) => !w)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border font-label text-[13px] font-semibold transition-colors ${
                    cinemaWide
                      ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                      : 'bg-elevated/80 border-white/10 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <MaterialIcon
                    name={cinemaWide ? 'close_fullscreen' : 'open_in_full'}
                    className="text-[16px]"
                  />
                  <span>{cinemaWide ? 'Split View' : 'Theater View'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right / Bottom: Track Metadata, Controls & Lyrics Preview */}
        <div
          className={`${
            showLiveVideo && cinemaWide
              ? 'w-full max-w-[820px] mx-auto'
              : showLiveVideo
              ? 'lg:col-span-5'
              : 'lg:col-span-6'
          } min-w-0 flex flex-col gap-6`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 overflow-hidden">
              <h1
                title={currentTrack.title}
                className="font-headline text-[24px] sm:text-[28px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
              >
                {currentTrack.title}
              </h1>
              <button
                type="button"
                onClick={() => navigate('artist', { id: currentTrack.artistId })}
                title={currentTrack.artistName}
                className="font-headline text-[18px] sm:text-[20px] font-semibold text-text-secondary hover:text-brand-primary transition-colors text-left truncate block w-full max-w-full mt-0.5"
              >
                {currentTrack.artistName}
              </button>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack.id)}
                aria-label={isLiked ? 'Unlike track' : 'Like track'}
                className={`w-11 h-11 rounded-full bg-elevated/70 border border-white/10 flex items-center justify-center transition-colors ${
                  isLiked ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <MaterialIcon name="favorite" filled={isLiked} className="text-[22px]" />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share track"
                className="w-11 h-11 rounded-full bg-elevated/70 border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
              >
                <MaterialIcon name="share" className="text-[20px]" />
              </button>
            </div>
          </div>

          {/* Interactive Progress Bar */}
          <div className="flex flex-col gap-2">
            <div className="relative w-full h-5 flex items-center">
              <div className="w-full h-2 rounded-full bg-border-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-primary transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Seek progress"
                min={0}
                max={currentTrack.durationSec}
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
              className={`p-3 transition-colors ${
                shuffle ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon name="shuffle" className="text-[24px]" />
            </button>
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="p-3 text-text-primary hover:text-brand-primary transition-colors"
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
              className="p-3 text-text-primary hover:text-brand-primary transition-colors"
            >
              <MaterialIcon name="skip_next" filled className="text-[32px]" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`p-3 transition-colors ${
                repeat !== 'off'
                  ? 'text-brand-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <MaterialIcon
                name={repeat === 'one' ? 'repeat_one' : 'repeat'}
                className="text-[24px]"
              />
            </button>
          </div>

          {/* Lyrics Preview Card */}
          <button
            type="button"
            onClick={() => navigate('lyrics')}
            className="w-full min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-6 flex flex-col gap-2 text-left transition-colors"
          >
            <div className="flex items-center justify-between w-full gap-2">
              <span className="font-label text-[14px] font-semibold text-brand-primary">
                Lyrics Preview
              </span>
              <MaterialIcon name="open_in_full" className="text-[18px] text-text-secondary shrink-0" />
            </div>
            {activeLyric && (
              <p className="font-headline text-[18px] sm:text-[20px] font-semibold text-text-primary break-words line-clamp-2 w-full">
                {activeLyric.en}
              </p>
            )}
            {nextLyric && (
              <p className="font-body text-[15px] text-text-secondary break-words line-clamp-2 w-full">
                {nextLyric.en}
              </p>
            )}
          </button>
        </div>
      </main>

      {/* Bottom Utility Bar */}
      <footer className="relative z-10 max-w-[1280px] w-full mx-auto flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
        <button
          type="button"
          onClick={() => setDeviceModalOpen(true)}
          className="flex items-center gap-2 text-success hover:brightness-110 transition min-w-0 max-w-full"
        >
          <MaterialIcon name={activeDevice.icon} className="text-[20px] shrink-0" />
          <span className="font-caption text-[13px] font-medium truncate max-w-[260px]">
            {activeDevice.name} · {activeDevice.protocol}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-2 w-36">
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
            onClick={cyclePlaybackSpeed}
            className="font-caption text-[13px] font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            {playbackSpeed.toFixed(playbackSpeed % 1 === 0 ? 1 : 2)}x Speed
          </button>
          <button
            type="button"
            onClick={cycleSleepTimer}
            className="font-caption text-[13px] font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            Sleep Timer: {sleepTimerMin ? `${sleepTimerMin}m` : 'Off'}
          </button>
        </div>
      </footer>

      <DevicePickerModal open={deviceModalOpen} onClose={() => setDeviceModalOpen(false)} />
    </div>
  );
};
