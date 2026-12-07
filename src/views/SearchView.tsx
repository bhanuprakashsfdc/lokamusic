import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { PODCASTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { PersonAvatar } from '../components/PersonAvatar';
import { CREDIT_ROLE_META } from '../utils/creditsIndex';
import { prefetchPersonPortraits } from '../utils/personPortraits';

type SearchTab = 'All' | 'Songs' | 'Artists' | 'Albums' | 'Playlists' | 'Podcasts';

const ALL_TABS: SearchTab[] = ['All', 'Songs', 'Artists', 'Albums', 'Playlists', 'Podcasts'];
const SHEET_TABS: SearchTab[] = ['All', 'Songs', 'Artists', 'Albums', 'Playlists'];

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

  // When Google Sheet data loads, clear the default hardcoded "Arjun Verma" demo query
  useEffect(() => {
    if (hasSheetData && query === 'Arjun Verma' && !route.query) {
      setQuery('');
    }
  }, [hasSheetData, query, route.query]);

  const visibleTabs = hasSheetData ? SHEET_TABS : ALL_TABS;
  const normalized = query.trim().toLowerCase();

  const matchedTracks = useMemo(() => {
    if (!normalized) return catalogTracks.slice(0, hasSheetData ? 12 : 5);
    return catalogTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(normalized) ||
        t.artistName.toLowerCase().includes(normalized) ||
        t.albumTitle.toLowerCase().includes(normalized) ||
        t.genre.toLowerCase().includes(normalized) ||
        t.region.toLowerCase().includes(normalized) ||
        (t.language ?? '').toLowerCase().includes(normalized) ||
        (t.sheetTab ?? '').toLowerCase().includes(normalized) ||
        (t.notes ?? '').toLowerCase().includes(normalized) ||
        t.moods.some((m) => m.toLowerCase().includes(normalized)) ||
        (t.heroes ?? []).some((h) => h.toLowerCase().includes(normalized)) ||
        (t.heroines ?? []).some((h) => h.toLowerCase().includes(normalized)) ||
        (t.musicDirectors ?? []).some((d) => d.toLowerCase().includes(normalized)) ||
        (t.singers ?? []).some((s) => s.toLowerCase().includes(normalized))
    );
  }, [catalogTracks, hasSheetData, normalized]);

  const matchedPeople = useMemo(() => {
    if (!normalized || !creditsIndex.hasAnyCredits) return [];
    const matches = [
      ...creditsIndex.byRole.hero,
      ...creditsIndex.byRole.heroine,
      ...creditsIndex.byRole.director,
      ...creditsIndex.byRole.singer,
    ].filter((p) => p.name.toLowerCase().includes(normalized));
    return matches
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(normalized) ? 1 : 0;
        const bStarts = b.name.toLowerCase().startsWith(normalized) ? 1 : 0;
        if (bStarts !== aStarts) return bStarts - aStarts;
        return b.songCount - a.songCount;
      })
      .slice(0, 8);
  }, [creditsIndex, normalized]);

  useEffect(() => {
    if (matchedPeople.length === 0) return;
    void prefetchPersonPortraits(matchedPeople.map((p) => ({ name: p.name, role: p.role })));
  }, [matchedPeople]);

  const matchedArtists = useMemo(() => {
    if (!normalized) return catalogArtists;
    return catalogArtists.filter((a) => a.name.toLowerCase().includes(normalized));
  }, [catalogArtists, normalized]);

  const matchedAlbums = useMemo(() => {
    if (!normalized) return catalogAlbums;
    return catalogAlbums.filter(
      (al) =>
        al.title.toLowerCase().includes(normalized) ||
        al.artistName.toLowerCase().includes(normalized)
    );
  }, [catalogAlbums, normalized]);

  const matchedPlaylists = useMemo(() => {
    if (!normalized) return playlists.slice(0, 8);
    return playlists.filter(
      (pl) =>
        pl.title.toLowerCase().includes(normalized) ||
        pl.subtitle.toLowerCase().includes(normalized) ||
        pl.description.toLowerCase().includes(normalized) ||
        pl.tag.toLowerCase().includes(normalized)
    );
  }, [normalized, playlists]);

  const matchedPodcasts = useMemo(() => {
    if (hasSheetData) return [];
    if (!normalized) return PODCASTS;
    return PODCASTS.filter(
      (p) =>
        p.title.toLowerCase().includes(normalized) ||
        p.host.toLowerCase().includes(normalized) ||
        p.episode.toLowerCase().includes(normalized)
    );
  }, [hasSheetData, normalized]);

  const topArtist = matchedArtists[0] ?? null;
  const topTrack = matchedTracks[0] ?? null;
  const preferTrackAsTop =
    Boolean(normalized) &&
    Boolean(topTrack) &&
    topTrack.title.toLowerCase().includes(normalized) &&
    (!topArtist || !topArtist.name.toLowerCase().startsWith(normalized));

  const handleSearchChip = (term: string) => {
    setQuery(term);
    addRecentSearch(term);
  };

  const handleVoiceSearch = () => {
    setIsListeningVoice(true);
    const dynamicSamples = hasSheetData
      ? [
          ...catalogArtists.slice(0, 3).map((a) => a.name),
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
    }, 900);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Search Bar & Filter Chips */}
      <header className="flex flex-col gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) addRecentSearch(query.trim());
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
                ? 'Search songs, Hero, Heroine, Music Director, Singer, or mood...'
                : 'Search songs, artists, albums, playlists...'
            }
            aria-label="Search songs, artists, albums, playlists"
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
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-full font-label text-[14px] font-semibold min-h-[44px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </header>

      {/* Matching Heroes, Heroines, Music Directors & Singers */}
      {matchedPeople.length > 0 && activeTab === 'All' && (
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Stars &amp; Music Credits
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {matchedPeople.map((person) => (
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

      {/* Top Result + Songs Split (All or Songs) */}
      {(activeTab === 'All' || activeTab === 'Songs') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {activeTab === 'All' && (
            <div className="lg:col-span-5 min-w-0 flex flex-col gap-4">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Top Result
              </h2>
              {topTrack && (preferTrackAsTop || !topArtist) ? (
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
                        title={`Song · ${topTrack.artistName}${topTrack.sheetTab ? ` · ${topTrack.sheetTab}` : ''}`}
                        className="font-body text-[15px] text-text-secondary truncate mt-1"
                      >
                        Song · {topTrack.artistName}
                        {topTrack.sheetTab ? ` · ${topTrack.sheetTab}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        playTrack(
                          topTrack.id,
                          matchedTracks.map((t) => t.id)
                        )
                      }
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
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">Songs</h2>
            <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle overflow-hidden">
              {matchedTracks.length === 0 ? (
                <p className="p-6 font-body text-[15px] text-text-secondary break-words">
                  No songs matched &ldquo;{query}&rdquo;.
                </p>
              ) : (
                matchedTracks.slice(0, activeTab === 'Songs' ? 30 : 5).map((track) => {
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
                            onClick={() =>
                              playTrack(
                                track.id,
                                matchedTracks.map((t) => t.id)
                              )
                            }
                            title={track.title}
                            className={`font-title text-[16px] font-semibold truncate block w-full text-left ${
                              active ? 'text-brand-primary' : 'text-text-primary hover:text-brand-primary'
                            }`}
                          >
                            {track.title}
                          </button>
                          <p
                            title={`${track.artistName} · ${track.sheetTab || track.albumTitle}`}
                            className="font-caption text-[13px] text-text-secondary truncate"
                          >
                            {track.artistName} · {track.sheetTab || track.albumTitle}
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
                              : playTrack(
                                  track.id,
                                  matchedTracks.map((t) => t.id)
                                )
                          }
                          aria-label={
                            active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`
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
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* Artists tab */}
      {activeTab === 'Artists' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">Artists</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {matchedArtists.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => navigate('artist', { id: a.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col items-center gap-3 transition-colors"
              >
                <ArtworkImg
                  src={a.avatarUrl}
                  alt={a.name}
                  className="w-28 h-28 rounded-full object-cover"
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
        </section>
      )}

      {/* Albums tab */}
      {activeTab === 'Albums' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            {hasSheetData ? 'Sheet Collections & Essentials' : 'Albums'}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {matchedAlbums.map((al) => (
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
        </section>
      )}

      {/* Playlists tab */}
      {activeTab === 'Playlists' && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">Playlists</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {matchedPlaylists.map((pl) => (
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
