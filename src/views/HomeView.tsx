import React, { useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ARTISTS, IMAGES, INDIAN_REGIONS, TRACKS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

export const HomeView: React.FC = () => {
  const {
    navigate,
    goBack,
    goForward,
    canGoBack,
    canGoForward,
    playTrack,
    playList,
    audioQuality,
    hasSheetData,
    youtubeTracks,
    catalogTracks,
    catalogArtists,
    catalogGenres,
    catalogMoods,
    playlists,
    recentlyPlayedIds,
    sheetTabs,
  } = useLoka();

  const [selectedMood, setSelectedMood] = useState<string>(catalogMoods[0] ?? 'Chill');
  const defaultArjun = ARTISTS.find((a) => a.id === 'arjun-verma') ?? ARTISTS[0];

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

  const heroTrack = catalogTracks[0] ?? TRACKS[0];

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

      {/* Editorial Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-white/10 bg-surface min-h-[240px] lg:min-h-[340px] flex items-end p-5 lg:p-8">
        <ArtworkImg
          src={hasSheetData && heroTrack.coverUrl ? heroTrack.coverUrl : IMAGES.heroFeatured}
          alt={hasSheetData ? heroTrack.title : 'LOKA Featured Studio Session'}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-canvas via-canvas/85 to-canvas/20" />
        <div className="relative z-10 w-full min-w-0 max-w-2xl flex flex-col gap-3 lg:gap-4">
          <span className="font-caption text-[12px] lg:text-[13px] font-medium text-brand-primary uppercase tracking-wider">
            {hasSheetData
              ? `Personal Google Sheet · ${youtubeTracks.length} Songs${
                  sheetTabs.length > 1 ? ` · ${sheetTabs.length} Sheets` : ''
                }`
              : 'Featured Editorial · Spatial Audio'}
          </span>
          <h1 className="font-display text-[32px] leading-[34px] tracking-[-0.96px] md:text-[56px] md:leading-[60px] md:tracking-[-2px] font-extrabold text-text-primary uppercase text-balance">
            YOUR WORLD. YOUR RHYTHM.
          </h1>
          <p className="hidden sm:block font-body text-[16px] leading-[24px] text-text-secondary max-w-xl">
            {hasSheetData
              ? `Streaming your synced YouTube library across ${catalogArtists.length} artist${
                  catalogArtists.length === 1 ? '' : 's'
                } and ${catalogGenres.length} genre${catalogGenres.length === 1 ? '' : 's'}.`
              : "Discover music that moves with you. From timeless classics to tomorrow's hits across global and Indian soundscapes."}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                playTrack(
                  heroTrack.id,
                  catalogTracks.map((t) => t.id)
                )
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play Now</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('explore')}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-elevated/70 backdrop-blur-xl border border-white/10 hover:bg-elevated text-text-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
            >
              <span>Explore</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('youtube-library')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-surface/80 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold transition-colors duration-180 min-h-[44px] whitespace-nowrap"
            >
              <MaterialIcon name="smart_display" className="text-[18px] text-brand-primary" />
              <span>YouTube Sheet{youtubeTracks.length > 0 ? ` (${youtubeTracks.length})` : ''}</span>
            </button>
          </div>
        </div>
      </section>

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
