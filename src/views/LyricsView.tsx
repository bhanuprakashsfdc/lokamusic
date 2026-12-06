import React from 'react';
import { useLoka } from '../context/LokaContext';
import { formatTime } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

export const LyricsView: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    progressSec,
    lyricsSize,
    cycleLyricsSize,
    lyricsLang,
    toggleLyricsLang,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    goBack,
  } = useLoka();

  const activeIdx = currentTrack.lyrics.reduce((acc, line, idx) => {
    return progressSec >= line.time ? idx : acc;
  }, 0);

  const sizeClass =
    lyricsSize === 'M'
      ? 'text-[22px] leading-[30px]'
      : lyricsSize === 'XL'
      ? 'text-[32px] md:text-[36px] leading-[44px]'
      : 'text-[26px] md:text-[28px] leading-[36px]';

  return (
    <div className="min-h-screen relative overflow-x-hidden flex flex-col justify-between p-6 lg:p-8">
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[580px] h-[580px] rounded-full bg-brand-primary/10 blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 max-w-[1100px] w-full mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back to Now Playing"
            className="w-11 h-11 shrink-0 rounded-full bg-elevated/70 border border-white/10 flex items-center justify-center text-text-primary hover:bg-elevated transition-colors"
          >
            <MaterialIcon name="arrow_back" className="text-[22px]" />
          </button>
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-12 h-12 shrink-0 rounded-lg object-cover border border-white/10"
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <h1
              title={currentTrack.title}
              className="font-title text-[16px] font-semibold text-text-primary truncate"
            >
              {currentTrack.title}
            </h1>
            <p
              title={`${currentTrack.artistName} · Synced Lyrics`}
              className="font-caption text-[13px] text-text-secondary truncate"
            >
              {currentTrack.artistName} · Synced Lyrics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={cycleLyricsSize}
            className="px-4 py-2 rounded-full bg-elevated/70 border border-white/10 hover:bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px] transition-colors whitespace-nowrap"
          >
            Text Size: {lyricsSize}
          </button>
          <button
            type="button"
            onClick={toggleLyricsLang}
            className="px-4 py-2 rounded-full bg-elevated/70 border border-white/10 hover:bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px] transition-colors whitespace-nowrap"
          >
            {lyricsLang === 'bilingual' ? 'English / Hindi' : 'English Only'}
          </button>
        </div>
      </header>

      {/* Synchronized Lyrics Scroll */}
      <main className="relative z-10 max-w-[840px] w-full mx-auto my-auto py-8 flex flex-col gap-6">
        {currentTrack.lyrics.map((line, idx) => {
          const isActive = idx === activeIdx;
          const isNext = idx === activeIdx + 1;
          return (
            <button
              key={`${line.time}-${idx}`}
              type="button"
              onClick={() => seekTo(line.time)}
              className="w-full min-w-0 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-xl p-1 -m-1 transition-all"
            >
              <p
                className={`font-headline font-bold break-words transition-colors ${sizeClass} ${
                  isActive
                    ? 'text-brand-primary'
                    : isNext
                    ? 'text-text-primary'
                    : 'text-text-secondary group-hover:text-text-primary'
                }`}
              >
                {line.en}
              </p>
              {lyricsLang === 'bilingual' && (
                <p
                  className={`font-body text-[15px] mt-1 break-words transition-colors ${
                    isActive ? 'text-text-primary' : 'text-text-muted group-hover:text-text-secondary'
                  }`}
                >
                  {line.hi}
                </p>
              )}
            </button>
          );
        })}
      </main>

      {/* Minimized Playback Dock */}
      <footer className="relative z-10 max-w-[840px] w-full mx-auto rounded-2xl bg-surface/90 backdrop-blur-2xl border border-white/10 px-6 py-3 flex items-center justify-between gap-4">
        <span className="font-caption text-[13px] text-text-secondary tabular-nums">
          {formatTime(progressSec)}
        </span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous"
            className="text-text-primary hover:text-brand-primary p-1.5 transition-colors"
          >
            <MaterialIcon name="skip_previous" filled className="text-[24px]" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center transition-transform hover:scale-105"
          >
            <MaterialIcon name={isPlaying ? 'pause' : 'play_arrow'} filled className="text-[22px]" />
          </button>
          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next"
            className="text-text-primary hover:text-brand-primary p-1.5 transition-colors"
          >
            <MaterialIcon name="skip_next" filled className="text-[24px]" />
          </button>
        </div>
        <span className="font-caption text-[13px] text-text-secondary tabular-nums">
          {formatTime(currentTrack.durationSec)}
        </span>
      </footer>
    </div>
  );
};
