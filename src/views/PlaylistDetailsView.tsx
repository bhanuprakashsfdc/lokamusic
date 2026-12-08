import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import {
  buildPlaylistShareUrl,
  buildVisualShareMatrix,
  encodePlaylistShareCode,
} from '../utils/clientFeatures';
import {
  buildTrackSearchHaystack,
  matchesTokens,
  tokenizeSearchQuery,
} from '../utils/searchMatch';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { TrackRow } from '../components/TrackRow';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

const FOLDERS = ['General', 'Workout', 'Focus', 'Drive', 'Late Night', 'Shared'];
type PlaylistSort = 'default' | 'title-asc' | 'title-desc' | 'artist-asc';

export const PlaylistDetailsView: React.FC = () => {
  const {
    route,
    navigate,
    allTracks,
    playlists,
    sheetUrl,
    playList,
    followedPlaylistIds,
    toggleFollowPlaylist,
    pinnedPlaylistIds,
    togglePinPlaylist,
    renamePlaylist,
    deletePlaylist,
    setPlaylistFolder,
    showToast,
  } = useLoka();

  const playlist = playlists.find((p) => p.id === route.id) ?? playlists[0];
  const [shareOpen, setShareOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(playlist.title);
  const [playlistQuery, setPlaylistQuery] = useState('');
  const [sortBy, setSortBy] = useState<PlaylistSort>('default');

  useEffect(() => {
    setTitleDraft(playlist.title);
    setEditingTitle(false);
    setPlaylistQuery('');
    setSortBy('default');
  }, [playlist.id, playlist.title]);

  const trackById = useMemo(
    () => new Map(allTracks.map((t) => [t.id, t])),
    [allTracks]
  );

  const tracks = useMemo(
    () =>
      playlist.trackIds
        .map((id) => trackById.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [playlist.trackIds, trackById]
  );

  const filteredTracks = useMemo(() => {
    const tokens = tokenizeSearchQuery(playlistQuery);
    const matched =
      tokens.length === 0
        ? tracks
        : tracks.filter((t) => matchesTokens(buildTrackSearchHaystack(t), tokens));

    if (sortBy === 'default') return matched;
    const copy = [...matched];
    if (sortBy === 'title-asc') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'title-desc') {
      copy.sort((a, b) => b.title.localeCompare(a.title));
    } else if (sortBy === 'artist-asc') {
      copy.sort((a, b) => a.artistName.localeCompare(b.artistName));
    }
    return copy;
  }, [playlistQuery, sortBy, tracks]);

  const queueIds = useMemo(() => filteredTracks.map((t) => t.id), [filteredTracks]);

  const pagination = useLazyPagination(filteredTracks, {
    initialSize: 25,
    pageSize: 25,
    resetKey: `${playlist.id}|${playlistQuery}|${sortBy}`,
  });

  const isFollowed = followedPlaylistIds.includes(playlist.id);
  const isPinned = pinnedPlaylistIds.includes(playlist.id);
  const totalSec = useMemo(
    () => tracks.reduce((acc, t) => acc + t.durationSec, 0),
    [tracks]
  );
  const mins = Math.round(totalSec / 60);

  const shareUrl = useMemo(
    () => buildPlaylistShareUrl(playlist, sheetUrl),
    [playlist, sheetUrl]
  );
  const shareCode = useMemo(
    () => encodePlaylistShareCode(playlist, sheetUrl),
    [playlist, sheetUrl]
  );
  const qrMatrix = useMemo(() => buildVisualShareMatrix(shareUrl), [shareUrl]);

  const copyText = (text: string, msg: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    showToast(msg);
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <header className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-end gap-6">
        <ArtworkImg
          src={playlist.coverUrl}
          alt={playlist.title}
          className="w-44 h-44 lg:w-48 lg:h-48 rounded-2xl object-cover shrink-0 border border-white/10 shadow-2xl"
        />
        <div className="flex flex-col gap-2 flex-1 min-w-0 w-full">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest truncate">
              {playlist.folder ? `Folder · ${playlist.folder}` : playlist.tag}
            </span>
            {playlist.isUserCreated && (
              <select
                aria-label="Assign folder"
                value={playlist.folder || 'General'}
                onChange={(e) => setPlaylistFolder(playlist.id, e.target.value)}
                className="rounded-full bg-surface border border-white/10 px-3 py-1 text-[12px] text-text-secondary focus:border-brand-primary focus:outline-none"
              >
                {FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    Folder: {f}
                  </option>
                ))}
              </select>
            )}
          </div>

          {editingTitle && playlist.isUserCreated ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renamePlaylist(playlist.id, titleDraft);
                setEditingTitle(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="flex-1 rounded-xl bg-surface border border-brand-primary px-4 py-2 font-headline text-[24px] font-bold text-text-primary focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-brand-primary text-on-brand-primary font-label text-[13px] font-semibold"
              >
                Save
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h1
                title={playlist.title}
                className="font-display text-[28px] sm:text-[36px] lg:text-[46px] leading-tight font-extrabold text-text-primary break-words line-clamp-2"
              >
                {playlist.title}
              </h1>
              {playlist.isUserCreated && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(playlist.title);
                    setEditingTitle(true);
                  }}
                  aria-label="Rename playlist"
                  className="p-2 rounded-full bg-surface/80 border border-white/10 text-text-secondary hover:text-brand-primary shrink-0"
                >
                  <MaterialIcon name="edit" className="text-[18px]" />
                </button>
              )}
            </div>
          )}

          <p className="font-body text-[15px] text-text-secondary max-w-2xl break-words">
            {playlist.description}
          </p>
          <p className="font-caption text-[13px] text-text-secondary tabular-nums break-words">
            {playlist.curator} · {tracks.length} tracks · {mins} min
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => playList(queueIds, false)}
              disabled={queueIds.length === 0}
              className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>{playlistQuery.trim() ? `Play ${queueIds.length}` : 'Play All'}</span>
            </button>
            <button
              type="button"
              onClick={() => playList(queueIds, true)}
              disabled={queueIds.length === 0}
              className="px-5 py-3 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 disabled:opacity-40 transition-colors"
            >
              <MaterialIcon name="shuffle" className="text-[19px]" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              onClick={() => togglePinPlaylist(playlist.id)}
              className={`px-4 py-3 rounded-full border font-label text-[13px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors ${
                isPinned
                  ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                  : 'bg-surface/80 border-white/10 text-text-primary hover:bg-surface'
              }`}
            >
              <MaterialIcon name="push_pin" className="text-[17px]" />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-4 py-3 rounded-full bg-surface/80 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors"
            >
              <MaterialIcon name="qr_code_2" className="text-[18px] text-brand-primary" />
              <span>Share Code</span>
            </button>
            <button
              type="button"
              onClick={() => toggleFollowPlaylist(playlist.id)}
              className={`px-5 py-3 rounded-full border font-label text-[13px] font-semibold min-h-[44px] transition-colors ${
                isFollowed
                  ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                  : 'bg-surface/80 border-white/10 text-text-primary hover:bg-surface'
              }`}
            >
              {isFollowed ? 'Saved' : 'Save'}
            </button>
            {playlist.isUserCreated && (
              <button
                type="button"
                onClick={() => {
                  deletePlaylist(playlist.id);
                  navigate('library');
                }}
                aria-label="Delete playlist"
                className="w-11 h-11 rounded-full bg-surface/80 border border-white/10 hover:border-error/60 text-text-secondary hover:text-error flex items-center justify-center transition-colors"
              >
                <MaterialIcon name="delete" className="text-[19px]" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Filter & Sort toolbar for large playlists */}
      {tracks.length > 8 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <MaterialIcon
              name="search"
              className="text-[19px] text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={playlistQuery}
              onChange={(e) => setPlaylistQuery(e.target.value)}
              placeholder={`Search within ${tracks.length} songs (title, movie, hero, singer, composer)...`}
              aria-label="Filter songs in this playlist"
              className="w-full rounded-full bg-surface/85 border border-white/10 focus:border-brand-primary pl-10 pr-10 py-2.5 font-body text-[14px] text-text-primary placeholder:text-text-secondary focus:outline-none min-h-[44px]"
            />
            {playlistQuery && (
              <button
                type="button"
                onClick={() => setPlaylistQuery('')}
                aria-label="Clear playlist filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[17px]" />
              </button>
            )}
          </div>
          <select
            aria-label="Sort playlist tracks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as PlaylistSort)}
            className="rounded-full bg-surface/85 border border-white/10 focus:border-brand-primary px-4 py-2.5 font-label text-[13px] font-medium text-text-primary focus:outline-none min-h-[44px] shrink-0"
          >
            <option value="default">Sort: Playlist order</option>
            <option value="title-asc">Sort: Title A–Z</option>
            <option value="title-desc">Sort: Title Z–A</option>
            <option value="artist-asc">Sort: Artist A–Z</option>
          </select>
        </div>
      )}

      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
        {filteredTracks.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <MaterialIcon name="search_off" className="text-[32px] text-text-secondary" />
            <p className="font-body text-[15px] text-text-secondary">
              {playlistQuery.trim()
                ? `No songs match "${playlistQuery}" in this playlist.`
                : 'This playlist has no songs yet.'}
            </p>
            {playlistQuery.trim() && (
              <button
                type="button"
                onClick={() => setPlaylistQuery('')}
                className="px-5 py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[42px]"
              >
                Clear Filter
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-border-subtle">
              {pagination.visibleItems.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  queueContext={queueIds}
                />
              ))}
            </div>
            <LazyLoadFooter
              visibleCount={pagination.visibleCount}
              totalCount={pagination.totalCount}
              hasMore={pagination.hasMore}
              pageSize={pagination.pageSize}
              itemLabel="songs"
              onLoadMore={pagination.loadMore}
              sentinelRef={pagination.sentinelRef}
            />
          </>
        )}
      </section>

      {/* Zero-Backend Share Code & Visual QR Modal (#26) */}
      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share playlist code"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShareOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 flex flex-col items-center gap-4 shadow-2xl text-center"
          >
            <div className="w-full flex items-center justify-between">
              <h2 className="font-headline text-[19px] font-bold text-text-primary">
                Share Playlist (Zero Backend)
              </h2>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-white shadow-lg">
              <svg
                width="168"
                height="168"
                viewBox="0 0 21 21"
                shapeRendering="crispEdges"
                aria-label={`Share code matrix for ${playlist.title}`}
              >
                <rect width="21" height="21" fill="#ffffff" />
                {qrMatrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0D0E11" /> : null
                  )
                )}
              </svg>
            </div>

            <p className="font-caption text-[13px] text-text-secondary">
              Anyone opening this encoded link or pasting the share code in LOKA Library gets all{' '}
              <strong className="text-text-primary">{tracks.length} tracks</strong> instantly — no
              server or account needed.
            </p>

            <div className="w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => copyText(shareUrl, 'Copied playlist share URL!')}
                className="w-full py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold"
              >
                Copy Shareable URL
              </button>
              <button
                type="button"
                onClick={() => copyText(shareCode, 'Copied compact playlist share code!')}
                className="w-full py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold"
              >
                Copy Share Code Only
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
