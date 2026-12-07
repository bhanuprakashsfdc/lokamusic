import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { CreditRole } from '../types/music';
import {
  CREDIT_ROLE_META,
  getTrackCreditsForRole,
  inferTrackLanguage,
  normalizeCreditSlug,
} from '../utils/creditsIndex';
import { prefetchPersonPortraits } from '../utils/personPortraits';
import { PersonAvatar } from '../components/PersonAvatar';
import { TrackRow } from '../components/TrackRow';
import { MaterialIcon } from '../components/MaterialIcon';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

type TrackSortMode = 'sheet' | 'title' | 'mood' | 'favorites';

export const SpotlightPersonView: React.FC = () => {
  const {
    route,
    navigate,
    goBack,
    creditsIndex,
    catalogTracks,
    likedTrackIds,
    currentTrack,
    isPlaying,
    playList,
    togglePlayPause,
    createPlaylist,
    showToast,
  } = useLoka();

  const person = useMemo(() => {
    if (route.id && creditsIndex.byId.has(route.id)) {
      return creditsIndex.byId.get(route.id)!;
    }
    return (
      creditsIndex.byRole.hero[0] ??
      creditsIndex.byRole.director[0] ??
      creditsIndex.byRole.singer[0] ??
      null
    );
  }, [creditsIndex, route.id]);

  const [selectedCollab, setSelectedCollab] = useState<string>('All');
  const [selectedLang, setSelectedLang] = useState<string>('All');
  const [sortMode, setSortMode] = useState<TrackSortMode>('sheet');

  useEffect(() => {
    setSelectedCollab('All');
    setSelectedLang('All');
    setSortMode('sheet');
  }, [person?.id]);

  // Prefetch portrait for this person + top collaborators in 1 single lightweight Wikipedia request
  useEffect(() => {
    if (!person) return;
    void prefetchPersonPortraits([
      { name: person.name, role: person.role },
      ...person.collaborators.slice(0, 10).map((c) => ({ name: c.name, role: c.role })),
    ]);
  }, [person]);

  const trackById = useMemo(() => {
    const map = new Map(catalogTracks.map((t) => [t.id, t]));
    return map;
  }, [catalogTracks]);

  const personTracks = useMemo(() => {
    if (!person) return [];
    return person.trackIds
      .map((id) => trackById.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [person, trackById]);

  const filteredTracks = useMemo(() => {
    let list = personTracks;

    if (selectedLang !== 'All') {
      const targetLang = selectedLang.toLowerCase();
      list = list.filter((t) => inferTrackLanguage(t).toLowerCase() === targetLang);
    }

    if (selectedCollab !== 'All') {
      const [cRole, cKey] = selectedCollab.split(':') as [CreditRole, string];
      list = list.filter((t) =>
        getTrackCreditsForRole(t, cRole).some((n) => normalizeCreditSlug(n) === cKey)
      );
    }

    if (sortMode === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === 'mood') {
      return [...list].sort((a, b) =>
        (a.moods[0] || '').localeCompare(b.moods[0] || '') || a.title.localeCompare(b.title)
      );
    }
    if (sortMode === 'favorites') {
      const favSet = new Set(likedTrackIds);
      return [...list].sort((a, b) => Number(favSet.has(b.id)) - Number(favSet.has(a.id)));
    }
    return list;
  }, [likedTrackIds, personTracks, selectedCollab, selectedLang, sortMode]);

  const activeQueueIds = useMemo(
    () => filteredTracks.map((t) => t.id),
    [filteredTracks]
  );

  const tracksPagination = useLazyPagination(filteredTracks, {
    initialSize: 25,
    pageSize: 25,
    resetKey: `${person?.id ?? ''}|${selectedCollab}|${selectedLang}|${sortMode}`,
  });

  if (!person) {
    return (
      <div className="flex flex-col gap-4 py-12 items-start">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-text-secondary hover:text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back</span>
        </button>
        <h1 className="font-headline text-[24px] font-bold text-text-primary">
          No credits found yet
        </h1>
        <p className="font-body text-[15px] text-text-secondary max-w-md">
          Sync your Google Sheet with Hero, Heroine, Music Director, or Singer columns to explore curated collections.
        </p>
        <button
          type="button"
          onClick={() => navigate('explore')}
          className="px-5 py-2.5 rounded-full bg-brand-primary text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
        >
          Go to Explore
        </button>
      </div>
    );
  }

  const roleMeta = CREDIT_ROLE_META[person.role];
  const isPlayingThis = activeQueueIds.includes(currentTrack.id) && isPlaying;
  const activeCollabObj =
    selectedCollab !== 'All'
      ? person.collaborators.find((c) => `${c.role}:${c.key}` === selectedCollab)
      : null;

  const handleSavePlaylist = () => {
    if (filteredTracks.length === 0) return;
    const title = activeCollabObj
      ? `${person.name} × ${activeCollabObj.name}`
      : `${person.name} — ${roleMeta.label} Mix`;
    const desc = `${filteredTracks.length} curated songs${
      selectedLang !== 'All' ? ` (${selectedLang})` : ''
    } featuring ${person.name}.`;
    const created = createPlaylist(title, desc, {
      trackIds: activeQueueIds,
      folder: `${roleMeta.plural}`,
    });
    showToast(`Saved "${created.title}" to Your Library`);
  };

  return (
    <div className="flex flex-col gap-7">
      {/* Back breadcrumb */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-text-secondary hover:text-text-primary font-label text-[14px] font-semibold min-h-[44px] transition-colors"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('explore')}
          className="text-text-secondary hover:text-brand-primary font-label text-[13px] font-semibold transition-colors whitespace-nowrap"
        >
          All {roleMeta.plural}
        </button>
      </div>

      {/* Editorial Spotlight Header */}
      <section className="relative rounded-2xl overflow-hidden bg-surface/80 border border-white/10 p-5 sm:p-7 flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-7">
        <PersonAvatar
          name={person.name}
          role={person.role}
          fallbackCoverUrl={person.fallbackCoverUrl}
          shape="rounded"
          eager
          className="w-36 h-44 sm:w-44 sm:h-52 shrink-0 border border-white/10 shadow-xl"
        />

        <div className="min-w-0 flex-1 flex flex-col items-center sm:items-start text-center sm:text-left gap-2.5">
          <span className="font-caption text-[13px] font-semibold text-brand-primary tracking-wide">
            {roleMeta.label} Collection
          </span>
          <h1 className="font-display text-[28px] sm:text-[38px] leading-tight font-extrabold tracking-tight text-text-primary text-balance">
            {person.name}
          </h1>

          {/* Clean unboxed metadata */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-[14px] text-text-secondary tabular-nums">
            <span>
              {filteredTracks.length}{' '}
              {filteredTracks.length === 1 ? 'song' : 'songs'}
              {filteredTracks.length !== person.songCount ? ` of ${person.songCount}` : ''}
            </span>
            {person.languages.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{person.languages.join(', ')}</span>
              </>
            )}
            {person.topMood && (
              <>
                <span aria-hidden="true">·</span>
                <span>Top mood: {person.topMood}</span>
              </>
            )}
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-2">
            <button
              type="button"
              disabled={activeQueueIds.length === 0}
              onClick={() =>
                isPlayingThis ? togglePlayPause() : playList(activeQueueIds, false)
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <MaterialIcon
                name={isPlayingThis ? 'pause' : 'play_arrow'}
                filled
                className="text-[20px]"
              />
              <span>{isPlayingThis ? 'Pause' : 'Play All'}</span>
            </button>

            <button
              type="button"
              disabled={activeQueueIds.length === 0}
              onClick={() => playList(activeQueueIds, true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <MaterialIcon name="shuffle" className="text-[18px]" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              disabled={activeQueueIds.length === 0}
              onClick={handleSavePlaylist}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-elevated/70 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] whitespace-nowrap transition-colors disabled:opacity-40"
            >
              <MaterialIcon name="playlist_add" className="text-[19px] text-brand-primary" />
              <span>Save Playlist</span>
            </button>
          </div>
        </div>
      </section>

      {/* Frequent Collaborators Drill-Down */}
      {person.collaborators.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[18px] font-semibold text-text-primary">
              Frequent Collaborations
            </h2>
            {selectedCollab !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedCollab('All')}
                className="font-label text-[13px] font-semibold text-brand-primary hover:underline whitespace-nowrap"
              >
                Show all tracks
              </button>
            )}
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCollab('All')}
              className={`shrink-0 px-4 py-2 rounded-xl font-label text-[13px] font-semibold min-h-[44px] transition-colors whitespace-nowrap ${
                selectedCollab === 'All'
                  ? 'bg-brand-primary text-on-brand-primary'
                  : 'bg-surface border border-white/10 text-text-primary hover:bg-elevated'
              }`}
            >
              All · {person.songCount}
            </button>
            {person.collaborators.map((collab) => {
              const cid = `${collab.role}:${collab.key}`;
              const active = selectedCollab === cid;
              return (
                <div
                  key={cid}
                  className={`shrink-0 inline-flex items-center rounded-xl border transition-colors overflow-hidden ${
                    active
                      ? 'bg-brand-primary text-on-brand-primary border-brand-primary'
                      : 'bg-surface border-white/10 text-text-primary hover:bg-elevated'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCollab(active ? 'All' : cid)}
                    className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 min-h-[44px] whitespace-nowrap"
                  >
                    <PersonAvatar
                      name={collab.name}
                      role={collab.role}
                      shape="circle"
                      className="w-7 h-7 shrink-0"
                    />
                    <span className="font-label text-[13px] font-semibold">{collab.name}</span>
                    <span
                      className={`font-caption text-[12px] tabular-nums ${
                        active ? 'text-on-brand-primary/80' : 'text-text-secondary'
                      }`}
                    >
                      · {collab.count}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('spotlight', { id: cid })}
                    title={`Open ${collab.name}'s full collection`}
                    aria-label={`Open ${collab.name}'s full collection`}
                    className={`pr-2.5 pl-1 min-h-[44px] flex items-center transition-opacity ${
                      active ? 'text-on-brand-primary/80 hover:opacity-100' : 'text-text-secondary hover:text-brand-primary'
                    }`}
                  >
                    <MaterialIcon name="open_in_new" className="text-[15px]" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sort & Language Filter Bar */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {person.languages.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-xl bg-surface border border-white/10">
                {['All', ...person.languages].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSelectedLang(lang)}
                    className={`px-3 py-1.5 rounded-lg font-label text-[12px] font-semibold min-h-[36px] transition-colors whitespace-nowrap ${
                      selectedLang === lang
                        ? 'bg-brand-primary text-on-brand-primary'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="spotlight-sort"
              className="font-caption text-[13px] text-text-secondary whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="spotlight-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as TrackSortMode)}
              className="rounded-xl bg-surface border border-white/10 px-3 py-2 text-[13px] font-medium text-text-primary focus:border-brand-primary focus:outline-none min-h-[40px]"
            >
              <option value="sheet">Sheet Order</option>
              <option value="title">Title (A–Z)</option>
              <option value="mood">Mood</option>
              <option value="favorites">Favorites First</option>
            </select>
          </div>
        </div>

        {/* Track List */}
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
          {filteredTracks.length === 0 ? (
            <p className="p-6 font-body text-[15px] text-text-secondary">
              No tracks match the active filter.
            </p>
          ) : (
            <>
              <div className="divide-y divide-border-subtle">
                {tracksPagination.visibleItems.map((track, idx) => (
                  <div key={track.id} className="flex flex-col">
                    <TrackRow track={track} index={idx} queueContext={activeQueueIds} />
                    {(track.musicDirectors?.length ||
                      track.heroes?.length ||
                      track.heroines?.length) && (
                      <div className="px-4 pb-2.5 -mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-text-secondary pl-[76px] sm:pl-[88px]">
                        {track.heroes && track.heroes.length > 0 && (
                          <span>Hero: {track.heroes.join(', ')}</span>
                        )}
                        {track.heroines && track.heroines.length > 0 && (
                          <>
                            {track.heroes?.length ? <span aria-hidden="true">·</span> : null}
                            <span>Heroine: {track.heroines.join(', ')}</span>
                          </>
                        )}
                        {track.musicDirectors && track.musicDirectors.length > 0 && (
                          <>
                            {track.heroes?.length || track.heroines?.length ? (
                              <span aria-hidden="true">·</span>
                            ) : null}
                            <span>Music: {track.musicDirectors.join(', ')}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <LazyLoadFooter
                visibleCount={tracksPagination.visibleCount}
                totalCount={tracksPagination.totalCount}
                hasMore={tracksPagination.hasMore}
                pageSize={tracksPagination.pageSize}
                itemLabel="songs"
                onLoadMore={tracksPagination.loadMore}
                sentinelRef={tracksPagination.sentinelRef}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
};
