import React, { useMemo } from 'react';
import { useLoka } from '../context/LokaContext';
import { ALBUMS, ARTISTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { TrackRow } from '../components/TrackRow';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

export const AlbumDetailsView: React.FC = () => {
  const {
    route,
    navigate,
    allTracks,
    catalogAlbums,
    catalogArtists,
    playList,
    savedAlbumIds,
    toggleSaveAlbum,
    downloadedAlbumIds,
    toggleDownloadAlbum,
  } = useLoka();

  const combinedAlbums = useMemo(
    () => [...catalogAlbums, ...ALBUMS],
    [catalogAlbums]
  );
  const combinedArtists = useMemo(
    () => [...catalogArtists, ...ARTISTS],
    [catalogArtists]
  );

  const album =
    combinedAlbums.find((a) => a.id === route.id) ?? catalogAlbums[0] ?? ALBUMS[0];
  const artist =
    combinedArtists.find((ar) => ar.id === album.artistId) ?? catalogArtists[0] ?? ARTISTS[0];

  const trackById = useMemo(
    () => new Map(allTracks.map((t) => [t.id, t])),
    [allTracks]
  );

  const tracks = useMemo(
    () =>
      album.trackIds
        .map((id) => trackById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [album.trackIds, trackById]
  );

  const queueIds = useMemo(() => tracks.map((t) => t.id), [tracks]);

  const pagination = useLazyPagination(tracks, {
    initialSize: 25,
    pageSize: 25,
    resetKey: album.id,
  });

  const isSaved = savedAlbumIds.includes(album.id);
  const isDownloaded = downloadedAlbumIds.includes(album.id);
  const totalMin = useMemo(
    () => Math.round(tracks.reduce((acc, t) => acc + t.durationSec, 0) / 60),
    [tracks]
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-end gap-6">
        <ArtworkImg
          src={album.coverUrl}
          alt={album.title}
          className="w-44 h-44 lg:w-48 lg:h-48 rounded-2xl object-cover shrink-0 border border-white/10 shadow-2xl"
        />
        <div className="flex flex-col gap-2 flex-1 min-w-0 w-full">
          <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest truncate">
            {album.audioTag}
          </span>
          <h1
            title={album.title}
            className="font-display text-[28px] sm:text-[36px] lg:text-[48px] leading-tight font-extrabold text-text-primary break-words line-clamp-2"
          >
            {album.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <ArtworkImg
              src={artist.avatarUrl}
              alt={artist.name}
              className="w-6 h-6 rounded-full object-cover shrink-0"
            />
            <button
              type="button"
              onClick={() => navigate('artist', { id: artist.id })}
              title={artist.name}
              className="font-label text-[14px] font-semibold text-text-primary hover:text-brand-primary transition-colors max-w-full truncate text-left"
            >
              {artist.name}
            </button>
            <span className="font-caption text-[13px] text-text-secondary tabular-nums">
              · {album.year} · {tracks.length} tracks · {totalMin} min
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => playList(queueIds, false)}
              disabled={queueIds.length === 0}
              className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play Album</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSaveAlbum(album.id)}
              aria-label={isSaved ? 'Remove album from library' : 'Save album'}
              className={`w-11 h-11 rounded-full bg-surface/80 border border-white/10 flex items-center justify-center transition-colors ${
                isSaved ? 'text-brand-primary' : 'text-text-primary hover:text-brand-primary'
              }`}
            >
              <MaterialIcon name="favorite" filled={isSaved} className="text-[20px]" />
            </button>
            <button
              type="button"
              onClick={() => toggleDownloadAlbum(album.id)}
              aria-label={isDownloaded ? 'Remove offline download' : 'Download album'}
              className={`w-11 h-11 rounded-full bg-surface/80 border border-white/10 flex items-center justify-center transition-colors ${
                isDownloaded ? 'text-success' : 'text-text-primary hover:text-brand-primary'
              }`}
            >
              <MaterialIcon
                name={isDownloaded ? 'download_done' : 'download'}
                className="text-[20px]"
              />
            </button>
          </div>
        </div>
      </header>

      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
        <div className="divide-y divide-border-subtle">
          {pagination.visibleItems.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueContext={queueIds}
              showArtwork={false}
              subtitleMode="artist"
            />
          ))}
        </div>
        <LazyLoadFooter
          visibleCount={pagination.visibleCount}
          totalCount={pagination.totalCount}
          hasMore={pagination.hasMore}
          pageSize={pagination.pageSize}
          itemLabel="tracks"
          onLoadMore={pagination.loadMore}
          sentinelRef={pagination.sentinelRef}
        />
      </section>
    </div>
  );
};
