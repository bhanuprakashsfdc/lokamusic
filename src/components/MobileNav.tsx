import React from 'react';
import { useLoka } from '../context/LokaContext';
import { USER_PROFILE } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';
import { PWAInstallButton } from './PWAInstallButton';

export const MobileHeader: React.FC = () => {
  const { navigate, setCommandPaletteOpen } = useLoka();
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-canvas/90 backdrop-blur-xl px-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 border-b border-white/5">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="flex items-center gap-2 text-left shrink-0 whitespace-nowrap"
      >
        <div className="w-7 h-7 rounded-full bg-brand-primary flex items-center justify-center text-on-brand-primary shrink-0">
          <MaterialIcon name="graphic_eq" filled className="text-[16px]" />
        </div>
        <span className="font-headline text-[18px] font-bold tracking-tight text-text-primary">
          LOKA
        </span>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Quick Search & Commands"
          className="w-10 h-10 rounded-full bg-elevated/80 border border-white/10 flex items-center justify-center text-text-primary active:scale-95 transition-transform"
        >
          <MaterialIcon name="search" className="text-[19px]" />
        </button>
        <button
          type="button"
          onClick={() => navigate('profile')}
          aria-label="Profile & Wrapped Stats"
          className="w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0"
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
  const {
    route,
    navigate,
    currentTrack,
    isPlaying,
    progressSec,
    togglePlayPause,
    setGymLockOpen,
  } = useLoka();

  const isCurrent = (name: string) => route.name === name;
  const duration = Math.max(1, currentTrack.durationSec);
  const progressPct = Math.min(100, Math.max(0, (progressSec / duration) * 100));

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-2xl border-t border-white/10 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_rgba(0,0,0,0.45)]">
      {/* Hairline Live Progress Indicator */}
      <div className="w-full h-[2px] bg-white/10 overflow-hidden">
        <div
          className="h-full bg-brand-primary transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Slim Docked Mini Player Strip */}
      <div className="px-3 py-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('now-playing')}
          className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden text-left min-h-[40px]"
        >
          <ArtworkImg
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-9 h-9 rounded-lg object-cover shrink-0 border border-white/10"
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className="font-label text-[13px] font-semibold text-text-primary truncate leading-tight">
              {currentTrack.title}
            </p>
            <p className="font-caption text-[11px] text-text-secondary truncate leading-tight mt-0.5">
              {currentTrack.artistName}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setGymLockOpen(true)}
            aria-label="Gym Pocket Lock Mode"
            title="Pocket Lock"
            className="w-10 h-10 rounded-full bg-elevated/90 border border-white/10 text-brand-primary active:scale-95 flex items-center justify-center transition-transform"
          >
            <MaterialIcon name="fitness_center" className="text-[18px]" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary active:scale-95 flex items-center justify-center transition-transform"
          >
            <MaterialIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              filled
              className="text-[20px]"
            />
          </button>
        </div>
      </div>

      {/* Sleek Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="grid grid-cols-4 border-t border-white/5 px-1"
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          aria-current={isCurrent('home') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[46px] py-1 transition-colors ${
            isCurrent('home') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="home" filled={isCurrent('home')} className="text-[20px]" />
          <span className="font-caption text-[10px] font-medium mt-0.5 leading-none">Home</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('search')}
          aria-current={isCurrent('search') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[46px] py-1 transition-colors ${
            isCurrent('search') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="search" filled={isCurrent('search')} className="text-[20px]" />
          <span className="font-caption text-[10px] font-medium mt-0.5 leading-none">Search</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('explore')}
          aria-current={isCurrent('explore') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[46px] py-1 transition-colors ${
            isCurrent('explore') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon name="explore" filled={isCurrent('explore')} className="text-[20px]" />
          <span className="font-caption text-[10px] font-medium mt-0.5 leading-none">Explore</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('library')}
          aria-current={isCurrent('library') ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[46px] py-1 transition-colors ${
            isCurrent('library') ? 'text-brand-primary' : 'text-text-secondary'
          }`}
        >
          <MaterialIcon
            name="library_music"
            filled={isCurrent('library')}
            className="text-[20px]"
          />
          <span className="font-caption text-[10px] font-medium mt-0.5 leading-none">Library</span>
        </button>
      </nav>
    </div>
  );
};
