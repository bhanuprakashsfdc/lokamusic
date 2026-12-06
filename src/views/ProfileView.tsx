import React from 'react';
import { useLoka } from '../context/LokaContext';
import { ARTISTS, USER_PROFILE } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

export const ProfileView: React.FC = () => {
  const { navigate, likedTrackIds, followedArtistIds, playlists } = useLoka();

  const topArtists = ARTISTS.filter((a) => followedArtistIds.includes(a.id));

  return (
    <div className="flex flex-col gap-8">
      <header className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-6 lg:p-8 flex flex-col sm:flex-row items-center gap-6">
        <ArtworkImg
          src={USER_PROFILE.avatarUrl}
          alt={USER_PROFILE.name}
          className="w-32 h-32 rounded-full object-cover border-2 border-brand-primary shrink-0"
        />
        <div className="flex flex-col gap-1 text-center sm:text-left flex-1 min-w-0 w-full">
          <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest truncate">
            {USER_PROFILE.fullTier}
          </span>
          <h1 className="font-headline text-[28px] font-bold text-text-primary break-words">
            {USER_PROFILE.name}
          </h1>
          <p className="font-body text-[15px] text-text-secondary break-words">
            {USER_PROFILE.handle} · {playlists.length} Playlists · {followedArtistIds.length}{' '}
            Artists Followed
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('settings')}
          className="px-6 py-3 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <MaterialIcon name="settings" className="text-[18px]" />
          <span>Account Settings</span>
        </button>
      </header>

      {/* Listening Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">
            Minutes Streamed (Month)
          </span>
          <span className="font-headline text-[28px] font-bold text-brand-primary tabular-nums truncate">
            {USER_PROFILE.minutesStreamed.toLocaleString()}
          </span>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">Top Genre</span>
          <span
            title={USER_PROFILE.topGenre}
            className="font-headline text-[28px] font-bold text-text-primary truncate"
          >
            {USER_PROFILE.topGenre}
          </span>
        </div>
        <button
          type="button"
          onClick={() => navigate('liked')}
          className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 p-6 flex flex-col gap-1 text-left transition-colors"
        >
          <span className="font-caption text-[13px] text-text-secondary truncate">Liked Tracks</span>
          <span className="font-headline text-[28px] font-bold text-text-primary tabular-nums truncate">
            {likedTrackIds.length}
          </span>
        </button>
      </section>

      {/* Favorite Artists */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          Top Artists This Month
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {topArtists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => navigate('artist', { id: artist.id })}
              className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col items-center gap-3 transition-colors"
            >
              <ArtworkImg
                src={artist.avatarUrl}
                alt={artist.name}
                className="w-28 h-28 rounded-full object-cover"
              />
              <h3
                title={artist.name}
                className="font-title text-[16px] font-semibold text-text-primary truncate w-full text-center"
              >
                {artist.name}
              </h3>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
