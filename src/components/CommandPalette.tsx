import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';
import { PersonAvatar } from './PersonAvatar';
import { CREDIT_ROLE_META } from '../utils/creditsIndex';
import {
  matchesTokens,
  scoreTrackSearchMatch,
  tokenizeSearchQuery,
} from '../utils/searchMatch';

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
    catalogAlbums,
    creditsIndex,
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

  const trimmed = query.trim();
  const q = trimmed.toLowerCase();
  const tokens = useMemo(() => tokenizeSearchQuery(trimmed), [trimmed]);

  const matchingTracks = useMemo(() => {
    if (tokens.length === 0) return catalogTracks.slice(0, 5);
    const scored: Array<{ track: (typeof catalogTracks)[number]; score: number }> = [];
    for (const t of catalogTracks) {
      const s = scoreTrackSearchMatch(t, trimmed, tokens);
      if (s > 0) scored.push({ track: t, score: s });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 6).map((x) => x.track);
  }, [catalogTracks, tokens, trimmed]);

  const matchingPeople = useMemo(() => {
    if (tokens.length === 0 || !creditsIndex.hasAnyCredits) return [];
    return [
      ...creditsIndex.byRole.hero,
      ...creditsIndex.byRole.heroine,
      ...creditsIndex.byRole.director,
      ...creditsIndex.byRole.singer,
    ]
      .filter((p) => matchesTokens(`${p.name} ${CREDIT_ROLE_META[p.role].label}`, tokens))
      .sort((a, b) => b.songCount - a.songCount)
      .slice(0, 4);
  }, [creditsIndex, tokens]);

  const matchingMovies = useMemo(() => {
    if (tokens.length === 0) return [];
    return catalogAlbums
      .filter(
        (al) =>
          al.audioTag === 'Movie Soundtrack' &&
          matchesTokens(`${al.title} ${al.artistName}`, tokens)
      )
      .slice(0, 4);
  }, [catalogAlbums, tokens]);

  const matchingArtists = useMemo(() => {
    if (tokens.length === 0) return [];
    return catalogArtists.filter((a) => matchesTokens(a.name, tokens)).slice(0, 3);
  }, [catalogArtists, tokens]);

  const matchingPlaylists = useMemo(() => {
    if (tokens.length === 0) return playlists.slice(0, 3);
    return playlists
      .filter((p) => matchesTokens(`${p.title} ${p.subtitle}`, tokens))
      .slice(0, 4);
  }, [playlists, tokens]);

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
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmed) {
                e.preventDefault();
                setCommandPaletteOpen(false);
                navigate('search', { query: trimmed });
              }
            }}
            placeholder="Search songs, Movie, Hero, Heroine, Music Director, Singer, or command..."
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

              {/* Matching Movies */}
              {matchingMovies.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Movies
                  </span>
                  {matchingMovies.map((movie) => (
                    <button
                      key={movie.id}
                      type="button"
                      onClick={() => {
                        navigate('album', { id: movie.id });
                        setCommandPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <ArtworkImg
                        src={movie.coverUrl}
                        alt={movie.title}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <span className="font-label text-[14px] font-medium text-text-primary truncate">
                        {movie.title}
                      </span>
                      <span className="ml-auto font-caption text-[11px] text-text-muted whitespace-nowrap tabular-nums">
                        Movie · {movie.trackIds.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Stars & Credits */}
              {matchingPeople.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="px-2 font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Stars &amp; Music Credits
                  </span>
                  {matchingPeople.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        navigate('spotlight', { id: p.id });
                        setCommandPaletteOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-elevated text-left transition-colors"
                    >
                      <PersonAvatar
                        name={p.name}
                        role={p.role}
                        fallbackCoverUrl={p.fallbackCoverUrl}
                        shape="circle"
                        className="w-8 h-8 shrink-0"
                      />
                      <span className="font-label text-[14px] font-medium text-text-primary truncate">
                        {p.name}
                      </span>
                      <span className="ml-auto font-caption text-[11px] text-text-muted whitespace-nowrap tabular-nums">
                        {CREDIT_ROLE_META[p.role].label} · {p.songCount}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matching Songs */}
              {matchingTracks.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between px-2">
                    <span className="font-caption text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      Songs
                    </span>
                    {trimmed && (
                      <button
                        type="button"
                        onClick={() => {
                          setCommandPaletteOpen(false);
                          navigate('search', { query: trimmed });
                        }}
                        className="font-caption text-[11px] font-semibold text-brand-primary hover:underline"
                      >
                        See all results →
                      </button>
                    )}
                  </div>
                  {matchingTracks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playTrack(
                          t.id,
                          matchingTracks.map((x) => x.id)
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
                          {t.movie ? `${t.movie} · ` : ''}
                          {t.artistName}
                          {t.musicDirectors?.[0] ? ` · ${t.musicDirectors[0]}` : ''}
                          {t.heroes?.[0] ? ` · ${t.heroes[0]}` : ''}
                        </p>
                      </div>
                      <MaterialIcon name="play_arrow" filled className="text-[18px] text-brand-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {/* Jump to full Search page if nothing or user wants full paginated view */}
              {trimmed &&
                matchingTracks.length === 0 &&
                matchingMovies.length === 0 &&
                matchingPeople.length === 0 && (
                  <div className="px-3 py-6 text-center text-text-secondary font-body text-[14px]">
                    No matches found for &ldquo;{trimmed}&rdquo;.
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
