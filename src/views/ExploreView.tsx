import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { IMAGES } from '../data/catalog';
import { CreditRole } from '../types/music';
import {
  CREDIT_ROLE_META,
  filterTracksByInterest,
  inferTrackLanguage,
} from '../utils/creditsIndex';
import { prefetchPersonPortraits } from '../utils/personPortraits';
import { matchesTokens, tokenizeSearchQuery } from '../utils/searchMatch';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { PersonAvatar } from '../components/PersonAvatar';
import { TrackRow } from '../components/TrackRow';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

type DiscoverTab = CreditRole | 'mix';
type PersonSort = 'songs' | 'az';

export const ExploreView: React.FC = () => {
  const {
    route,
    navigate,
    hasSheetData,
    catalogTracks,
    catalogGenres,
    catalogMoods,
    creditsIndex,
    playlists,
    playList,
    createPlaylist,
    showToast,
  } = useLoka();

  const [discoverTab, setDiscoverTab] = useState<DiscoverTab>('hero');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [personSort, setPersonSort] = useState<PersonSort>('songs');
  const [personQuery, setPersonQuery] = useState<string>('');
  const [activeMood, setActiveMood] = useState<string>(route.mood ?? 'All');

  // Custom Interest Mix Builder state
  const [mixHero, setMixHero] = useState<string>('');
  const [mixHeroine, setMixHeroine] = useState<string>('');
  const [mixDirector, setMixDirector] = useState<string>('');
  const [mixSinger, setMixSinger] = useState<string>('');
  const [mixLanguage, setMixLanguage] = useState<string>('All');
  const [mixMood, setMixMood] = useState<string>('All');
  const [mixMatchMode, setMixMatchMode] = useState<'all' | 'any'>('all');
  const [mixCustomTitle, setMixCustomTitle] = useState<string>('');

  useEffect(() => {
    if (route.mood) {
      setActiveMood(route.mood);
    }
  }, [route.mood]);

  // If the sheet has no Hero entries (e.g. English-only sheet), auto-select first populated role
  useEffect(() => {
    if (discoverTab === 'mix') return;
    if (creditsIndex.byRole[discoverTab].length === 0) {
      const fallbackRole = (['hero', 'heroine', 'director', 'singer'] as CreditRole[]).find(
        (r) => creditsIndex.byRole[r].length > 0
      );
      if (fallbackRole && fallbackRole !== discoverTab) {
        setDiscoverTab(fallbackRole);
      }
    }
  }, [creditsIndex, discoverTab]);

  // Filtered & sorted list of people for the active role tab
  const filteredPeople = useMemo(() => {
    if (discoverTab === 'mix') return [];
    const base = creditsIndex.byRole[discoverTab] ?? [];
    const tokens = tokenizeSearchQuery(personQuery);
    const langLower = selectedLanguage.toLowerCase();

    const matched = base.filter((p) => {
      if (selectedLanguage !== 'All') {
        if (!p.languages.some((l) => l.toLowerCase() === langLower)) return false;
      }
      if (tokens.length > 0 && !matchesTokens(`${p.name} ${p.languages.join(' ')}`, tokens)) {
        return false;
      }
      return true;
    });

    if (personSort === 'az') {
      return [...matched].sort((a, b) => a.name.localeCompare(b.name));
    }
    return matched;
  }, [creditsIndex, discoverTab, personQuery, personSort, selectedLanguage]);

  const peoplePagination = useLazyPagination(filteredPeople, {
    initialSize: 20,
    pageSize: 20,
    resetKey: `${discoverTab}|${selectedLanguage}|${personSort}|${personQuery}`,
  });

  const visiblePeople = peoplePagination.visibleItems;

  // Batch prefetch Wikipedia thumbnails ONLY for currently visible cards + top iconic combos
  useEffect(() => {
    const batchItems: Array<{ name: string; role?: CreditRole }> = [];
    for (const p of visiblePeople) {
      batchItems.push({ name: p.name, role: p.role });
    }
    for (const combo of creditsIndex.iconicCombos.slice(0, 8)) {
      batchItems.push({ name: combo.primaryName, role: combo.primaryRole });
      batchItems.push({ name: combo.secondaryName, role: combo.secondaryRole });
    }
    if (batchItems.length > 0) {
      void prefetchPersonPortraits(batchItems);
    }
  }, [creditsIndex.iconicCombos, visiblePeople]);

  // Language-filtered Iconic Combos
  const visibleCombos = useMemo(() => {
    if (selectedLanguage === 'All') return creditsIndex.iconicCombos.slice(0, 10);
    const trackMap = new Map(catalogTracks.map((t) => [t.id, t]));
    const langLower = selectedLanguage.toLowerCase();
    return creditsIndex.iconicCombos
      .filter((c) =>
        c.trackIds.some((id) => {
          const t = trackMap.get(id);
          return t && inferTrackLanguage(t).toLowerCase() === langLower;
        })
      )
      .slice(0, 10);
  }, [catalogTracks, creditsIndex.iconicCombos, selectedLanguage]);

  // Custom Mix matching tracks
  const hasAnyMixFilter = Boolean(
    mixHero || mixHeroine || mixDirector || mixSinger || mixLanguage !== 'All' || mixMood !== 'All'
  );

  const mixTracks = useMemo(() => {
    if (!hasAnyMixFilter) return [];
    return filterTracksByInterest(catalogTracks, {
      hero: mixHero || undefined,
      heroine: mixHeroine || undefined,
      director: mixDirector || undefined,
      singer: mixSinger || undefined,
      language: mixLanguage,
      mood: mixMood,
      matchMode: mixMatchMode,
    });
  }, [
    catalogTracks,
    hasAnyMixFilter,
    mixDirector,
    mixHero,
    mixHeroine,
    mixLanguage,
    mixMatchMode,
    mixMood,
    mixSinger,
  ]);

  const mixQueueIds = useMemo(() => mixTracks.map((t) => t.id), [mixTracks]);

  const mixPagination = useLazyPagination(mixTracks, {
    initialSize: 15,
    pageSize: 25,
    resetKey: `${mixHero}|${mixHeroine}|${mixDirector}|${mixSinger}|${mixLanguage}|${mixMood}|${mixMatchMode}`,
  });

  const autoMixLabel = useMemo(() => {
    const parts = [
      mixHero,
      mixHeroine,
      mixDirector,
      mixSinger,
      mixLanguage !== 'All' ? mixLanguage : '',
      mixMood !== 'All' ? mixMood : '',
    ].filter(Boolean);
    return parts.length > 0 ? `${parts.join(' · ')} Mix` : 'Custom Interest Mix';
  }, [mixDirector, mixHero, mixHeroine, mixLanguage, mixMood, mixSinger]);

  const handleSaveCustomMix = () => {
    if (mixTracks.length === 0) return;
    const title = mixCustomTitle.trim() || autoMixLabel;
    const created = createPlaylist(title, `${mixTracks.length} songs curated by your interest filters.`, {
      trackIds: mixTracks.map((t) => t.id),
      folder: 'Custom Mixes',
    });
    setMixCustomTitle('');
    showToast(`Created playlist "${created.title}" (${mixTracks.length} songs)`);
  };

  const resetMix = () => {
    setMixHero('');
    setMixHeroine('');
    setMixDirector('');
    setMixSinger('');
    setMixLanguage('All');
    setMixMood('All');
    setMixCustomTitle('');
  };

  const defaultGenreCards = [
    {
      id: 'hindi-hits',
      title: 'Hindi & Bollywood',
      subtitle: 'Bollywood & Retro',
      img: IMAGES.playlistTopIndia,
    },
    {
      id: 'telugu-hits',
      title: 'Telugu & Tamil',
      subtitle: 'Tollywood & Kollywood',
      img: IMAGES.albumDeccanNights,
    },
    {
      id: 'punjabi-hits',
      title: 'Punjabi Urban',
      subtitle: 'Chartbusters & Bhangra',
      img: IMAGES.albumNeonBhangra,
    },
    {
      id: 'indian-indie',
      title: 'Indian Indie',
      subtitle: 'Bedroom & Acoustic',
      img: IMAGES.albumIndieHorizon,
    },
  ];

  const genreCards = useMemo(() => {
    if (!hasSheetData) return defaultGenreCards;
    return catalogGenres.slice(0, 8).map((g) => ({
      id: g.id,
      title: g.name,
      subtitle: g.subtitle,
      img: g.coverUrl,
    }));
  }, [catalogGenres, hasSheetData]);

  const collectionCards = useMemo(() => {
    if (!hasSheetData) return [];
    return playlists
      .filter(
        (pl) =>
          pl.id.startsWith('sheet-tab-') ||
          pl.id === 'sheet-favorites-mix' ||
          pl.id === 'sheet-all-songs'
      )
      .slice(0, 6)
      .map((pl) => ({
        id: pl.id,
        kicker: pl.tag,
        title: pl.title,
        subtitle: pl.subtitle,
        img: pl.coverUrl,
      }));
  }, [hasSheetData, playlists]);

  const filteredMoodTracks = useMemo(() => {
    if (activeMood === 'All') {
      return catalogTracks;
    }
    const target = activeMood.toLowerCase();
    return catalogTracks.filter((t) =>
      t.moods.some((m) => m.toLowerCase() === target || m.toLowerCase().includes(target))
    );
  }, [activeMood, catalogTracks]);

  const moodQueueIds = useMemo(
    () => filteredMoodTracks.map((t) => t.id),
    [filteredMoodTracks]
  );

  const moodPagination = useLazyPagination(filteredMoodTracks, {
    initialSize: 15,
    pageSize: 20,
    resetKey: activeMood,
  });

  const roleTabs: Array<{ id: DiscoverTab; label: string; count?: number }> = [
    { id: 'hero', label: 'Heroes', count: creditsIndex.byRole.hero.length },
    { id: 'heroine', label: 'Heroines', count: creditsIndex.byRole.heroine.length },
    { id: 'director', label: 'Music Directors', count: creditsIndex.byRole.director.length },
    { id: 'singer', label: 'Singers', count: creditsIndex.byRole.singer.length },
    { id: 'mix', label: 'Mix Builder' },
  ];

  return (
    <div className="flex flex-col gap-9">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-headline text-[28px] sm:text-[32px] font-bold tracking-tight text-text-primary text-balance">
          Explore by Interest
        </h1>
        <p className="font-body text-[15px] text-text-secondary">
          {creditsIndex.hasAnyCredits
            ? 'Browse by Hero, Heroine, Music Director, or Singer — or combine favorites into your own custom tracklist.'
            : 'Charts, regional Indian hits, and curated mood journeys.'}
        </p>
      </header>

      {/* Stars & Credits Discovery Hub */}
      {creditsIndex.hasAnyCredits && (
        <section className="flex flex-col gap-5">
          {/* Segmented Role Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Browse songs by role"
              className="flex items-center gap-1 p-1 rounded-xl bg-surface/90 border border-white/10 overflow-x-auto max-w-full"
            >
              {roleTabs.map((tab) => {
                const active = discoverTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDiscoverTab(tab.id)}
                    className={`px-3.5 py-2 rounded-lg font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-brand-primary text-on-brand-primary'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {tab.label}
                    {typeof tab.count === 'number' && tab.count > 0 ? ` (${tab.count})` : ''}
                  </button>
                );
              })}
            </div>

            {discoverTab !== 'mix' && (
              <div className="flex items-center gap-2 flex-wrap">
                {creditsIndex.languages.length > 1 && (
                  <select
                    aria-label="Filter by language"
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="rounded-xl bg-surface border border-white/10 px-3 py-2 text-[13px] font-medium text-text-primary focus:border-brand-primary focus:outline-none min-h-[40px]"
                  >
                    <option value="All">All Languages</option>
                    {creditsIndex.languages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Sort collections"
                  value={personSort}
                  onChange={(e) => setPersonSort(e.target.value as PersonSort)}
                  className="rounded-xl bg-surface border border-white/10 px-3 py-2 text-[13px] font-medium text-text-primary focus:border-brand-primary focus:outline-none min-h-[40px]"
                >
                  <option value="songs">Most Songs</option>
                  <option value="az">Name (A–Z)</option>
                </select>
              </div>
            )}
          </div>

          {/* Role Portrait Grid OR Custom Mix Builder */}
          {discoverTab === 'mix' ? (
            <div className="rounded-2xl bg-surface/80 border border-white/10 p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                    Custom Interest Mix Builder
                  </h2>
                  <p className="font-body text-[14px] text-text-secondary mt-0.5">
                    Pick any Hero, Heroine, Music Director, Singer, Language, or Mood to create a tailored tracklist.
                  </p>
                </div>
                {hasAnyMixFilter && (
                  <button
                    type="button"
                    onClick={resetMix}
                    className="font-label text-[13px] font-semibold text-text-secondary hover:text-brand-primary min-h-[40px] px-2 transition-colors whitespace-nowrap"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Hero
                  </span>
                  <select
                    value={mixHero}
                    onChange={(e) => setMixHero(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="">Any Hero</option>
                    {creditsIndex.byRole.hero.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({p.songCount})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Heroine
                  </span>
                  <select
                    value={mixHeroine}
                    onChange={(e) => setMixHeroine(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="">Any Heroine</option>
                    {creditsIndex.byRole.heroine.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({p.songCount})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Music Director
                  </span>
                  <select
                    value={mixDirector}
                    onChange={(e) => setMixDirector(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="">Any Music Director</option>
                    {creditsIndex.byRole.director.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({p.songCount})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Singer
                  </span>
                  <select
                    value={mixSinger}
                    onChange={(e) => setMixSinger(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="">Any Singer</option>
                    {creditsIndex.byRole.singer.slice(0, 150).map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({p.songCount})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Language
                  </span>
                  <select
                    value={mixLanguage}
                    onChange={(e) => setMixLanguage(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="All">All Languages</option>
                    {creditsIndex.languages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-caption text-[12px] font-medium text-text-secondary">
                    Mood
                  </span>
                  <select
                    value={mixMood}
                    onChange={(e) => setMixMood(e.target.value)}
                    className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none min-h-[44px]"
                  >
                    <option value="All">Any Mood</option>
                    {catalogMoods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Match mode toggle + Save Playlist bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-elevated border border-white/10">
                    <button
                      type="button"
                      onClick={() => setMixMatchMode('all')}
                      className={`px-3 py-1.5 rounded-md font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        mixMatchMode === 'all'
                          ? 'bg-brand-primary text-on-brand-primary'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      Match All (Combo)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMixMatchMode('any')}
                      className={`px-3 py-1.5 rounded-md font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        mixMatchMode === 'any'
                          ? 'bg-brand-primary text-on-brand-primary'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      Match Any (Blend)
                    </button>
                  </div>

                  <span className="font-body text-[14px] text-text-secondary tabular-nums">
                    {hasAnyMixFilter
                      ? `${mixTracks.length} matching ${mixTracks.length === 1 ? 'song' : 'songs'}`
                      : 'Select at least one filter to build a mix'}
                  </span>
                </div>

                {mixTracks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={mixCustomTitle}
                      onChange={(e) => setMixCustomTitle(e.target.value)}
                      placeholder={autoMixLabel}
                      aria-label="Playlist name"
                      className="rounded-xl bg-elevated border border-white/10 px-3.5 py-2 text-[13px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none min-h-[44px] w-48 sm:w-56"
                    />
                    <button
                      type="button"
                      onClick={() => playList(mixQueueIds, false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[13px] font-semibold min-h-[44px] whitespace-nowrap transition-colors"
                    >
                      <MaterialIcon name="play_arrow" filled className="text-[18px]" />
                      <span>Play Mix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playList(mixQueueIds, true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[44px] whitespace-nowrap transition-colors"
                    >
                      <MaterialIcon name="shuffle" className="text-[17px]" />
                      <span>Shuffle</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomMix}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[44px] whitespace-nowrap transition-colors"
                    >
                      <MaterialIcon name="playlist_add" className="text-[18px] text-brand-primary" />
                      <span>Save Playlist</span>
                    </button>
                  </div>
                )}
              </div>

              {mixTracks.length > 0 && (
                <div className="rounded-xl bg-canvas/50 border border-white/10 overflow-hidden">
                  <div className="divide-y divide-border-subtle">
                    {mixPagination.visibleItems.map((track, idx) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={idx}
                        queueContext={mixQueueIds}
                      />
                    ))}
                  </div>
                  <LazyLoadFooter
                    visibleCount={mixPagination.visibleCount}
                    totalCount={mixPagination.totalCount}
                    hasMore={mixPagination.hasMore}
                    pageSize={mixPagination.pageSize}
                    itemLabel="matching songs"
                    onLoadMore={mixPagination.loadMore}
                    sentinelRef={mixPagination.sentinelRef}
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Quick inline search for current role */}
              <div className="relative max-w-md">
                <MaterialIcon
                  name="search"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary text-[18px] pointer-events-none"
                />
                <input
                  type="search"
                  value={personQuery}
                  onChange={(e) => setPersonQuery(e.target.value)}
                  placeholder={`Find a ${CREDIT_ROLE_META[discoverTab].label.toLowerCase()}...`}
                  aria-label={`Filter ${CREDIT_ROLE_META[discoverTab].plural}`}
                  className="w-full rounded-xl bg-surface/90 border border-white/10 pl-10 pr-4 py-2.5 text-[14px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none min-h-[44px]"
                />
              </div>

              {visiblePeople.length === 0 ? (
                <p className="font-body text-[15px] text-text-secondary py-4">
                  No {CREDIT_ROLE_META[discoverTab].plural.toLowerCase()} matched your filter.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
                  {visiblePeople.map((person) => (
                    <div
                      key={person.id}
                      className="group relative rounded-2xl overflow-hidden bg-surface border border-white/10 hover:border-brand-primary/50 transition-colors flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => navigate('spotlight', { id: person.id })}
                        className="relative aspect-[4/5] w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        <PersonAvatar
                          name={person.name}
                          role={person.role}
                          fallbackCoverUrl={person.fallbackCoverUrl}
                          shape="square"
                          className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-3 flex flex-col gap-0.5 pr-12">
                          <h3
                            title={person.name}
                            className="font-title text-[15px] font-semibold text-white truncate leading-snug"
                          >
                            {person.name}
                          </h3>
                          <p className="font-caption text-[12px] text-white/75 truncate tabular-nums">
                            {person.songCount} {person.songCount === 1 ? 'song' : 'songs'}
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
                        title={`Play ${person.name} songs`}
                        className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary flex items-center justify-center shadow-lg transition-transform active:scale-95"
                      >
                        <MaterialIcon name="play_arrow" filled className="text-[20px]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {peoplePagination.totalCount > peoplePagination.pageSize && (
                <div className="rounded-2xl bg-surface/60 border border-white/10 overflow-hidden">
                  <LazyLoadFooter
                    visibleCount={peoplePagination.visibleCount}
                    totalCount={peoplePagination.totalCount}
                    hasMore={peoplePagination.hasMore}
                    pageSize={peoplePagination.pageSize}
                    itemLabel={CREDIT_ROLE_META[discoverTab].plural.toLowerCase()}
                    onLoadMore={peoplePagination.loadMore}
                    sentinelRef={peoplePagination.sentinelRef}
                  />
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Auto-Discovered Iconic Pairings */}
      {visibleCombos.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Iconic Pairings
              </h2>
              <p className="font-caption text-[13px] text-text-secondary">
                Top Hero, Heroine, Music Director &amp; Singer duos found in your library
              </p>
            </div>
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-2">
            {visibleCombos.map((combo) => (
              <div
                key={combo.id}
                className="shrink-0 w-[260px] sm:w-[280px] rounded-2xl bg-surface/80 border border-white/10 hover:border-brand-primary/45 p-4 flex flex-col justify-between gap-3.5 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center -space-x-3 shrink-0">
                    <PersonAvatar
                      name={combo.primaryName}
                      role={combo.primaryRole}
                      fallbackCoverUrl={combo.fallbackCoverUrl}
                      shape="circle"
                      className="w-12 h-12 border-2 border-canvas"
                    />
                    <PersonAvatar
                      name={combo.secondaryName}
                      role={combo.secondaryRole}
                      fallbackCoverUrl={combo.fallbackCoverUrl}
                      shape="circle"
                      className="w-12 h-12 border-2 border-canvas"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      title={combo.label}
                      className="font-title text-[14px] font-semibold text-text-primary line-clamp-2 leading-snug"
                    >
                      {combo.label}
                    </h3>
                    <p className="font-caption text-[12px] text-text-secondary truncate mt-0.5 tabular-nums">
                      {combo.songCount} songs · {combo.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playList(combo.trackIds, false)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[12px] font-semibold min-h-[40px] transition-colors whitespace-nowrap"
                  >
                    <MaterialIcon name="play_arrow" filled className="text-[17px]" />
                    <span>Play Duo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const created = createPlaylist(
                        combo.label,
                        `${combo.songCount} songs (${combo.subtitle})`,
                        { trackIds: combo.trackIds, folder: 'Iconic Pairings' }
                      );
                      showToast(`Saved "${created.title}" to Your Library`);
                    }}
                    aria-label={`Save ${combo.label} as playlist`}
                    title="Save as playlist"
                    className="w-10 h-10 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary flex items-center justify-center shrink-0 transition-colors"
                  >
                    <MaterialIcon name="playlist_add" className="text-[18px]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sheet Collections */}
      {collectionCards.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Language &amp; Sheet Collections
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {collectionCards.map((chart) => (
              <button
                key={chart.id}
                type="button"
                onClick={() => navigate('playlist', { id: chart.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-3.5 flex items-center gap-3.5 transition-colors text-left"
              >
                <ArtworkImg
                  src={chart.img}
                  alt={chart.title}
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1 overflow-hidden">
                  <span className="font-caption text-[12px] font-medium text-brand-primary truncate block">
                    {chart.kicker}
                  </span>
                  <h3
                    title={chart.title}
                    className="font-title text-[15px] font-semibold text-text-primary truncate"
                  >
                    {chart.title}
                  </h3>
                  <p
                    title={chart.subtitle}
                    className="font-caption text-[13px] text-text-secondary truncate"
                  >
                    {chart.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Genres Grid */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          {hasSheetData ? 'Browse by Genre' : 'Browse Genres & Regions'}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {genreCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate('playlist', { id: card.id })}
              className="relative min-w-0 rounded-2xl overflow-hidden h-32 bg-elevated border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col justify-end text-left transition-colors group"
            >
              <ArtworkImg
                src={card.img}
                alt={card.title}
                className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/45 to-transparent" />
              <span
                title={card.title}
                className="relative z-10 font-headline text-[17px] sm:text-[19px] font-semibold text-text-primary truncate w-full"
              >
                {card.title}
              </span>
              {hasSheetData && (
                <span
                  title={card.subtitle}
                  className="relative z-10 font-caption text-[12px] text-text-secondary truncate w-full"
                >
                  {card.subtitle}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Curated Mood Explorer */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Curated by Mood
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {['All', ...catalogMoods].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setActiveMood(m)}
                title={m}
                className={`max-w-[200px] px-3.5 py-2 rounded-full font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center transition-colors ${
                  activeMood === m
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                <span className="truncate">{m}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
          {filteredMoodTracks.length === 0 ? (
            <p className="p-6 font-body text-[15px] text-text-secondary">
              No tracks found for mood &ldquo;{activeMood}&rdquo;.
            </p>
          ) : (
            <>
              <div className="divide-y divide-border-subtle">
                {moodPagination.visibleItems.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueContext={moodQueueIds}
                  />
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={moodPagination.visibleCount}
                totalCount={moodPagination.totalCount}
                hasMore={moodPagination.hasMore}
                pageSize={moodPagination.pageSize}
                itemLabel="songs"
                onLoadMore={moodPagination.loadMore}
                sentinelRef={moodPagination.sentinelRef}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
};
