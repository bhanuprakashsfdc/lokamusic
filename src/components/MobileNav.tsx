import React from 'react';
import { useLoka } from '../context/LokaContext';
import { USER_PROFILE } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';
import { PWAInstallButton } from './PWAInstallButton';

export const MobileHeader: React.FC = () => {
  const { navigate, setCarModeOpen, setCommandPaletteOpen } = useLoka();
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-canvas/85 backdrop-blur-xl px-4 py-2.5 flex items-center justify-between border-b border-white/5">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="flex items-center gap-2 text-left"
      >
        <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center text-on-brand-primary">
          <MaterialIcon name="graphic_eq" filled className="text-[18px]" />
        </div>
        <span className="font-headline text-[20px] font-semibold text-text-primary">LOKA</span>
      </button>
      <div className="flex items-center gap-1.5">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={() => setCarModeOpen(true)}
          aria-label="Car Driving Mode"
          className="w-10 h-10 rounded-full bg-elevated/70 flex items-center justify-center text-text-primary"
        >
          <MaterialIcon name="directions_car" className="text-[19px]" />
        </button>
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Quick Search & Commands"
          className="w-10 h-10 rounded-full bg-elevated/70 flex items-center justify-center text-text-primary"
        >
          <MaterialIcon name="search" className="text-[20px]" />
        </button>
        <button
          type="button"
          onClick={() => navigate('profile')}
          aria-label="Profile & Wrapped Stats"
          className="w-10 h-10 rounded-full overflow-hidden border border-white/10"
        >
          <ArtworkImg
            src={USER_PROFILE.avatarUrl}
            alt={USER_PROFILE.name}
            className="w-full h-full object-cover"
          />
        </button>
      </div>
    </header>
  );
};

export const MobileNavAndMiniPlayer: React.FC = () => {
  const { route, navigate, currentTrack, isPlaying, togglePlayPause, setGymLockOpen } = useLoka();

  const isCurrent = (name: string) => route.name === name;

  return (
    <>
      {/* Compact Floating Mini Player (Mobile) */}
      <div className="lg:hidden fixed bottom-[64px] left-3 right-3 z-40 rounded-xl bg-surface/95 backdrop-blur-2xl border border-white/10 p-2 flex items-center justify-between gap-2 shadow-2xl">
        <button
          type="button"
          onClick={() => navigate('now-playing')}
          className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden text-left"
        >
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-10 h-10 rounded-lg object-cover shrink-0"
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className="font-label text-[14px] font-semibold text-text-primary truncate">
              {currentTrack.title}
            </p>
            <p className="font-caption text-[12px] text-text-secondary truncate">
              {currentTrack.artistName}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setGymLockOpen(true)}
          aria-label="Gym Pocket Lock Mode"
          title="Gym Pocket Lock (keep playing with black locked screen)"
          className="w-10 h-10 rounded-full bg-elevated/90 border border-white/10 text-brand-primary hover:bg-elevated flex items-center justify-center shrink-0 transition-colors"
        >
          <MaterialIcon name="fitness_center" className="text-[19px]" />
        </button>
        <button
          type="button"
          onClick={togglePlayPause}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0"
        >
          <MaterialIcon name={isPlaying ? 'pause' : 'play_arrow'} filled className="text-[20px]" />
        </button>
      </div>

      {/* Fixed Bottom Navigation (Mobile) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-2xl border-t border-white/10 flex justify-around py-1.5"
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          aria-current={isCurrent('home') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[44px] ${
            isCurrent('home') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="home" filled={isCurrent('home')} className="text-[22px]" />
          <span className="font-caption text-[11px] font-medium">Home</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('search')}
          aria-current={isCurrent('search') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[44px] ${
            isCurrent('search') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="search" filled={isCurrent('search')} className="text-[22px]" />
          <span className="font-caption text-[11px] font-medium">Search</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('explore')}
          aria-current={isCurrent('explore') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[44px] ${
            isCurrent('explore') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="explore" filled={isCurrent('explore')} className="text-[22px]" />
          <span className="font-caption text-[11px] font-medium">Explore</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('library')}
          aria-current={isCurrent('library') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-w-[64px] min-h-[44px] ${
            isCurrent('library') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon
            name="library_music"
            filled={isCurrent('library')}
            className="text-[22px]"
          />
          <span className="font-caption text-[11px] font-medium">Library</span>
        </button>
      </nav>
    </>
  );
};
