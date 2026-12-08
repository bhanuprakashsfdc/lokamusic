import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { PODCASTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';
import { MaterialIcon } from '../components/MaterialIcon';
import { PersonAvatar } from '../components/PersonAvatar';
import { CREDIT_ROLE_META } from '../utils/creditsIndex';
import { prefetchPersonPortraits } from '../utils/personPortraits';
import {
  matchesTokens,
  normalizeSearchText,
  scoreTrackSearchMatch,
  tokenizeSearchQuery,
} from '../utils/searchMatch';

type SearchTab = 'All' | 'Songs' | 'Movies' | 'Stars' | 'Artists' | 'Albums' | 'Playlists' | 'Podcasts';

const ALL_TABS: SearchTab[] = ['All', 'Songs', 'Artists', 'Albums', 'Playlists', 'Podcasts'];
const SHEET_TABS: SearchTab[] = ['All', 'Songs', 'Movies', 'Stars', 'Artists', 'Albums', 'Playlists'];

export const SearchView: React.FC = () => {
  const {
    route,
    navigate,
    hasSheetData,
    catalogTracks,
    catalogArtists,
    catalogAlbums,
    creditsIndex,
    quickSearchTerms,
    currentTrack,
    isPlaying,
    playTrack,
    playList,
    togglePlayPause,
    playlists,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    showToast,
  } = useLoka();

  const [query, setQuery] = useState<string>(
    route.query ?? (hasSheetData ? '' : 'Arjun Verma')
  );
  const [activeTab, setActiveTab] = useState<SearchTab>('All');
  const [isListeningVoice, setIsListeningVoice] = useState(false);

  // Sync query when navigated here with a new route.query (e.g. from Command Palette)
  useEffect(() => {
    if (typeof route.query === 'string') {
      setQuery(route.query);
    }
  }, [route.query]);

  // When Google Sheet data loads, clear the default hardcoded "Arjun Verma" demo query
  useEffect(() => {
    if (hasSheetData && query === 'Arjun Verma' && !route.query) {
      setQuery('');
    }
  }, [hasSheetData, query, route.query]);

  const movieAlbums = useMemo(
    () => catalogAlbums.filter((al) => al.audioTag === 'Movie Soundtrack'),
    [catalogAlbums]
  );

  const visibleTabs = useMemo(() => {
    if (!hasSheetData) return ALL_TABS;
    return SHEET_TABS.filter((t) => {
      if (t === 'Movies' && movieAlbums.length === 0) return false;
      if (t === 'Stars' && !creditsIndex.hasAnyCredits) return false;
      return true;
    });
  }, [creditsIndex.hasAnyCredits, hasSheetData, movieAlbums.length]);

  const trimmedQuery = query.trim();
  const normQuery = useMemo(() => normalizeSearchText(trimmedQuery), [trimmedQuery]);
  const tokens = useMemo(() => tokenizeSearchQuery(trimmedQuery), [trimmedQuery]);

  const matchedTracks = useMemo(() => {
    if (tokens.length === 0) return catalogTracks;
    const scored: Array<{ track: (typeof catalogTracks)[number]; score: number }> = [];
    for (const t of catalogTracks) {
      const s = scoreTrackSearchMatch(t, trimmedQuery, tokens);
      if (s > 0) scored.push({ track: t, score: s });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.track);
  }, [catalogTracks, tokens, trimmedQuery]);

  const allCreditPeople = useMemo(() => {
    if (!creditsIndex.hasAnyCredits) return [];
    return [
      ...creditsIndex.byRole.hero,
      ...creditsIndex.byRole.heroine,
      ...creditsIndex.byRole.director,
      ...creditsIndex.byRole.singer,
    ];
  }, [creditsIndex]);

  const matchedPeople = useMemo(() => {
    if (!creditsIndex.hasAnyCredits) return [];
    if (tokens.length === 0) {
      return [
        ...creditsIndex.byRole.hero.slice(0, 8),
        ...creditsIndex.byRole.heroine.slice(0, 8),
        ...creditsIndex.byRole.director.slice(0, 8),
        ...creditsIndex.byRole.singer.slice(0, 8),
      ];
    }
    return allCreditPeople
      .filter((p) =>
        matchesTokens(`${p.name} ${CREDIT_ROLE_META[p.role].label} ${p.languages.join(' ')}`, tokens)
      )
      .sort((a, b) => {
        const aNorm = normalizeSearchText(a.name);
        const bNorm = normalizeSearchText(b.name);
        const aExact = aNorm === normQuery ? 2 : aNorm.startsWith(normQuery) ? 1 : 0;
        const bExact = bNorm === normQuery ? 2 : bNorm.startsWith(normQuery) ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
        return b.songCount - a.songCount;
      });
  }, [allCreditPeople, creditsIndex, normQuery, tokens]);

  const matchedArtists = useMemo(() => {
    if (tokens.length === 0) return catalogArtists;
    return catalogArtists.filter((a) => matchesTokens(a.name, tokens));
  }, [catalogArtists, tokens]);

  const matchedMovies = useMemo(() => {
    if (movieAlbums.length === 0) return [];
    if (tokens.length === 0) return movieAlbums;
    return movieAlbums
      .filter((al) => matchesTokens(`${al.title} ${al.artistName}`, tokens))
      .sort((a, b) => {
        const aNorm = normalizeSearchText(a.title);
        const bNorm = normalizeSearchText(b.title);
        const aExact = aNorm === normQuery ? 2 : aNorm.startsWith(normQuery) ? 1 : 0;
        const bExact = bNorm === normQuery ? 2 : bNorm.startsWith(normQuery) ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
        return b.trackIds.length - a.trackIds.length;
      });
  }, [movieAlbums, normQuery, tokens]);

  const matchedAlbums = useMemo(() => {
    if (tokens.length === 0) return catalogAlbums;
    return catalogAlbums.filter((al) => matchesTokens(`${al.title} ${al.artistName}`, tokens));
  }, [catalogAlbums, tokens]);

  const matchedPlaylists = useMemo(() => {
    if (tokens.length === 0) return playlists;
    return playlists.filter((pl) =>
      matchesTokens(`${pl.title} ${pl.subtitle} ${pl.description} ${pl.tag}`, tokens)
    );
  }, [playlists, tokens]);

  const matchedPodcasts = useMemo(() => {
    if (hasSheetData) return [];
    if (tokens.length === 0) return PODCASTS;
    return PODCASTS.filter((p) => matchesTokens(`${p.title} ${p.host} ${p.episode}`, tokens));
  }, [hasSheetData, tokens]);

  // Lazy pagination per tab so Search NEVER renders 1,000+ DOM nodes at once
  const resetKey = `${activeTab}|${normQuery}`;
  const songsPage = useLazyPagination(matchedTracks, {
    initialSize: 25,
    pageSize: 25,
    resetKey,
  });
  const moviesPage = useLazyPagination(matchedMovies, {
    initialSize: 24,
    pageSize: 24,
    resetKey,
  });
  const starsPage = useLazyPagination(matchedPeople, {
    initialSize: 24,
    pageSize: 24,
    resetKey,
  });
  const artistsPage = useLazyPagination(matchedArtists, {
    initialSize: 24,
    pageSize: 24,
    resetKey,
  });
  const albumsPage = useLazyPagination(matchedAlbums, {
    initialSize: 24,
    pageSize: 24,
    resetKey,
  });
  const playlistsPage = useLazyPagination(matchedPlaylists, {
    initialSize: 24,
    pageSize: 24,
    resetKey,
  });

  // Batch prefetch portraits only for currently visible matched stars
  const visibleStarsForPrefetch = useMemo(
    () => (activeTab === 'Stars' ? starsPage.visibleItems : matchedPeople.slice(0, 8)),
    [activeTab, matchedPeople, starsPage.visibleItems]
  );

  useEffect(() => {
    if (visibleStarsForPrefetch.length === 0) return;
    void prefetchPersonPortraits(
      visibleStarsForPrefetch.map((p) => ({ name: p.name, role: p.role }))
    );
  }, [visibleStarsForPrefetch]);

  const topMovie = normQuery ? matchedMovies[0] ?? null : null;
  const topPerson = normQuery ? matchedPeople[0] ?? null : null;
  const topArtist = matchedArtists[0] ?? null;
  const topTrack = matchedTracks[0] ?? null;

  const preferMovieAsTop =
    Boolean(normQuery) &&
    topMovie !== null &&
    normalizeSearchText(topMovie.title).includes(normQuery) &&
    (!topPerson || normalizeSearchText(topPerson.name) !== normQuery);

  const preferPersonAsTop =
    !preferMovieAsTop &&
    Boolean(normQuery) &&
    topPerson !== null &&
    normalizeSearchText(topPerson.name).includes(normQuery);

  const preferTrackAsTop =
    !preferMovieAsTop &&
    !preferPersonAsTop &&
    Boolean(normQuery) &&
    topTrack !== null &&
    normalizeSearchText(topTrack.title).includes(normQuery) &&
    (!topArtist || !normalizeSearchText(topArtist.name).startsWith(normQuery));

  const handleSearchChip = (term: string) => {
    setQuery(term);
    addRecentSearch(term);
  };

  const handleVoiceSearch = () => {
    setIsListeningVoice(true);
    const dynamicSamples = hasSheetData
      ? [
          ...creditsIndex.byRole.hero.slice(0, 3).map((p) => p.name),
          ...creditsIndex.byRole.director.slice(0, 2).map((p) => p.name),
          ...catalogTracks.slice(0, 3).map((t) => t.title),
        ].filter(Boolean)
      : ['Deccan Nights', 'Monsoon Raga', 'Neon Bhangra', 'Ananya Rao'];
    const pool = dynamicSamples.length > 0 ? dynamicSamples : ['Pop'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    window.setTimeout(() => {
      setIsListeningVoice(false);
      setQuery(pick);
      addRecentSearch(pick);
      showToast(`Voice search matched "${pick}"`);
    }, 700);
  };

  const allTabSongsPreview = matchedTracks.slice(0, 6);
  const allTabQueueIds = useMemo(() => matchedTracks.map((t) => t.id), [matchedTracks]);

  const tabCounts: Partial<Record<SearchTab, number>> = {
    Songs: matchedTracks.length,
    Movies: matchedMovies.length,
    Stars: matchedPeople.length,
    Artists: matchedArtists.length,
    Albums: matchedAlbums.length,
    Playlists: matchedPlaylists.length,
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Search Bar & Filter Tabs */}
      <header className="flex flex-col gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmedQuery) addRecentSearch(trimmedQuery);
          }}
          className="relative flex items-center max-w-2xl"
        >
          <MaterialIcon
            name="search"
            className="absolute left-4 text-text-secondary text-[22px] pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              hasSheetData
                ? 'Search song, Movie, Hero, Heroine, Music Director, Singer, or language...'
                : 'Search songs, artists, albums, playlists...'
            }
            aria-label="Search songs, movies, heroes, heroines, music directors, singers"
            className="w-full rounded-full bg-elevated/75 backdrop-blur-xl border border-white/10 pl-12 pr-24 py-3.5 text-[16px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:ring-1 focus:ring-brand-primary focus:outline-none min-h-[48px]"
          />
          <div className="absolute right-3 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="p-2 text-text-secondary hover:text-text-primary rounded-full"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            )}
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label="Voice search"
              className={`p-2 rounded-full transition-colors ${
                isListeningVoice
                  ? 'text-success animate-pulse'
                  : 'text-brand-primary hover:text-brand-hover'
              }`}
            >
              <MaterialIcon name="mic" className="text-[20px]" />
            </button>
          </div>
        </form>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {visibleTabs.map((tab) => {
            const active = activeTab === tab;
            const cnt = tabCounts[tab];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-full font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                {tab}
                {normQuery && typeof cnt === 'number' ? ` (${cnt})` : ''}
              </button>
            );
          })}
        </div>
      </header>

      {/* Matching Stars & Credits strip in All tab */}
      {normQuery && matchedPeople.length > 0 && activeTab === 'All' && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Stars &amp; Music Credits
            </h2>
            {matchedPeople.length > 8 && (
              <button
                type="button"
                onClick={() => setActiveTab('Stars')}
                className="font-label text-[13px] font-semibold text-brand-primary hover:underline whitespace-nowrap"
              >
                See all {matchedPeople.length}
              </button>
            )}
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {matchedPeople.slice(0, 8).map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => navigate('spotlight', { id: person.id })}
                className="shrink-0 w-[210px] rounded-2xl bg-surface/80 border border-white/10 hover:border-brand-primary/50 p-3 flex items-center gap-3 text-left transition-colors"
              >
                <PersonAvatar
                  name={person.name}
                  role={person.role}
                  fallbackCoverUrl={person.fallbackCoverUrl}
                  shape="circle"
                  className="w-12 h-12 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-title text-[14px] font-semibold text-text-primary truncate">
                    {person.name}
                  </p>
                  <p className="font-caption text-[12px] text-text-secondary truncate tabular-nums">
                    {CREDIT_ROLE_META[person.role].label} · {person.songCount} songs
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Matching Movies strip in All tab */}
      {normQuery && matchedMovies.length > 0 && activeTab === 'All' && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Movies
            </h2>
            {matchedMovies.length > 8 && (
              <button
                type="button"
                onClick={() => setActiveTab('Movies')}
                className="font-label text-[13px] font-semibold text-brand-primary hover:underline whitespace-nowrap"
              >
                See all {matchedMovies.length}
              </button>
            )}
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {matchedMovies.slice(0, 8).map((movie) => (
              <button
                key={movie.id}
                type="button"
                onClick={() => navigate('album', { id: movie.id })}
                className="shrink-0 w-[230px] rounded-2xl bg-surface/80 border border-white/10 hover:border-brand-primary/50 p-3 flex items-center gap-3 text-left transition-colors"
              >
                <ArtworkImg
                  src={movie.coverUrl}
                  alt={movie.title}
                  className="w-12 h-12 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-title text-[14px] font-semibold text-text-primary truncate">
                    {movie.title}
                  </p>
                  <p className="font-caption text-[12px] text-text-secondary truncate tabular-nums">
                    Movie · {movie.trackIds.length} {movie.trackIds.length === 1 ? 'song' : 'songs'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Top Result + Songs Split (All or Songs) */}
      {(activeTab === 'All' || activeTab === 'Songs') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {activeTab === 'All' && (
            <div className="lg:col-span-5 min-w-0 flex flex-col gap-4">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Top Result
              </h2>
              {preferMovieAsTop && topMovie ? (
                <div className="rounded-2xl overflow-hidden bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-5 sm:p-6 flex flex-col gap-4 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigate('album', { id: topMovie.id })}
                    className="w-24 h-24 rounded-2xl overflow-hidden border border-white/10 text-left shrink-0"
                  >
                    <ArtworkImg
                      src={topMovie.coverUrl}
                      alt={topMovie.title}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex items-end justify-between gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate('album', { id: topMovie.id })}
                      className="text-left min-w-0 flex-1 overflow-hidden"
                    >
                      <h3
                        title={topMovie.title}
                        className="font-headline text-[22px] sm:text-[26px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
                      >
                        {topMovie.title}
                      </h3>
                      <p className="font-body text-[14px] text-text-secondary truncate mt-1 tabular-nums">
                        Movie Soundtrack · {topMovie.trackIds.length}{' '}
                        {topMovie.trackIds.length === 1 ? 'song' : 'songs'}
                        {topMovie.artistName ? ` · ${topMovie.artistName}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => playList(topMovie.trackIds, false)}
                      aria-label={`Play ${topMovie.title} soundtrack`}
                      className="w-12 h-12 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shrink-0 transition-transform hover:scale-105"
                    >
                      <MaterialIcon name="play_arrow" filled className="text-[24px]" />
                    </button>
                  </div>
                </div>
              ) : preferPersonAsTop && topPerson ? (
                <div className="rounded-2xl overflow-hidden bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-5 sm:p-6 flex flex-col gap-4 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigate('spotlight', { id: topPerson.id })}
                    className="w-24 h-24 rounded-2xl overflow-hidden border border-white/10 text-left shrink-0"
                  >
                    <PersonAvatar
                      name={topPerson.name}
                      role={topPerson.role}
                      fallbackCoverUrl={topPerson.fallbackCoverUrl}
                      shape="square"
                      className="w-full h-full"
                    />
                  </button>
                  <div className="flex items-end justify-between gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate('spotlight', { id: topPerson.id })}
                      className="text-left min-w-0 flex-1 overflow-hidden"
                    >
                      <h3
                        title={topPerson.name}
                        className="font-headline text-[22px] sm:text-[26px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
                      >
                        {topPerson.name}
                      </h3>
                      <p className="font-body text-[14px] text-text-secondary truncate mt-1 tabular-nums">
                        {CREDIT_ROLE_META[topPerson.role].label} · {topPerson.songCount} songs
                        {topPerson.languages[0] ? ` · ${topPerson.languages[0]}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => playList(topPerson.trackIds, false)}
                      aria-label={`Play ${topPerson.name} collection`}
                      className="w-12 h-12 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shrink-0 transition-transform hover:scale-105"
                    >
                      <MaterialIcon name="play_arrow" filled className="text-[24px]" />
                    </button>
                  </div>
                </div>
              ) : topTrack && (preferTrackAsTop || !topArtist) ? (
                <div className="rounded-2xl overflow-hidden bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-5 sm:p-6 flex flex-col gap-4">
                  <ArtworkImg
                    src={topTrack.coverUrl}
                    alt={topTrack.title}
                    className="w-24 h-24 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="flex items-end justify-between gap-4 min-w-0">
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <h3
                        title={topTrack.title}
                        className="font-headline text-[22px] sm:text-[26px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
                      >
                        {topTrack.title}
                      </h3>
                      <p
                        title={`Song · ${topTrack.movie ? `${topTrack.movie} · ` : ''}${topTrack.artistName}${topTrack.sheetTab ? ` · ${topTrack.sheetTab}` : ''}`}
                        className="font-body text-[15px] text-text-secondary truncate mt-1"
                      >
                        Song
                        {topTrack.movie ? ` · ${topTrack.movie}` : ''}
                        {' · '}
                        {topTrack.artistName}
                        {!topTrack.movie && topTrack.sheetTab ? ` · ${topTrack.sheetTab}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playTrack(topTrack.id, allTabQueueIds)}
                      aria-label={`Play ${topTrack.title}`}
                      className="w-12 h-12 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shrink-0 transition-transform hover:scale-105"
                    >
                      <MaterialIcon name="play_arrow" filled className="text-[24px]" />
                    </button>
                  </div>
                </div>
              ) : topArtist ? (
                <div className="rounded-2xl overflow-hidden bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-5 sm:p-6 flex flex-col gap-4 transition-colors">
                  <button
                    type="button"
                    onClick={() => navigate('artist', { id: topArtist.id })}
                    className="w-24 h-24 rounded-full overflow-hidden border border-white/10 text-left shrink-0"
                  >
                    <ArtworkImg
                      src={topArtist.avatarUrl}
                      alt={topArtist.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="flex items-end justify-between gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate('artist', { id: topArtist.id })}
                      className="text-left min-w-0 flex-1 overflow-hidden"
                    >
                      <h3
                        title={topArtist.name}
                        className="font-headline text-[22px] sm:text-[26px] leading-snug font-bold text-text-primary line-clamp-2 break-words"
                      >
                        {topArtist.name}
                      </h3>
                      <p className="font-body text-[15px] text-text-secondary truncate mt-1">
                        Artist · {topArtist.monthlyListeners}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        playTrack(topArtist.popularTrackIds[0], topArtist.popularTrackIds)
                      }
                      aria-label={`Play ${topArtist.name}`}
                      className="w-12 h-12 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shrink-0 transition-transform hover:scale-105"
                    >
                      <MaterialIcon name="play_arrow" filled className="text-[24px]" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-surface/75 border border-white/10 p-6 text-text-secondary break-words">
                  No direct top match for &ldquo;{query}&rdquo;. Try another keyword below.
                </div>
              )}
            </div>
          )}

          <div
            className={`${
              activeTab === 'All' ? 'lg:col-span-7' : 'lg:col-span-12'
            } min-w-0 flex flex-col gap-4`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
                Songs{normQuery ? ` (${matchedTracks.length})` : ''}
              </h2>
              {activeTab === 'All' && matchedTracks.length > 6 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('Songs')}
                  className="font-label text-[13px] font-semibold text-brand-primary hover:underline whitespace-nowrap"
                >
                  View all {matchedTracks.length} songs
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle overflow-hidden">
              {matchedTracks.length === 0 ? (
                <p className="p-6 font-body text-[15px] text-text-secondary break-words">
                  No songs matched &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <>
                  {(activeTab === 'Songs' ? songsPage.visibleItems : allTabSongsPreview).map(
                    (track) => {
                      const active = currentTrack.id === track.id;
                      return (
                        <div
                          key={track.id}
                          className={`flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 transition-colors overflow-hidden ${
                            active ? 'bg-brand-primary/10' : 'hover:bg-elevated/50'
                          }`}
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden">
                            <ArtworkImg
                              src={track.coverUrl}
                              alt={track.title}
                              className="w-12 h-12 rounded-md object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <button
                                type="button"
                                onClick={() => playTrack(track.id, allTabQueueIds)}
                                title={track.title}
                                className={`font-title text-[16px] font-semibold truncate block w-full text-left ${
                                  active
                                    ? 'text-brand-primary'
                                    : 'text-text-primary hover:text-brand-primary'
                                }`}
                              >
                                {track.title}
                              </button>
                              <p
                                title={`${track.movie ? `${track.movie} · ` : ''}${track.artistName} · ${track.sheetTab || track.albumTitle}`}
                                className="font-caption text-[13px] text-text-secondary truncate"
                              >
                                {track.movie ? `${track.movie} · ` : ''}
                                {track.artistName}
                                {track.musicDirectors?.[0] ? ` · ${track.musicDirectors[0]}` : ''}
                                {track.heroes?.[0] ? ` · ${track.heroes[0]}` : ''}
                                {!track.movie && !track.heroes?.[0] && (track.sheetTab || track.albumTitle)
                                  ? ` · ${track.sheetTab || track.albumTitle}`
                                  : ''}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                            <span className="font-caption text-[13px] text-text-secondary tabular-nums">
                              {Math.floor(track.durationSec / 60)}:
                              {(track.durationSec % 60).toString().padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                active
                                  ? togglePlayPause()
                                  : playTrack(track.id, allTabQueueIds)
                              }
                              aria-label={
                                active && isPlaying
                                  ? `Pause ${track.title}`
                                  : `Play ${track.title}`
                              }
                              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                                active
                                  ? 'bg-brand-primary text-on-brand-primary'
                                  : 'bg-elevated text-text-primary hover:bg-brand-primary hover:text-on-brand-primary'
                              }`}
                            >
                              <MaterialIcon
                                name={active && isPlaying ? 'pause' : 'play_arrow'}
                                filled
                                className="text-[18px]"
                              />
                            </button>
                          </div>
                        </div>
                      );
                    }
                  )}

                  {activeTab === 'Songs' && (
                    <LazyLoadFooter
                      visibleCount={songsPage.visibleCount}
                      totalCount={songsPage.totalCount}
                      hasMore={songsPage.hasMore}
                      pageSize={songsPage.pageSize}
                      itemLabel="songs"
                      onLoadMore={songsPage.loadMore}
                      sentinelRef={songsPage.sentinelRef}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Movies tab (Lazy Paginated) */}
      {activeTab === 'Movies' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
            Movie Soundtracks ({matchedMovies.length})
          </h2>
          {matchedMovies.length === 0 ? (
            <p className="font-body text-[15px] text-text-secondary">
              No movies matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {moviesPage.visibleItems.map((movie) => (
                  <button
                    key={movie.id}
                    type="button"
                    onClick={() => navigate('album', { id: movie.id })}
                    className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors"
                  >
                    <ArtworkImg
                      src={movie.coverUrl}
                      alt={movie.title}
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <h3
                      title={movie.title}
                      className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
                    >
                      {movie.title}
                    </h3>
                    <p
                      title={`${movie.trackIds.length} songs · ${movie.artistName}`}
                      className="font-caption text-[13px] text-text-secondary truncate w-full tabular-nums"
                    >
                      {movie.trackIds.length}{' '}
                      {movie.trackIds.length === 1 ? 'song' : 'songs'}
                      {movie.artistName ? ` · ${movie.artistName}` : ''}
                    </p>
                  </button>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={moviesPage.visibleCount}
                totalCount={moviesPage.totalCount}
                hasMore={moviesPage.hasMore}
                pageSize={moviesPage.pageSize}
                itemLabel="movies"
                onLoadMore={moviesPage.loadMore}
                sentinelRef={moviesPage.sentinelRef}
              />
            </>
          )}
        </section>
      )}

      {/* Stars & Credits tab (Lazy Paginated) */}
      {activeTab === 'Stars' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
            Heroes, Heroines, Music Directors &amp; Singers ({matchedPeople.length})
          </h2>
          {matchedPeople.length === 0 ? (
            <p className="font-body text-[15px] text-text-secondary">
              No stars or credits matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {starsPage.visibleItems.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => navigate('spotlight', { id: person.id })}
                    className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col items-center gap-3 transition-colors"
                  >
                    <PersonAvatar
                      name={person.name}
                      role={person.role}
                      fallbackCoverUrl={person.fallbackCoverUrl}
                      shape="circle"
                      className="w-24 h-24 shrink-0"
                    />
                    <h3
                      title={person.name}
                      className="font-title text-[15px] font-semibold text-text-primary truncate w-full text-center"
                    >
                      {person.name}
                    </h3>
                    <p className="font-caption text-[12px] text-text-secondary truncate w-full text-center tabular-nums">
                      {CREDIT_ROLE_META[person.role].label} · {person.songCount} songs
                    </p>
                  </button>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={starsPage.visibleCount}
                totalCount={starsPage.totalCount}
                hasMore={starsPage.hasMore}
                pageSize={starsPage.pageSize}
                itemLabel="profiles"
                onLoadMore={starsPage.loadMore}
                sentinelRef={starsPage.sentinelRef}
              />
            </>
          )}
        </section>
      )}

      {/* Artists tab (Lazy Paginated) */}
      {activeTab === 'Artists' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
            Artists ({matchedArtists.length})
          </h2>
          {matchedArtists.length === 0 ? (
            <p className="font-body text-[15px] text-text-secondary">
              No artists matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {artistsPage.visibleItems.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate('artist', { id: a.id })}
                    className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col items-center gap-3 transition-colors"
                  >
                    <ArtworkImg
                      src={a.avatarUrl}
                      alt={a.name}
                      className="w-24 h-24 rounded-full object-cover"
                    />
                    <h3
                      title={a.name}
                      className="font-title text-[16px] font-semibold text-text-primary truncate w-full text-center"
                    >
                      {a.name}
                    </h3>
                    <p className="font-caption text-[13px] text-text-secondary truncate w-full text-center">
                      {a.monthlyListeners}
                    </p>
                  </button>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={artistsPage.visibleCount}
                totalCount={artistsPage.totalCount}
                hasMore={artistsPage.hasMore}
                pageSize={artistsPage.pageSize}
                itemLabel="artists"
                onLoadMore={artistsPage.loadMore}
                sentinelRef={artistsPage.sentinelRef}
              />
            </>
          )}
        </section>
      )}

      {/* Albums tab (Lazy Paginated) */}
      {activeTab === 'Albums' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
            {hasSheetData ? 'Sheet Collections & Essentials' : 'Albums'} ({matchedAlbums.length})
          </h2>
          {matchedAlbums.length === 0 ? (
            <p className="font-body text-[15px] text-text-secondary">
              No albums matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {albumsPage.visibleItems.map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => navigate('album', { id: al.id })}
                    className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors"
                  >
                    <ArtworkImg
                      src={al.coverUrl}
                      alt={al.title}
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <h3
                      title={al.title}
                      className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
                    >
                      {al.title}
                    </h3>
                    <p
                      title={`${al.artistName} · ${al.trackIds.length} tracks`}
                      className="font-caption text-[13px] text-text-secondary truncate w-full"
                    >
                      {al.artistName} · {al.trackIds.length} tracks
                    </p>
                  </button>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={albumsPage.visibleCount}
                totalCount={albumsPage.totalCount}
                hasMore={albumsPage.hasMore}
                pageSize={albumsPage.pageSize}
                itemLabel="collections"
                onLoadMore={albumsPage.loadMore}
                sentinelRef={albumsPage.sentinelRef}
              />
            </>
          )}
        </section>
      )}

      {/* Playlists tab (Lazy Paginated) */}
      {activeTab === 'Playlists' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary tabular-nums">
            Playlists ({matchedPlaylists.length})
          </h2>
          {matchedPlaylists.length === 0 ? (
            <p className="font-body text-[15px] text-text-secondary">
              No playlists matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {playlistsPage.visibleItems.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => navigate('playlist', { id: pl.id })}
                    className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors"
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
                      title={pl.subtitle || pl.curator}
                      className="font-caption text-[13px] text-text-secondary truncate w-full"
                    >
                      {pl.subtitle || pl.curator}
                    </p>
                  </button>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={playlistsPage.visibleCount}
                totalCount={playlistsPage.totalCount}
                hasMore={playlistsPage.hasMore}
                pageSize={playlistsPage.pageSize}
                itemLabel="playlists"
                onLoadMore={playlistsPage.loadMore}
                sentinelRef={playlistsPage.sentinelRef}
              />
            </>
          )}
        </section>
      )}

      {/* Podcasts tab (only shown when no Google Sheet is loaded) */}
      {!hasSheetData && activeTab === 'Podcasts' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Podcasts &amp; Audio Shows
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchedPodcasts.map((pod) => (
              <div
                key={pod.id}
                className="rounded-2xl bg-elevated/65 border border-white/10 p-4 flex items-center gap-4"
              >
                <ArtworkImg
                  src={pod.coverUrl}
                  alt={pod.title}
                  className="w-20 h-20 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="font-title text-[16px] font-semibold text-text-primary truncate">
                    {pod.title}
                  </h3>
                  <p className="font-caption text-[13px] text-text-secondary truncate">{pod.host}</p>
                  <p className="font-caption text-[12px] text-brand-primary mt-1">
                    {pod.episode} · {pod.duration}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => playTrack('monsoon-raga')}
                  aria-label={`Play ${pod.title}`}
                  className="w-10 h-10 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0"
                >
                  <MaterialIcon name="play_arrow" filled className="text-[20px]" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent & Quick/Trending Searches */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="min-w-0 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Recent Searches
          </h2>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <div
                key={term}
                className="inline-flex items-center max-w-full rounded-full bg-elevated border border-white/5 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleSearchChip(term)}
                  title={term}
                  className="pl-4 pr-2 py-2 text-text-primary hover:text-brand-primary font-caption text-[13px] font-medium max-w-[200px] truncate"
                >
                  {term}
                </button>
                <button
                  type="button"
                  onClick={() => removeRecentSearch(term)}
                  aria-label={`Remove ${term} from recent searches`}
                  className="pr-3 py-2 text-text-secondary hover:text-error shrink-0"
                >
                  <MaterialIcon name="close" className="text-[14px]" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            {hasSheetData ? 'From Your Sheet' : 'Trending Searches'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {quickSearchTerms.map((term, idx) => (
              <button
                key={term}
                type="button"
                onClick={() => handleSearchChip(term)}
                title={term}
                className={`max-w-[220px] truncate px-4 py-2 rounded-full font-caption text-[13px] font-medium transition-colors ${
                  idx === 0
                    ? 'bg-brand-primary/15 text-brand-primary hover:bg-brand-primary/25'
                    : 'bg-elevated text-text-primary hover:bg-elevated/80'
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
