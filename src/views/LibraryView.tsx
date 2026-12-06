import React, { useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ALBUMS, ARTISTS } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

type LibraryFilter = 'All' | 'Playlists' | 'Albums' | 'Artists' | 'Downloads';

const FILTERS: LibraryFilter[] = ['All', 'Playlists', 'Albums', 'Artists', 'Downloads'];

export const LibraryView: React.FC = () => {
  const {
    navigate,
    likedTrackIds,
    playlists,
    followedPlaylistIds,
    savedAlbumIds,
    downloadedAlbumIds,
    followedArtistIds,
    createPlaylist,
    hasSheetData,
    catalogAlbums,
    catalogArtists,
    youtubeTracks,
  } = useLoka();

  const [filter, setFilter] = useState<LibraryFilter>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const visiblePlaylists = hasSheetData
    ? playlists.filter(
        (p) =>
          p.id.startsWith('sheet-tab-') ||
          p.id === 'sheet-favorites-mix' ||
          p.isUserCreated ||
          followedPlaylistIds.includes(p.id)
      )
    : playlists.filter((p) => followedPlaylistIds.includes(p.id) || p.isUserCreated);

  const visibleAlbums = hasSheetData
    ? catalogAlbums.slice(0, 6)
    : ALBUMS.filter((a) => savedAlbumIds.includes(a.id));
  const downloadedAlbums = (hasSheetData ? catalogAlbums : ALBUMS).filter((a) =>
    downloadedAlbumIds.includes(a.id)
  );
  const visibleArtists = hasSheetData
    ? catalogArtists.slice(0, 6)
    : ARTISTS.filter((a) => followedArtistIds.includes(a.id));

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createPlaylist(newTitle, newDesc || undefined);
    setNewTitle('');
    setNewDesc('');
    setModalOpen(false);
    navigate('playlist', { id: created.id });
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
            Your Library
          </h1>
          <p className="font-body text-[15px] text-text-secondary">
            Playlists, saved albums, followed artists, and Personal YouTube Sheet.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            onClick={() => setModalOpen(true)}
            className="px-4 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>New Playlist</span>
          </button>
        </div>
      </header>

      {/* Filter Tabs */}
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

      {/* Library Grid */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(filter === 'All' || filter === 'Playlists' || filter === 'Downloads') && (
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
                {likedTrackIds.length} tracks · Offline
              </p>
            </div>
          </button>
        )}

        {(filter === 'All' || filter === 'Playlists') && (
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
                {youtubeTracks.length} songs · CSV / Sheet Sync
              </p>
            </div>
          </button>
        )}

        {(filter === 'All' || filter === 'Playlists') &&
          visiblePlaylists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => navigate('playlist', { id: pl.id })}
              className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col gap-2 text-left transition-colors"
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
              <p className="font-caption text-[13px] text-text-secondary truncate w-full">
                Playlist · {pl.trackIds.length} tracks
              </p>
            </button>
          ))}

        {(filter === 'All' || filter === 'Albums') &&
          visibleAlbums.map((al) => (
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
          visibleArtists.map((ar) => (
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
                Create Playlist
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
    </div>
  );
};
