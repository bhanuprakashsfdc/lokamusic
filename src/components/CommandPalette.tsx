import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

/**
 * Global Command Palette (Cmd/Ctrl + K) + Global Media Keyboard Shortcuts:
 * Space (Play/Pause), N (Next), P (Prev), M (Mute), F (Fullscreen Player),
 * L (Like), V (Floating PiP Video), Cmd/Ctrl + K (Command Palette).
 */
export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    catalogTracks,
    catalogArtists,
    playlists,
    currentTrack,
    volume,
    togglePlayPause,
    nextTrack,
    prevTrack,
    setVolume,
    toggleLikeTrack,
    playTrack,
    playSurpriseMe,
    playVibeRadio,
    navigate,
    setGymLockOpen,
    setCarModeOpen,
    setPomodoroOpen,
    pipVideoOpen,
    setPipVideoOpen,
    showToast,
  } = useLoka();

  const [query, setQuery] = useState('');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Global keyboard shortcuts listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
        return;
      }

      if (isTyping || commandPaletteOpen) return;

      const key = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (key === 'n') {
        e.preventDefault();
        nextTrack();
      } else if (key === 'p') {
        e.preventDefault();
        prevTrack();
      } else if (key === 'm') {
        e.preventDefault();
        const nextVol = volume > 0 ? 0 : 0.8;
        setVolume(nextVol);
        showToast(nextVol === 0 ? 'Muted' : 'Unmuted');
      } else if (key === 'f') {
        e.preventDefault();
        navigate('now-playing');
      } else if (key === 'l') {
        e.preventDefault();
        toggleLikeTrack(currentTrack.id);
      } else if (key === 'v' && currentTrack.youtubeVideoId) {
        e.preventDefault();
        setPipVideoOpen(!pipVideoOpen);
      } else if (e.key === '?') {
        e.preventDefault();
        setCommandPaletteOpen(true);
        setShowShortcuts(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandPaletteOpen,
    currentTrack.id,
    currentTrack.youtubeVideoId,
    navigate,
    nextTrack,
    pipVideoOpen,
    prevTrack,
    setCommandPaletteOpen,
    setPipVideoOpen,
    setVolume,
    showToast,
    toggleLikeTrack,
    togglePlayPause,
    volume,
  ]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setShowShortcuts(false);
    }
  }, [commandPaletteOpen]);

  const q = query.trim().toLowerCase();

  const matchingTracks = useMemo(() => {
    if (!q) return catalogTracks.slice(0, 5);
    return catalogTracks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artistName.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q) ||
          (t.sheetTab ?? '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [catalogTracks, q]);

  const matchingArtists = useMemo(() => {
    if (!q) return [];
    return catalogArtists
      .filter((a) => a.name.toLowerCase().includes(q))
      .slice(0, 3);
  }, [catalogArtists, q]);

  const matchingPlaylists = useMemo(() => {
    if (!q) return playlists.slice(0, 3);
    return playlists
      .filter((p) => p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q))
      .slice(0, 4);
  }, [playlists, q]);

  const quickActions = [
    {
      id: 'surprise',
      icon: 'casino',
      label: 'Surprise Me — Random Track Roulette',
      run: () => playSurpriseMe(),
    },
    {
      id: 'gym',
      icon: 'fitness_center',
      label: 'Open Gym Pocket Lock Mode',
      run: () => setGymLockOpen(true),
    },
    {
      id: 'car',
      icon: 'directions_car',
      label: 'Open Car / Driving Mode',
      run: () => setCarModeOpen(true),
    },
    {
      id: 'pomodoro',
      icon: 'timer',
      label: 'Open Pomodoro 25/5 Focus Player',
      run: () => setPomodoroOpen(true),
    },
    {
      id: 'focus-radio',
      icon: 'radio',
      label: 'Start Focus Vibe Radio',
      run: () => playVibeRadio('Focus'),
    },
    {
      id: 'wrapped',
      icon: 'insights',
      label: 'View Local Listening Stats (LOKA Wrapped)',
      run: () => navigate('profile'),
    },
    {
      id: 'settings',
      icon: 'palette',
      label: 'Themes & JSON Vault Backup',
      run: () => navigate('settings'),
    },
  ].filter((a) => !q || a.label.toLowerCase().includes(q));

  if (!commandPaletteOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LOKA Command Palette"
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 pt-12 sm:pt-20"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-surface border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        {/* Search Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <MaterialIcon name="search" className="text-[22px] text-brand-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, playlists, or type a command..."
            className="flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-secondary focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={() => setShowShortcuts((s) => !s)}
            className="px-2.5 py-1 rounded-lg bg-elevated border border-white/10 font-caption text-[11px] font-semibold text-text-secondary hover:text-text-primary shrink-0"
          >
            {showShortcuts ? 'Search' : 'Shortcuts ?'}
          </button>
          <kbd className="hidden sm:inline-block px-2 py-1 rounded bg-elevated border border-white/10 font-mono text-[11px] text-text-muted">
            ESC
          </kbd>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-3 flex flex-col gap-4">
          {showShortcuts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
              {[
                ['Cmd / Ctrl + K', 'Open Command Palette'],
                ['Space', 'Play / Pause'],
                ['N / P', 'Next / Previous Track'],
                ['M', 'Mute / Unmute'],
                ['F', 'Open Fullscreen Player & Video'],
                ['L', 'Like / Unlike Current Track'],
                ['V', 'Toggle Floating PiP Mini Video'],
                ['?', 'Show Keyboard Shortcuts'],
              ].map(([k, desc]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-elevated/70 border border-white/5"
                >
                  <span className="font-body text-[13px] text-text-secondary">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-surface border border-white/10 font-mono text-[11px] text-brand-primary shrink-0">
                    {k}
                  </kbd>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Quick Actions */}
              {quickActions.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Quick Actions
                  </span>
                  {quickActions.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        setCommandPaletteOpen(false);
                        act.run();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <MaterialIcon name={act.icon} className="text-[19px] text-brand-primary shrink-0" />
                      <span className="font-label text-[14px] font-medium text-text-primary truncate">
                        {act.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Songs */}
              {matchingTracks.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Songs
                  </span>
                  {matchingTracks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playTrack(
                          t.id,
                          catalogTracks.map((x) => x.id)
                        );
                        setCommandPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <ArtworkImg
                        src={t.coverUrl}
                        alt={t.title}
                        className="w-9 h-9 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-label text-[14px] font-semibold text-text-primary truncate">
                          {t.title}
                        </p>
                        <p className="font-caption text-[12px] text-text-secondary truncate">
                          {t.artistName} {t.sheetTab ? `· ${t.sheetTab}` : ''}
                        </p>
                      </div>
                      <MaterialIcon name="play_arrow" filled className="text-[18px] text-brand-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Artists & Playlists */}
              {(matchingArtists.length > 0 || matchingPlaylists.length > 0) && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Artists &amp; Playlists
                  </span>
                  {matchingArtists.map((ar) => (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => {
                        navigate('artist', { id: ar.id });
                        setCommandPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <ArtworkImg
                        src={ar.avatarUrl}
                        alt={ar.name}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                      <span className="font-label text-[14px] text-text-primary truncate">
                        {ar.name}
                      </span>
                      <span className="ml-auto font-caption text-[11px] text-text-muted">Artist</span>
                    </button>
                  ))}
                  {matchingPlaylists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        navigate('playlist', { id: pl.id });
                        setCommandPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <ArtworkImg
                        src={pl.coverUrl}
                        alt={pl.title}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <span className="font-label text-[14px] text-text-primary truncate">
                        {pl.title}
                      </span>
                      <span className="ml-auto font-caption text-[11px] text-text-muted">
                        Playlist
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
