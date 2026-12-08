import React, { useMemo } from 'react';
import { useLoka } from '../context/LokaContext';
import { ALBUMS, ARTISTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { TrackRow } from '../components/TrackRow';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

export const ArtistProfileView: React.FC = () => {
  const {
    route,
    navigate,
    allTracks,
    catalogArtists,
    catalogAlbums,
    playList,
    playTrack,
    playArtistRadio,
    followedArtistIds,
    toggleFollowArtist,
  } = useLoka();

  const combinedArtists = useMemo(
    () => [...catalogArtists, ...ARTISTS],
    [catalogArtists]
  );
  const combinedAlbums = useMemo(
    () => [...catalogAlbums, ...ALBUMS],
    [catalogAlbums]
  );

  const artist =
    combinedArtists.find((a) => a.id === route.id) ?? catalogArtists[0] ?? ARTISTS[0];
  const isFollowed = followedArtistIds.includes(artist.id);

  const trackById = useMemo(
    () => new Map(allTracks.map((t) => [t.id, t])),
    [allTracks]
  );
  const albumById = useMemo(
    () => new Map(combinedAlbums.map((al) => [al.id, al])),
    [combinedAlbums]
  );

  const popularTracks = useMemo(
    () =>
      artist.popularTrackIds
        .map((id) => trackById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [artist.popularTrackIds, trackById]
  );

  const popularQueueIds = useMemo(
    () => popularTracks.map((t) => t.id),
    [popularTracks]
  );

  const discography = useMemo(
    () =>
      artist.albumIds
        .map((id) => albumById.get(id))
        .filter((al): al is NonNullable<typeof al> => Boolean(al)),
    [albumById, artist.albumIds]
  );

  const tracksPagination = useLazyPagination(popularTracks, {
    initialSize: 25,
    pageSize: 25,
    resetKey: artist.id,
  });

  const albumsPagination = useLazyPagination(discography, {
    initialSize: 12,
    pageSize: 12,
    resetKey: artist.id,
  });

  return (
    <div className="flex flex-col gap-8">
      {/* Artist Banner */}
      <header className="relative rounded-2xl overflow-hidden border border-white/10 bg-surface min-h-[280px] lg:min-h-[300px] flex items-end p-6 lg:p-8">
        <ArtworkImg
          src={artist.avatarUrl}
          alt={artist.name}
          className="absolute inset-0 w-full h-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/90 to-canvas/35" />
        <div className="relative z-10 flex flex-col gap-2 w-full min-w-0 max-w-2xl">
          {artist.verified && (
            <span className="inline-flex w-fit items-center gap-1.5 font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest">
              <MaterialIcon name="verified" filled className="text-[16px]" />
              <span>Verified Artist</span>
            </span>
          )}
          <h1
            title={artist.name}
            className="font-display text-[28px] sm:text-[36px] lg:text-[48px] leading-tight font-extrabold text-text-primary break-words line-clamp-2"
          >
            {artist.name}
          </h1>
          <p className="font-body text-[15px] text-text-secondary tabular-nums">
            {artist.monthlyListeners}
          </p>
          <p className="font-body text-[14px] text-text-secondary/90 max-w-xl break-words">
            {artist.bio}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => playList(popularQueueIds, false)}
              disabled={popularQueueIds.length === 0}
              className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={() => playArtistRadio(artist.id)}
              className="px-5 py-3 rounded-full bg-elevated/80 border border-brand-primary/40 hover:bg-brand-primary hover:text-on-brand-primary text-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors"
            >
              <MaterialIcon name="radio" className="text-[19px]" />
              <span>Artist Radio</span>
            </button>
            {popularTracks.some((t) => Boolean(t.youtubeVideoId)) && (
              <button
                type="button"
                onClick={() => {
                  const topVid = popularTracks.find((t) => Boolean(t.youtubeVideoId));
                  if (topVid) {
                    playTrack(topVid.id, popularQueueIds);
                    navigate('now-playing');
                  }
                }}
                className="px-5 py-3 rounded-full bg-elevated/70 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors"
              >
                <MaterialIcon name="smart_display" className="text-[19px] text-brand-primary" />
                <span>Top Video</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleFollowArtist(artist.id)}
              className={`px-6 py-3 rounded-full border font-label text-[14px] font-semibold min-h-[44px] transition-colors ${
                isFollowed
                  ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                  : 'bg-elevated/70 border-white/10 text-text-primary hover:bg-elevated'
              }`}
            >
              {isFollowed ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </header>

      {/* Popular Tracks */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          Popular ({popularTracks.length})
        </h2>
        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
          <div className="divide-y divide-border-subtle">
            {tracksPagination.visibleItems.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={popularQueueIds}
                showPlays
                subtitleMode="artist"
              />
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
        </div>
      </section>

      {/* Discography */}
      {discography.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Discography ({discography.length})
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {albumsPagination.visibleItems.map((al) => (
              <button
                key={al.id}
                type="button"
                onClick={() => navigate('album', { id: al.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors"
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
                <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                  {al.year} · {al.type}
                </p>
              </button>
            ))}
          </div>
          {albumsPagination.totalCount > albumsPagination.pageSize && (
            <div className="rounded-2xl bg-surface/60 border border-white/10 overflow-hidden">
              <LazyLoadFooter
                visibleCount={albumsPagination.visibleCount}
                totalCount={albumsPagination.totalCount}
                hasMore={albumsPagination.hasMore}
                pageSize={albumsPagination.pageSize}
                itemLabel="albums"
                onLoadMore={albumsPagination.loadMore}
                sentinelRef={albumsPagination.sentinelRef}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
};
