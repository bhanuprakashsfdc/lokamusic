import React from 'react';
import { useLoka } from '../context/LokaContext';
import { USER_PROFILE } from '../data/catalog';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';
import { PWAInstallButton } from './PWAInstallButton';

export const Sidebar: React.FC = () => {
  const { route, navigate, playlists, pinnedPlaylistIds, setCommandPaletteOpen } = useLoka();

  const isCurrent = (name: string) => route.name === name;
  const pinnedPlaylists = playlists.filter((p) => pinnedPlaylistIds.includes(p.id));

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 p-4 min-h-screen">
      <div className="sticky top-4 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-4 flex flex-col justify-between gap-6 min-h-[calc(100vh-120px)]">
        <div className="flex flex-col gap-6">
          {/* Brand + Quick Command Palette */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-lg"
            >
              <div className="w-9 h-9 rounded-full bg-brand-primary flex items-center justify-center text-on-brand-primary shrink-0">
                <MaterialIcon name="graphic_eq" filled className="text-[20px]" />
              </div>
              <span className="font-headline text-[20px] font-semibold leading-[26px] tracking-tight text-text-primary">
                LOKA
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="Command Palette (Cmd/Ctrl + K)"
              className="px-2 py-1 rounded-lg bg-elevated border border-white/10 font-mono text-[11px] text-text-secondary hover:text-brand-primary transition-colors"
            >
              ⌘K
            </button>
          </div>

          {/* Primary Nav */}
          <nav aria-label="Primary">
            <ul className="flex flex-col gap-1">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  aria-current={isCurrent('home') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('home')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="home" filled={isCurrent('home')} className="text-[20px]" />
                  <span>Home</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('explore')}
                  aria-current={isCurrent('explore') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('explore')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="explore" filled={isCurrent('explore')} className="text-[20px]" />
                  <span>Explore</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('search')}
                  aria-current={isCurrent('search') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('search')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="search" filled={isCurrent('search')} className="text-[20px]" />
                  <span>Search</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('library')}
                  aria-current={isCurrent('library') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('library')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon
                    name="library_music"
                    filled={isCurrent('library')}
                    className="text-[20px]"
                  />
                  <span>Your Library</span>
                </button>
              </li>
            </ul>
          </nav>

          {/* Your Music */}
          <div className="flex flex-col gap-1 pt-2 border-t border-border-subtle">
            <span className="font-caption text-[13px] font-medium text-text-secondary px-4 py-1 uppercase tracking-wider">
              Your Music
            </span>
            <ul className="flex flex-col gap-1">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('liked')}
                  aria-current={isCurrent('liked') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('liked')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="favorite" filled={isCurrent('liked')} className="text-[20px] text-brand-primary" />
                  <span>Liked Songs</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('playlist', { id: 'top-50-india' })}
                  aria-current={isCurrent('playlist') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('playlist')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="queue_music" filled={isCurrent('playlist')} className="text-[20px]" />
                  <span>Playlists</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('queue')}
                  aria-current={isCurrent('queue') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('queue')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon name="history" filled={isCurrent('queue')} className="text-[20px]" />
                  <span>Recently Played</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('youtube-library')}
                  aria-current={isCurrent('youtube-library') ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] ${
                    isCurrent('youtube-library')
                      ? 'bg-brand-primary/15 text-brand-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-elevated/60'
                  }`}
                >
                  <MaterialIcon
                    name="smart_display"
                    filled={isCurrent('youtube-library')}
                    className="text-[20px]"
                  />
                  <span>YouTube Sheet</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Pinned Local Playlists */}
          {pinnedPlaylists.length > 0 && (
            <div className="flex flex-col gap-1 pt-2 border-t border-border-subtle">
              <span className="font-caption text-[12px] font-medium text-text-secondary px-4 py-1 uppercase tracking-wider">
                Pinned Mixes
              </span>
              <ul className="flex flex-col gap-1">
                {pinnedPlaylists.map((pl) => (
                  <li key={pl.id}>
                    <button
                      type="button"
                      onClick={() => navigate('playlist', { id: pl.id })}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-text-secondary hover:text-text-primary hover:bg-elevated/60 text-left transition-colors"
                    >
                      <MaterialIcon name="push_pin" className="text-[15px] text-brand-primary shrink-0" />
                      <span className="font-label text-[13px] truncate">{pl.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* PWA Install + Local Profile Footer */}
        <div className="flex flex-col gap-2">
          <PWAInstallButton />
        <div className="flex items-center gap-2 p-2 rounded-xl bg-elevated/60 hover:bg-elevated border border-white/5 transition-colors duration-180">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left"
          >
            <ArtworkImg
              src={USER_PROFILE.avatarUrl}
              alt={USER_PROFILE.name}
              className="w-10 h-10 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="font-label text-[14px] font-semibold text-text-primary truncate">
                {USER_PROFILE.name}
              </p>
              <p className="font-caption text-[13px] text-text-secondary truncate">
                {USER_PROFILE.tier}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-label="Settings"
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary transition-colors"
          >
            <MaterialIcon name="settings" className="text-[18px]" />
          </button>
        </div>
        </div>
      </div>
    </aside>
  );
};
