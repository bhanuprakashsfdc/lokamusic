import React from 'react';
import { useLoka } from '../context/LokaContext';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { TrackRow } from '../components/TrackRow';

export const PlaylistDetailsView: React.FC = () => {
  const {
    route,
    allTracks,
    playlists,
    playList,
    followedPlaylistIds,
    toggleFollowPlaylist,
  } = useLoka();

  const playlist =
    playlists.find((p) => p.id === route.id) ?? playlists[0];

  const tracks = playlist.trackIds
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const isFollowed = followedPlaylistIds.includes(playlist.id);
  const totalSec = tracks.reduce((acc, t) => acc + t.durationSec, 0);
  const mins = Math.round(totalSec / 60);

  return (
    <div className="flex flex-col gap-8">
      <header className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-end gap-6">
        <ArtworkImg
          src={playlist.coverUrl}
          alt={playlist.title}
          className="w-44 h-44 lg:w-48 lg:h-48 rounded-2xl object-cover shrink-0 border border-white/10 shadow-2xl"
        />
        <div className="flex flex-col gap-2 flex-1 min-w-0 w-full">
          <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest truncate">
            {playlist.tag}
          </span>
          <h1
            title={playlist.title}
            className="font-display text-[28px] sm:text-[36px] lg:text-[48px] leading-tight font-extrabold text-text-primary break-words line-clamp-2"
          >
            {playlist.title}
          </h1>
          <p className="font-body text-[15px] text-text-secondary max-w-2xl break-words">
            {playlist.description}
          </p>
          <p className="font-caption text-[13px] text-text-secondary break-words">
            {playlist.curator} · {tracks.length} tracks · {mins} min
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => playList(tracks.map((t) => t.id), false)}
              className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play All</span>
            </button>
            <button
              type="button"
              onClick={() => playList(tracks.map((t) => t.id), true)}
              className="px-6 py-3 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors"
            >
              <MaterialIcon name="shuffle" className="text-[20px]" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              onClick={() => toggleFollowPlaylist(playlist.id)}
              className={`px-6 py-3 rounded-full border font-label text-[14px] font-semibold min-h-[44px] transition-colors ${
                isFollowed
                  ? 'bg-brand-primary/15 border-brand-primary/40 text-brand-primary'
                  : 'bg-surface/80 border-white/10 text-text-primary hover:bg-surface'
              }`}
            >
              {isFollowed ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </header>

      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle overflow-hidden">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            queueContext={tracks.map((t) => t.id)}
          />
        ))}
      </section>
    </div>
  );
};
