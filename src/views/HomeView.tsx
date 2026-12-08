import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ARTISTS, formatTime, IMAGES, INDIAN_REGIONS, TRACKS } from '../data/catalog';
import { CreditRole, Track } from '../types/music';
import { prefetchPersonPortraits } from '../utils/personPortraits';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { PersonAvatar } from '../components/PersonAvatar';

const VIBE_RADIOS = [
  { id: 'Focus', icon: 'psychology', label: 'Focus Radio' },
  { id: 'Late Night', icon: 'nights_stay', label: 'Late Night' },
  { id: 'Workout', icon: 'fitness_center', label: 'Workout Pump' },
  { id: 'Chill', icon: 'spa', label: 'Chill Mix' },
];

export const HomeView: React.FC = () => {
  const {
    navigate,
    goBack,
    goForward,
    canGoBack,
    canGoForward,
    currentTrack,
    isPlaying,
    togglePlayPause,
    playTrack,
    playList,
    playVibeRadio,
    playSurpriseMe,
    resumeSession,
    resumeLastSession,
    dismissResumeSession,
    likedTrackIds,
    toggleLikeTrack,
    audioQuality,
    hasSheetData,
    allTracks,
    youtubeTracks,
    catalogTracks,
    catalogArtists,
    catalogGenres,
    catalogMoods,
    creditsIndex,
    playlists,
    recentlyPlayedIds,
    sheetTabs,
  } = useLoka();

  const [selectedMood, setSelectedMood] = useState<string>(catalogMoods[0] ?? 'Chill');
  const [spotlightRole, setSpotlightRole] = useState<CreditRole>('hero');
  const [heroIndex, setHeroIndex] = useState<number>(0);
  const [heroPaused, setHeroPaused] = useState<boolean>(false);
  const defaultArjun = ARTISTS.find((a) => a.id === 'arjun-verma') ?? ARTISTS[0];

  const homeSpotlightPeople = useMemo(() => {
    const list = creditsIndex.byRole[spotlightRole] ?? [];
    if (list.length > 0) return list.slice(0, 10);
    return (creditsIndex.byRole.singer ?? []).slice(0, 10);
  }, [creditsIndex, spotlightRole]);

  useEffect(() => {
    if (homeSpotlightPeople.length === 0) return;
    void prefetchPersonPortraits(
      homeSpotlightPeople.map((p) => ({ name: p.name, role: p.role }))
    );
  }, [homeSpotlightPeople]);

  const recentSheetTracks = useMemo(() => {
    if (!hasSheetData) return [];
    const byId = new Map(youtubeTracks.map((t) => [t.id, t]));
    const picked = recentlyPlayedIds
      .map((id) => byId.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    const seen = new Set(picked.map((t) => t.id));
    for (const t of youtubeTracks) {
      if (picked.length >= 4) break;
      if (!seen.has(t.id)) {
        picked.push(t);
        seen.add(t.id);
      }
    }
    return picked.slice(0, 4);
  }, [hasSheetData, recentlyPlayedIds, youtubeTracks]);

  const featuredSheetPlaylists = useMemo(() => {
    if (!hasSheetData) return [];
    return playlists.slice(0, 3);
  }, [hasSheetData, playlists]);

  const resumeTrack = useMemo(
    () => (resumeSession ? allTracks.find((t) => t.id === resumeSession.trackId) ?? null : null),
    [allTracks, resumeSession]
  );

  // Build Smart Auto-Mixes with 2x2 dynamic artwork collages per Sheet Tab / Artist / Mood (#3)
  const smartAutoMixes = useMemo(() => {
    const mixes: Array<{
      id: string;
      title: string;
      subtitle: string;
      trackIds: string[];
      covers: string[];
    }> = [];

    if (hasSheetData) {
      const tabPlaylists = playlists.filter((p) => p.id.startsWith('sheet-tab-')).slice(0, 4);
      for (const pl of tabPlaylists) {
        const plTracks = pl.trackIds
          .map((id) => youtubeTracks.find((t) => t.id === id))
          .filter((t): t is Track => Boolean(t));
        const covers = plTracks.slice(0, 4).map((t) => t.coverUrl).filter(Boolean);
        while (covers.length > 0 && covers.length < 4) covers.push(covers[0]);
        mixes.push({
          id: pl.id,
          title: `Daily Mix · ${pl.title}`,
          subtitle: `${plTracks.length} songs · Auto-curated from sheet tab`,
          trackIds: pl.trackIds,
          covers: covers.length > 0 ? covers : [pl.coverUrl],
        });
      }
    } else {
      for (const pl of playlists.slice(0, 4)) {
        const plTracks = pl.trackIds
          .map((id) => allTracks.find((t) => t.id === id))
          .filter((t): t is Track => Boolean(t));
        const covers = plTracks.slice(0, 4).map((t) => t.coverUrl).filter(Boolean);
        while (covers.length > 0 && covers.length < 4) covers.push(covers[0]);
        mixes.push({
          id: pl.id,
          title: pl.title,
          subtitle: pl.subtitle,
          trackIds: pl.trackIds,
          covers: covers.length > 0 ? covers : [pl.coverUrl],
        });
      }
    }
    return mixes;
  }, [allTracks, hasSheetData, playlists, youtubeTracks]);

  const topSheetArtist = hasSheetData ? catalogArtists[0] ?? null : null;

  const discoveryCards = useMemo(() => {
    if (!hasSheetData) return [];
    const tabPlaylists = playlists
      .filter((pl) => pl.id.startsWith('sheet-tab-'))
      .map((pl) => ({
        id: pl.id,
        title: pl.title,
        subtitle: pl.subtitle,
      }));
    const genreItems = catalogGenres.map((g) => ({
      id: g.id,
      title: g.name,
      subtitle: g.subtitle,
    }));
    const combined = [...tabPlaylists];
    const seenTitles = new Set(combined.map((c) => c.title.toLowerCase()));
    for (const g of genreItems) {
      if (combined.length >= 6) break;
      if (!seenTitles.has(g.title.toLowerCase())) {
        combined.push(g);
        seenTitles.add(g.title.toLowerCase());
      }
    }
    return combined.slice(0, 6);
  }, [catalogGenres, hasSheetData, playlists]);

  // Dynamically build up to 5 diverse hero spotlight slides from live playback & active catalog
  const heroSlides = useMemo<Track[]>(() => {
    const pool = catalogTracks.length > 0 ? catalogTracks : TRACKS;
    const picked: Track[] = [];
    const seenIds = new Set<string>();
    const seenTabs = new Set<string>();
    const seenArtists = new Set<string>();

    const addTrack = (t: Track) => {
      if (seenIds.has(t.id)) return;
      picked.push(t);
      seenIds.add(t.id);
      if (t.sheetTab) seenTabs.add(t.sheetTab.toLowerCase());
      seenArtists.add(t.artistName.toLowerCase());
    };

    // Prioritize the active track first if it belongs to the active catalog or is currently playing
    if (isPlaying || pool.some((t) => t.id === currentTrack.id)) {
      addTrack(currentTrack);
    }

    // Next, spotlight one track from each distinct Google Sheet tab for variety
    for (const t of pool) {
      if (picked.length >= 5) break;
      if (t.sheetTab && !seenTabs.has(t.sheetTab.toLowerCase())) {
        addTrack(t);
      }
    }

    // Next, spotlight distinct artists
    for (const t of pool) {
      if (picked.length >= 5) break;
      if (!seenArtists.has(t.artistName.toLowerCase())) {
        addTrack(t);
      }
    }

    // Fill remaining slots up to 5
    for (const t of pool) {
      if (picked.length >= 5) break;
      addTrack(t);
    }

    return picked.length > 0 ? picked : [TRACKS[0]];
  }, [catalogTracks, currentTrack, isPlaying]);

  // Snap hero to the newly selected track whenever playback switches songs
  useEffect(() => {
    setHeroIndex(0);
  }, [currentTrack.id, hasSheetData]);

  // Gently auto-rotate featured hero slides unless hovered/focused
  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length]);

  const safeHeroIdx = heroIndex % heroSlides.length;
  const heroTrack = heroSlides[safeHeroIdx] ?? TRACKS[0];
  const isHeroCurrent = currentTrack.id === heroTrack.id;
  const isHeroPlaying = isHeroCurrent && isPlaying;
  const isHeroLiked = likedTrackIds.includes(heroTrack.id);

  const handleHeroPlayClick = () => {
    if (isHeroCurrent) {
      togglePlayPause();
    } else {
      playTrack(
        heroTrack.id,
        catalogTracks.map((t) => t.id)
      );
    }
  };

  const handleHeroWatchClick = () => {
    if (!isHeroCurrent) {
      playTrack(
        heroTrack.id,
        catalogTracks.map((t) => t.id)
      );
    } else if (!isPlaying) {
      togglePlayPause();
    }
    navigate('now-playing');
  };

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {/* Desktop Top Bar */}
      <header className="hidden lg:flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goBack}
            disabled={!canGoBack}
            aria-label="Go back"
            className="w-11 h-11 rounded-full bg-surface/75 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-40 transition-colors"
          >
            <MaterialIcon name="chevron_left" className="text-[20px]" />
          </button>
          <button
            type="button"
            onClick={goForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            className="w-11 h-11 rounded-full bg-surface/75 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-40 transition-colors"
          >
            <MaterialIcon name="chevron_right" className="text-[20px]" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 font-caption text-[13px] font-medium text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="spatial_audio_off" className="text-[16px] text-brand-primary" />
            <span>{audioQuality === 'Lossless' ? 'Lossless 24-bit' : `${audioQuality} Audio`}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-label="Settings"
            className="w-11 h-11 rounded-full bg-surface/75 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
          >
            <MaterialIcon name="tune" className="text-[20px]" />
          </button>
        </div>
      </header>

      {/* Dynamic Spotlight Hero Banner */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
        className="relative rounded-2xl overflow-hidden border border-white/10 bg-surface min-h-[200px] sm:min-h-[260px] lg:min-h-[360px] flex flex-col justify-end p-4 sm:p-5 lg:p-8"
      >
        <ArtworkImg
          src={heroTrack.coverUrl || IMAGES.heroFeatured}
          alt={heroTrack.title}
          className="absolute inset-0 w-full h-full object-cover scale-105 transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-canvas via-canvas/85 to-canvas/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-canvas/90 via-transparent to-canvas/25" />

        <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="w-full min-w-0 max-w-2xl flex flex-col gap-2.5 lg:gap-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-caption text-[12px] lg:text-[13px] font-semibold text-brand-primary uppercase tracking-wider truncate max-w-full">
                <MaterialIcon
                  name={isHeroPlaying ? 'graphic_eq' : 'auto_awesome'}
                  className="text-[16px] shrink-0"
                />
                <span className="truncate">
                  {isHeroPlaying
                    ? `Now Playing${heroTrack.sheetTab ? ` · ${heroTrack.sheetTab}` : ''}`
                    : hasSheetData
                    ? `${heroTrack.sheetTab || 'Featured Spotlight'} · ${youtubeTracks.length} Songs${
                        sheetTabs.length > 1 ? ` · ${sheetTabs.length} Sheets` : ''
                      }`
                    : `Featured Spotlight · ${heroTrack.genre}`}
                </span>
              </span>
            </div>

            <h1
              title={heroTrack.title}
              className="font-display text-[26px] leading-[32px] sm:text-[38px] sm:leading-[44px] lg:text-[48px] lg:leading-[54px] tracking-[-0.03em] font-extrabold text-text-primary line-clamp-2 break-words"
            >
              {heroTrack.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] sm:text-[15px] text-text-secondary min-w-0">
              <button
                type="button"
                onClick={() => navigate('artist', { id: heroTrack.artistId })}
                title={heroTrack.artistName}
                className="font-semibold text-text-primary hover:text-brand-primary transition-colors truncate max-w-[260px]"
              >
                {heroTrack.artistName}
              </button>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[220px]">
                {heroTrack.sheetTab || heroTrack.albumTitle}
              </span>
              {heroTrack.moods[0] && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">
                    ·
                  </span>
                  <span className="hidden sm:inline truncate max-w-[180px]">
                    {heroTrack.moods.slice(0, 2).join(' / ')}
                  </span>
                </>
              )}
            </div>

            {heroTrack.notes && (
              <p className="hidden sm:block font-body text-[14px] leading-[22px] text-text-secondary/90 max-w-xl line-clamp-2 break-words">
                {heroTrack.notes}
              </p>
            )}

            {(heroTrack.heroes?.length ||
              heroTrack.heroines?.length ||
              heroTrack.musicDirectors?.length) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] sm:text-[13px] text-text-secondary">
                {heroTrack.heroes?.[0] && <span>Hero: {heroTrack.heroes[0]}</span>}
                {heroTrack.heroines?.[0] && (
                  <>
                    {heroTrack.heroes?.[0] ? <span aria-hidden="true">·</span> : null}
                    <span>Heroine: {heroTrack.heroines[0]}</span>
                  </>
                )}
                {heroTrack.musicDirectors?.[0] && (
                  <>
                    {heroTrack.heroes?.[0] || heroTrack.heroines?.[0] ? (
                      <span aria-hidden="true">·</span>
                    ) : null}
                    <span>Music: {heroTrack.musicDirectors[0]}</span>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1.5">
              <button
                type="button"
                onClick={handleHeroPlayClick}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
              >
                <MaterialIcon
                  name={isHeroPlaying ? 'pause' : 'play_arrow'}
                  filled
                  className="text-[20px]"
                />
                <span>{isHeroPlaying ? 'Pause' : 'Play Now'}</span>
              </button>

              <button
                type="button"
                onClick={handleHeroWatchClick}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-elevated/80 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
              >
                <MaterialIcon
                  name={heroTrack.youtubeVideoId ? 'smart_display' : 'fullscreen'}
                  className="text-[18px] text-brand-primary"
                />
                <span>{heroTrack.youtubeVideoId ? 'Watch Video' : 'Open Player'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('youtube-library')}
                className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-surface/80 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
              >
                <MaterialIcon name="table_view" className="text-[18px] text-text-secondary" />
                <span>YouTube Sheet{youtubeTracks.length > 0 ? ` (${youtubeTracks.length})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleLikeTrack(heroTrack.id)}
                aria-label={isHeroLiked ? `Unlike ${heroTrack.title}` : `Like ${heroTrack.title}`}
                className={`w-11 h-11 rounded-full bg-surface/80 backdrop-blur-xl border border-white/10 flex items-center justify-center transition-colors shrink-0 ${
                  isHeroLiked
                    ? 'text-brand-primary border-brand-primary/40'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <MaterialIcon name="favorite" filled={isHeroLiked} className="text-[20px]" />
              </button>
            </div>
          </div>

          {/* Interactive Slide Controls */}
          {heroSlides.length > 1 && (
            <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-1">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured tracks">
                {heroSlides.map((slide, idx) => {
                  const active = idx === safeHeroIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Spotlight ${idx + 1}: ${slide.title}`}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        active
                          ? 'w-7 bg-brand-primary'
                          : 'w-2 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label="Previous featured track"
                  className="w-9 h-9 rounded-full bg-surface/75 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:border-brand-primary/50 transition-colors"
                >
                  <MaterialIcon name="chevron_left" className="text-[20px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                  aria-label="Next featured track"
                  className="w-9 h-9 rounded-full bg-surface/75 backdrop-blur-xl border border-white/10 flex items-center justify-center text-text-primary hover:border-brand-primary/50 transition-colors"
                >
                  <MaterialIcon name="chevron_right" className="text-[20px]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Resume Last Listening Session Banner (#20) */}
      {resumeTrack && resumeSession && (
        <section className="rounded-2xl bg-elevated/75 backdrop-blur-xl border border-brand-primary/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <ArtworkImg
              src={resumeTrack.coverUrl}
              alt={resumeTrack.title}
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/10"
            />
            <div className="min-w-0 flex-1">
              <p className="font-caption text-[11px] font-semibold uppercase tracking-wider text-brand-primary">
                Resume Where You Left Off · {formatTime(resumeSession.progressSec)}
              </p>
              <p className="font-title text-[15px] font-semibold text-text-primary truncate">
                {resumeTrack.title} — {resumeTrack.artistName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resumeLastSession}
              className="px-4 py-2 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[13px] font-semibold inline-flex items-center gap-1.5"
            >
              <MaterialIcon name="play_arrow" filled className="text-[18px]" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={dismissResumeSession}
              aria-label="Dismiss resume banner"
              className="w-9 h-9 rounded-full bg-surface/80 text-text-secondary hover:text-text-primary flex items-center justify-center"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>
        </section>
      )}

      {/* Vibe Radio Generator (#1) & Surprise Me Roulette (#2) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-[18px] lg:text-[22px] font-bold tracking-tight text-text-primary">
            Instant Vibe Radios
          </h2>
          <button
            type="button"
            onClick={playSurpriseMe}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-primary/15 border border-brand-primary/45 text-brand-primary hover:bg-brand-primary hover:text-on-brand-primary font-label text-[13px] font-semibold transition-colors min-h-[40px]"
          >
            <MaterialIcon name="casino" className="text-[18px]" />
            <span>Surprise Me</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {VIBE_RADIOS.map((vibe) => (
            <button
              key={vibe.id}
              type="button"
              onClick={() => playVibeRadio(vibe.id)}
              className="min-w-0 rounded-2xl bg-surface/80 hover:bg-elevated border border-white/10 hover:border-brand-primary/50 p-3.5 flex items-center gap-3 text-left transition-colors group"
            >
              <div className="w-10 h-10 rounded-xl bg-brand-primary/15 text-brand-primary group-hover:bg-brand-primary group-hover:text-on-brand-primary flex items-center justify-center shrink-0 transition-colors">
                <MaterialIcon name={vibe.icon} className="text-[20px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-label text-[14px] font-semibold text-text-primary truncate">
                  {vibe.label}
                </p>
                <p className="font-caption text-[11px] text-text-secondary truncate">
                  Endless auto-queue
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Listen by Interest: Hero · Heroine · Music Director · Singer */}
      {creditsIndex.hasAnyCredits && homeSpotlightPeople.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[20px] lg:text-[26px] font-bold tracking-tight text-text-primary">
                Listen by Interest
              </h2>
              <p className="font-caption text-[13px] text-text-secondary">
                Pick a Hero, Heroine, Music Director, or Singer to play their collection
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('explore')}
              className="font-label text-[13px] font-semibold text-brand-primary hover:underline whitespace-nowrap"
            >
              Explore All &amp; Mix Builder
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Browse by star or music credit"
            className="flex items-center gap-1 p-1 rounded-xl bg-surface/90 border border-white/10 w-fit max-w-full overflow-x-auto"
          >
            {(
              [
                { id: 'hero', label: 'Heroes' },
                { id: 'heroine', label: 'Heroines' },
                { id: 'director', label: 'Music Directors' },
                { id: 'singer', label: 'Singers' },
              ] as Array<{ id: CreditRole; label: string }>
            )
              .filter((r) => creditsIndex.byRole[r.id].length > 0)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={spotlightRole === r.id}
                  onClick={() => setSpotlightRole(r.id)}
                  className={`px-3.5 py-2 rounded-lg font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap shrink-0 ${
                    spotlightRole === r.id
                      ? 'bg-brand-primary text-on-brand-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {r.label}
                </button>
              ))}
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-2">
            {homeSpotlightPeople.map((person) => (
              <div
                key={person.id}
                className="group relative shrink-0 w-[148px] sm:w-[164px] rounded-2xl overflow-hidden bg-surface border border-white/10 hover:border-brand-primary/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => navigate('spotlight', { id: person.id })}
                  className="relative aspect-[4/5] w-full overflow-hidden text-left block"
                >
                  <PersonAvatar
                    name={person.name}
                    role={person.role}
                    fallbackCoverUrl={person.fallbackCoverUrl}
                    shape="square"
                    className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 pr-11 flex flex-col gap-0.5">
                    <h3
                      title={person.name}
                      className="font-title text-[14px] font-semibold text-white truncate"
                    >
                      {person.name}
                    </h3>
                    <p className="font-caption text-[11px] text-white/75 truncate tabular-nums">
                      {person.songCount} songs
                      {person.languages[0] ? ` · ${person.languages[0]}` : ''}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playList(person.trackIds, false);
                  }}
                  aria-label={`Play ${person.name} songs`}
                  className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shadow-lg transition-transform active:scale-95"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[19px]" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Smart Auto-Mixes with 2x2 Artwork Collages (#3) */}
      {smartAutoMixes.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[20px] lg:text-[26px] font-bold tracking-tight text-text-primary">
              Smart Daily Auto-Mixes
            </h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-stretch">
            {smartAutoMixes.map((mix) => (
              <div
                key={mix.id}
                className="min-w-0 overflow-hidden group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3.5 flex flex-col gap-2.5 transition-colors"
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-surface">
                  <button
                    type="button"
                    onClick={() => navigate('playlist', { id: mix.id })}
                    className="w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5"
                    aria-label={`Open ${mix.title}`}
                  >
                    {mix.covers.slice(0, 4).map((src, idx) => (
                      <ArtworkImg
                        key={`${mix.id}-c-${idx}`}
                        src={src}
                        alt={mix.title}
                        className="w-full h-full object-cover"
                      />
                    ))}
                  </button>
                  <button
                    type="button"
                    onClick={() => playList(mix.trackIds, true)}
                    aria-label={`Shuffle play ${mix.title}`}
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  >
                    <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('playlist', { id: mix.id })}
                  title={mix.title}
                  className="font-title text-[15px] font-semibold text-text-primary hover:text-brand-primary truncate text-left w-full"
                >
                  {mix.title}
                </button>
                <p className="font-caption text-[12px] text-text-secondary truncate w-full">
                  {mix.subtitle}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recently Played */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[20px] lg:text-[28px] font-bold tracking-tight text-text-primary">
            Recently Played
          </h2>
          <button
            type="button"
            onClick={() => navigate(hasSheetData ? 'youtube-library' : 'queue')}
            className="font-label text-[14px] font-semibold text-text-secondary hover:text-brand-primary transition-colors"
          >
            See all
          </button>
        </div>

        {hasSheetData ? (
          <div className="flex lg:grid lg:grid-cols-4 gap-4 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 items-stretch">
            {recentSheetTracks.map((track) => (
              <div
                key={track.id}
                className="w-40 lg:w-auto min-w-0 overflow-hidden shrink-0 group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3 lg:p-4 flex flex-col gap-2 transition-colors"
              >
                <div className="relative aspect-square rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      playTrack(
                        track.id,
                        youtubeTracks.map((t) => t.id)
                      )
                    }
                    className="w-full h-full block"
                  >
                    <ArtworkImg
                      src={track.coverUrl}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      playTrack(
                        track.id,
                        youtubeTracks.map((t) => t.id)
                      )
                    }
                    aria-label={`Play ${track.title}`}
                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  >
                    <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    playTrack(
                      track.id,
                      youtubeTracks.map((t) => t.id)
                    )
                  }
                  title={track.title}
                  className="font-title text-[16px] font-semibold text-text-primary truncate w-full text-left hover:text-brand-primary"
                >
                  {track.title}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('artist', { id: track.artistId })}
                  title={`${track.artistName}${track.sheetTab ? ` · ${track.sheetTab}` : ''}`}
                  className="font-caption text-[13px] text-text-secondary truncate w-full text-left hover:text-text-primary"
                >
                  {track.artistName}
                  {track.sheetTab ? ` · ${track.sheetTab}` : ''}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex lg:grid lg:grid-cols-4 gap-4 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 items-stretch">
            <div className="w-40 lg:w-auto shrink-0 group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3 lg:p-4 flex flex-col gap-2 transition-colors">
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigate('album', { id: 'midnight-echoes-album' })}
                  className="w-full h-full block"
                >
                  <ArtworkImg
                    src={IMAGES.albumMidnightEchoes}
                    alt="Midnight Echoes"
                    className="w-full h-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => playTrack('midnight-echoes')}
                  aria-label="Play Midnight Echoes"
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('album', { id: 'midnight-echoes-album' })}
                className="font-title text-[16px] font-semibold text-text-primary truncate text-left hover:text-brand-primary"
              >
                Midnight Echoes
              </button>
              <button
                type="button"
                onClick={() => navigate('artist', { id: 'arjun-verma' })}
                className="font-caption text-[13px] text-text-secondary truncate text-left hover:text-text-primary"
              >
                Arjun Verma
              </button>
            </div>

            <div className="w-40 lg:w-auto shrink-0 group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3 lg:p-4 flex flex-col gap-2 transition-colors">
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigate('playlist', { id: 'top-50-india' })}
                  className="w-full h-full block"
                >
                  <ArtworkImg
                    src={IMAGES.playlistTopIndia}
                    alt="Top 50 India"
                    className="w-full h-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => playList(['midnight-echoes', 'neon-bhangra', 'deccan-rain'])}
                  aria-label="Play Top 50 India"
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('playlist', { id: 'top-50-india' })}
                className="font-title text-[16px] font-semibold text-text-primary truncate text-left hover:text-brand-primary"
              >
                Top 50 India
              </button>
              <p className="font-caption text-[13px] text-text-secondary truncate">LOKA Editorial</p>
            </div>

            <div className="w-40 lg:w-auto shrink-0 group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3 lg:p-4 flex flex-col gap-2 transition-colors">
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigate('album', { id: 'deccan-nights' })}
                  className="w-full h-full block"
                >
                  <ArtworkImg
                    src={IMAGES.albumDeccanNights}
                    alt="Deccan Nights"
                    className="w-full h-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => playTrack('deccan-rain')}
                  aria-label="Play Deccan Nights"
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('album', { id: 'deccan-nights' })}
                className="font-title text-[16px] font-semibold text-text-primary truncate text-left hover:text-brand-primary"
              >
                Deccan Nights
              </button>
              <button
                type="button"
                onClick={() => navigate('artist', { id: 'ananya-rao' })}
                className="font-caption text-[13px] text-text-secondary truncate text-left hover:text-text-primary"
              >
                Ananya Rao
              </button>
            </div>

            <div className="w-40 lg:w-auto shrink-0 group rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-3 lg:p-4 flex flex-col gap-2 transition-colors">
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigate('playlist', { id: 'monsoon-lofi' })}
                  className="w-full h-full block"
                >
                  <ArtworkImg
                    src={IMAGES.playlistLofiChill}
                    alt="Monsoon Lo-Fi"
                    className="w-full h-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => playTrack('chai-and-vinyl')}
                  aria-label="Play Monsoon Lo-Fi"
                  className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[22px]" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('playlist', { id: 'monsoon-lofi' })}
                className="font-title text-[16px] font-semibold text-text-primary truncate text-left hover:text-brand-primary"
              >
                Monsoon Lo-Fi
              </button>
              <p className="font-caption text-[13px] text-text-secondary truncate">
                Late Night Beats
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Made For You */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] lg:text-[28px] font-bold tracking-tight text-text-primary">
          Made For You
        </h2>
        {hasSheetData ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-stretch">
            {featuredSheetPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate('playlist', { id: pl.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-left"
              >
                <ArtworkImg
                  src={pl.coverUrl}
                  alt={pl.title}
                  className="aspect-square w-full rounded-xl object-cover"
                />
                <h3
                  title={pl.title}
                  className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
                >
                  {pl.title}
                </h3>
                <p
                  title={pl.subtitle}
                  className="font-caption text-[13px] text-text-secondary truncate w-full"
                >
                  {pl.subtitle}
                </p>
              </button>
            ))}

            {topSheetArtist && (
              <button
                type="button"
                onClick={() => navigate('artist', { id: topSheetArtist.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-center"
              >
                <ArtworkImg
                  src={topSheetArtist.avatarUrl}
                  alt={topSheetArtist.name}
                  className="aspect-square w-full rounded-full object-cover"
                />
                <h3
                  title={topSheetArtist.name}
                  className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
                >
                  {topSheetArtist.name}
                </h3>
                <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                  Top Artist · {topSheetArtist.popularTrackIds.length} song
                  {topSheetArtist.popularTrackIds.length === 1 ? '' : 's'}
                </p>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-stretch">
            <button
              type="button"
              onClick={() => navigate('playlist', { id: 'daily-mix-01' })}
              className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-left"
            >
              <ArtworkImg
                src={IMAGES.albumMonsoonRaga}
                alt="Your Daily Mix 01"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <h3 className="font-title text-[16px] font-semibold text-text-primary truncate w-full">
                Your Daily Mix 01
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Arjun Verma, Ananya Rao
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate('playlist', { id: 'discover-weekly' })}
              className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-left"
            >
              <ArtworkImg
                src={IMAGES.albumIndieHorizon}
                alt="Discover Weekly"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <h3 className="font-title text-[16px] font-semibold text-text-primary truncate w-full">
                Discover Weekly
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Fresh Indie &amp; Acoustic
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate('playlist', { id: 'mood-electric' })}
              className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-left"
            >
              <ArtworkImg
                src={IMAGES.albumNeonBhangra}
                alt="Your Mood: Electric"
                className="aspect-square w-full rounded-xl object-cover"
              />
              <h3 className="font-title text-[16px] font-semibold text-text-primary truncate w-full">
                Your Mood: Electric
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Diljit Kaur, Arjun Verma
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate('artist', { id: defaultArjun.id })}
              className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 transition-colors text-center"
            >
              <ArtworkImg
                src={defaultArjun.avatarUrl}
                alt={defaultArjun.name}
                className="aspect-square w-full rounded-full object-cover"
              />
              <h3 className="font-title text-[16px] font-semibold text-text-primary truncate w-full">
                {defaultArjun.name}
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Top Artist · {defaultArjun.topHours} hrs
              </p>
            </button>
          </div>
        )}
      </section>

      {/* Sheet Tabs & Genre Discovery (or Indian Music Discovery fallback) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[20px] lg:text-[28px] font-bold tracking-tight text-text-primary">
            {hasSheetData ? 'Sheets & Genres Discovery' : 'Indian Music Discovery'}
          </h2>
          <button
            type="button"
            onClick={() => navigate('explore')}
            className="font-label text-[14px] font-semibold text-text-secondary hover:text-brand-primary transition-colors"
          >
            {hasSheetData ? 'Explore all' : 'All regions'}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:gap-4">
          {(hasSheetData ? discoveryCards : INDIAN_REGIONS).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate('playlist', { id: item.id })}
              className="min-w-0 overflow-hidden rounded-2xl bg-surface/80 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-1 transition-colors text-left"
            >
              <span
                title={item.title}
                className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
              >
                {item.title}
              </span>
              <span
                title={item.subtitle}
                className="font-caption text-[13px] text-text-secondary truncate w-full"
              >
                {item.subtitle}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Explore by Mood */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] lg:text-[28px] font-bold tracking-tight text-text-primary">
          Explore by Mood
        </h2>
        <div className="flex flex-wrap gap-2">
          {catalogMoods.map((mood) => {
            const active = selectedMood === mood;
            return (
              <button
                key={mood}
                type="button"
                onClick={() => {
                  setSelectedMood(mood);
                  navigate('explore', { mood });
                }}
                title={mood}
                className={`max-w-[220px] px-5 py-2.5 rounded-full font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center transition-colors ${
                  active
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 text-text-primary'
                }`}
              >
                <span className="truncate">{mood}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
