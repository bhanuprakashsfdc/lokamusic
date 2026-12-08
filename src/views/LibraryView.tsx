import React, { useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ALBUMS, ARTISTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { LazyLoadFooter, useLazyPagination } from '../components/LazyLoadFooter';

type LibraryFilter = 'All' | 'Playlists' | 'Albums' | 'Artists' | 'Downloads';

const FILTERS: LibraryFilter[] = ['All', 'Playlists', 'Albums', 'Artists', 'Downloads'];
const SUGGESTED_FOLDERS = ['Gym', 'Focus', 'Drive', 'Chill', 'Party'];

export const LibraryView: React.FC = () => {
  const {
    navigate,
    likedTrackIds,
    playlists,
    followedPlaylistIds,
    pinnedPlaylistIds,
    savedAlbumIds,
    downloadedAlbumIds,
    followedArtistIds,
    createPlaylist,
    importSharedPlaylistCode,
    hasSheetData,
    catalogAlbums,
    catalogArtists,
    youtubeTracks,
  } = useLoka();

  const [filter, setFilter] = useState<LibraryFilter>('All');
  const [selectedFolder, setSelectedFolder] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newFolder, setNewFolder] = useState('');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState('');

  const allVisiblePlaylists = useMemo(
    () =>
      hasSheetData
        ? playlists.filter(
            (p) =>
              p.id.startsWith('sheet-tab-') ||
              p.id === 'sheet-favorites-mix' ||
              p.isUserCreated ||
              followedPlaylistIds.includes(p.id)
          )
        : playlists.filter((p) => followedPlaylistIds.includes(p.id) || p.isUserCreated),
    [followedPlaylistIds, hasSheetData, playlists]
  );

  const availableFolders = useMemo(() => {
    const set = new Set<string>();
    for (const pl of allVisiblePlaylists) {
      if (pl.folder && pl.folder.trim()) {
        set.add(pl.folder.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allVisiblePlaylists]);

  const visiblePlaylists = useMemo(() => {
    const base =
      selectedFolder === 'All'
        ? allVisiblePlaylists
        : allVisiblePlaylists.filter((p) => (p.folder ?? '').trim() === selectedFolder);
    return [...base].sort((a, b) => {
      const aPinned = pinnedPlaylistIds.includes(a.id) ? 1 : 0;
      const bPinned = pinnedPlaylistIds.includes(b.id) ? 1 : 0;
      return bPinned - aPinned;
    });
  }, [allVisiblePlaylists, pinnedPlaylistIds, selectedFolder]);

  const allAlbums = useMemo(
    () =>
      hasSheetData
        ? catalogAlbums
        : ALBUMS.filter((a) => savedAlbumIds.includes(a.id)),
    [catalogAlbums, hasSheetData, savedAlbumIds]
  );

  const downloadedAlbums = useMemo(
    () =>
      (hasSheetData ? catalogAlbums : ALBUMS).filter((a) =>
        downloadedAlbumIds.includes(a.id)
      ),
    [catalogAlbums, downloadedAlbumIds, hasSheetData]
  );

  const allArtists = useMemo(
    () =>
      hasSheetData
        ? catalogArtists
        : ARTISTS.filter((a) => followedArtistIds.includes(a.id)),
    [catalogArtists, followedArtistIds, hasSheetData]
  );

  const playlistsPagination = useLazyPagination(visiblePlaylists, {
    initialSize: 24,
    pageSize: 24,
    resetKey: `${filter}|${selectedFolder}`,
  });

  const albumsPagination = useLazyPagination(allAlbums, {
    initialSize: filter === 'Albums' ? 24 : 6,
    pageSize: 24,
    resetKey: filter,
  });

  const artistsPagination = useLazyPagination(allArtists, {
    initialSize: filter === 'Artists' ? 24 : 6,
    pageSize: 24,
    resetKey: filter,
  });

  const displayedPlaylists =
    filter === 'Playlists' ? playlistsPagination.visibleItems : visiblePlaylists.slice(0, 12);
  const displayedAlbums =
    filter === 'Albums' ? albumsPagination.visibleItems : allAlbums.slice(0, 6);
  const displayedArtists =
    filter === 'Artists' ? artistsPagination.visibleItems : allArtists.slice(0, 6);

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createPlaylist(newTitle, newDesc || undefined, {
      folder: newFolder.trim() || undefined,
    });
    setNewTitle('');
    setNewDesc('');
    setNewFolder('');
    setModalOpen(false);
    navigate('playlist', { id: created.id });
  };

  const handleImportShareCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareCodeInput.trim()) return;
    const imported = importSharedPlaylistCode(shareCodeInput.trim());
    if (imported) {
      setShareCodeInput('');
      setImportModalOpen(false);
      navigate('playlist', { id: imported.id });
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
            Your Library
          </h1>
          <p className="font-body text-[15px] text-text-secondary">
            Local playlists, folders, shareable mixtapes, and Personal YouTube Sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('youtube-library')}
            className="px-4 py-2.5 rounded-full bg-elevated/80 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="smart_display" className="text-[20px] text-brand-primary" />
            <span>YouTube Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="px-4 py-2.5 rounded-full bg-elevated/80 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="qr_code_scanner" className="text-[20px] text-brand-primary" />
            <span>Import Code</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>New Playlist</span>
          </button>
        </div>
      </header>

      {/* Filter Tabs + Folder Chips */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-full font-label text-[14px] font-semibold min-h-[44px] transition-colors whitespace-nowrap ${
                filter === f
                  ? 'bg-brand-primary text-on-brand-primary'
                  : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {(filter === 'All' || filter === 'Playlists') && availableFolders.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-caption text-[12px] uppercase tracking-wider text-text-secondary inline-flex items-center gap-1 mr-1">
              <MaterialIcon name="folder" className="text-[16px]" />
              Folders:
            </span>
            <button
              type="button"
              onClick={() => setSelectedFolder('All')}
              className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                selectedFolder === 'All'
                  ? 'bg-brand-primary/20 border border-brand-primary/50 text-brand-primary'
                  : 'bg-surface/80 border border-white/10 text-text-secondary hover:text-text-primary'
              }`}
            >
              All Folders
            </button>
            {availableFolders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setSelectedFolder(folder)}
                className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                  selectedFolder === folder
                    ? 'bg-brand-primary/20 border border-brand-primary/50 text-brand-primary'
                    : 'bg-surface/80 border border-white/10 text-text-secondary hover:text-text-primary'
                }`}
              >
                <MaterialIcon name="folder" className="text-[14px]" />
                <span>{folder}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Library Grid */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(filter === 'All' || filter === 'Playlists' || filter === 'Downloads') &&
          selectedFolder === 'All' && (
            <button
              type="button"
              onClick={() => navigate('liked')}
              className="min-w-0 overflow-hidden rounded-2xl bg-brand-primary/15 border border-brand-primary/40 hover:border-brand-primary p-4 flex flex-col justify-between gap-4 min-h-[220px] text-left transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="favorite" filled className="text-[24px]" />
              </div>
              <div className="min-w-0 w-full">
                <h3 className="font-headline text-[20px] font-semibold text-text-primary truncate">
                  Liked Songs
                </h3>
                <p className="font-caption text-[13px] text-text-secondary truncate">
                  {likedTrackIds.length} tracks · Local Vault
                </p>
              </div>
            </button>
          )}

        {(filter === 'All' || filter === 'Playlists') && selectedFolder === 'All' && (
          <button
            type="button"
            onClick={() => navigate('youtube-library')}
            className="min-w-0 overflow-hidden rounded-2xl bg-elevated/75 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col justify-between gap-4 min-h-[220px] text-left transition-colors"
          >
            <div className="w-12 h-12 rounded-xl bg-surface border border-white/10 text-brand-primary flex items-center justify-center shrink-0">
              <MaterialIcon name="smart_display" filled className="text-[24px]" />
            </div>
            <div className="min-w-0 w-full">
              <h3 className="font-headline text-[20px] font-semibold text-text-primary truncate">
                YouTube Library
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate">
                {youtubeTracks.length} songs · Multi-Sheet Sync
              </p>
            </div>
          </button>
        )}

        {(filter === 'All' || filter === 'Playlists') &&
          displayedPlaylists.map((pl) => {
            const isPinned = pinnedPlaylistIds.includes(pl.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate('playlist', { id: pl.id })}
                className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors relative"
              >
                <div className="relative w-full">
                  <ArtworkImg
                    src={pl.coverUrl}
                    alt={pl.title}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                  {(isPinned || pl.folder) && (
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                      {pl.folder ? (
                        <span className="px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 font-caption text-[11px] font-semibold text-white truncate max-w-[110px]">
                          {pl.folder}
                        </span>
                      ) : (
                        <span />
                      )}
                      {isPinned && (
                        <span className="w-6 h-6 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0 shadow">
                          <MaterialIcon name="push_pin" filled className="text-[13px]" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <h3
                  title={pl.title}
                  className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
                >
                  {pl.title}
                </h3>
                <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                  Playlist · {pl.trackIds.length} tracks
                </p>
              </button>
            );
          })}

        {(filter === 'All' || filter === 'Albums') &&
          selectedFolder === 'All' &&
          displayedAlbums.map((al) => (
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
              <p
                title={`Album · ${al.artistName}`}
                className="font-caption text-[13px] text-text-secondary truncate w-full"
              >
                Album · {al.artistName}
              </p>
            </button>
          ))}

        {filter === 'Downloads' &&
          downloadedAlbums.map((al) => (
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
              <p className="font-caption text-[13px] text-success truncate w-full">
                Downloaded · 24-bit FLAC
              </p>
            </button>
          ))}

        {(filter === 'All' || filter === 'Artists') &&
          selectedFolder === 'All' &&
          displayedArtists.map((ar) => (
            <button
              key={ar.id}
              type="button"
              onClick={() => navigate('artist', { id: ar.id })}
              className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-center transition-colors"
            >
              <ArtworkImg
                src={ar.avatarUrl}
                alt={ar.name}
                className="aspect-square w-full rounded-full object-cover"
              />
              <h3
                title={ar.name}
                className="font-title text-[16px] font-semibold text-text-primary truncate w-full"
              >
                {ar.name}
              </h3>
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Artist · Followed
              </p>
            </button>
          ))}
      </section>

      {filter === 'Playlists' && playlistsPagination.totalCount > playlistsPagination.pageSize && (
        <div className="rounded-2xl bg-surface/60 border border-white/10 overflow-hidden">
          <LazyLoadFooter
            visibleCount={playlistsPagination.visibleCount}
            totalCount={playlistsPagination.totalCount}
            hasMore={playlistsPagination.hasMore}
            pageSize={playlistsPagination.pageSize}
            itemLabel="playlists"
            onLoadMore={playlistsPagination.loadMore}
            sentinelRef={playlistsPagination.sentinelRef}
          />
        </div>
      )}

      {filter === 'Albums' && albumsPagination.totalCount > albumsPagination.pageSize && (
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

      {filter === 'Artists' && artistsPagination.totalCount > artistsPagination.pageSize && (
        <div className="rounded-2xl bg-surface/60 border border-white/10 overflow-hidden">
          <LazyLoadFooter
            visibleCount={artistsPagination.visibleCount}
            totalCount={artistsPagination.totalCount}
            hasMore={artistsPagination.hasMore}
            pageSize={artistsPagination.pageSize}
            itemLabel="artists"
            onLoadMore={artistsPagination.loadMore}
            sentinelRef={artistsPagination.sentinelRef}
          />
        </div>
      )}

      {/* New Playlist Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create new playlist"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreatePlaylist}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Create Local Playlist
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[13px] font-semibold text-text-secondary">
                Playlist Name
              </span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Late Night Hyderabad"
                className="rounded-xl bg-elevated border border-white/10 px-4 py-3 text-[15px] text-text-primary focus:border-brand-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[13px] font-semibold text-text-secondary">
                Description
              </span>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Optional mood or story"
                className="rounded-xl bg-elevated border border-white/10 px-4 py-3 text-[15px] text-text-primary focus:border-brand-primary focus:outline-none"
              />
            </label>
            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[13px] font-semibold text-text-secondary">
                  Folder (Optional)
                </span>
                <input
                  type="text"
                  value={newFolder}
                  onChange={(e) => setNewFolder(e.target.value)}
                  placeholder="e.g. Gym, Focus, Drive"
                  className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_FOLDERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNewFolder(newFolder === f ? '' : f)}
                    className={`px-2.5 py-1 rounded-full font-caption text-[12px] font-semibold transition-colors ${
                      newFolder === f
                        ? 'bg-brand-primary text-on-brand-primary'
                        : 'bg-elevated border border-white/10 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Share Code Modal (#26) */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import playlist share code"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setImportModalOpen(false)}
        >
          <form
            onSubmit={handleImportShareCode}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Import Mixtape Code
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="font-caption text-[13px] text-text-secondary">
              Paste a LOKA playlist share URL or compact share code from a friend to import their custom mix locally—no login needed.
            </p>
            <textarea
              rows={4}
              required
              value={shareCodeInput}
              onChange={(e) => setShareCodeInput(e.target.value)}
              placeholder="Paste #share-pl=... URL or encoded mixtape code..."
              className="w-full rounded-xl bg-elevated border border-white/10 p-3.5 text-[13px] font-mono text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none"
            />
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Import Playlist
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
