import React, { useMemo } from 'react';
import { useLoka } from '../context/LokaContext';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

export const ProfileView: React.FC = () => {
  const {
    navigate,
    allTracks,
    catalogArtists,
    likedTrackIds,
    trackRatings,
    playlists,
    savedSheets,
    listeningStats,
    playTrack,
    playList,
    showToast,
  } = useLoka();

  const totalPlays = useMemo(
    () => Object.values(listeningStats.playCounts).reduce((sum, count) => sum + count, 0),
    [listeningStats.playCounts]
  );

  const minutesStreamed = Math.floor(listeningStats.totalSeconds / 60);
  const hoursStreamed = (listeningStats.totalSeconds / 3600).toFixed(1);

  const fiveStarCount = useMemo(
    () => Object.values(trackRatings).filter((r) => r === 5).length,
    [trackRatings]
  );

  const topPlayedTracks = useMemo(() => {
    const trackMap = new Map(allTracks.map((t) => [t.id, t]));
    return Object.entries(listeningStats.playCounts)
      .map(([id, count]) => ({ track: trackMap.get(id), count }))
      .filter((entry): entry is { track: NonNullable<typeof entry.track>; count: number } =>
        Boolean(entry.track)
      )
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [allTracks, listeningStats.playCounts]);

  const topGenres = useMemo(() => {
    const entries = Object.entries(listeningStats.genrePlays)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const maxCount = entries[0]?.[1] ?? 1;
    return entries.map(([genre, count]) => ({
      genre,
      count,
      pct: Math.max(12, Math.round((count / maxCount) * 100)),
    }));
  }, [listeningStats.genrePlays]);

  const topGenreLabel = topGenres[0]?.genre ?? 'Discovering';

  const topArtists = useMemo(() => {
    const ranked = Object.entries(listeningStats.artistPlays)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    if (ranked.length === 0) {
      return catalogArtists.slice(0, 4).map((a) => ({
        id: a.id,
        name: a.name,
        avatarUrl: a.avatarUrl,
        plays: 0,
      }));
    }

    return ranked.map(([artistName, plays]) => {
      const matchedArtist = catalogArtists.find(
        (a) => a.name.toLowerCase() === artistName.toLowerCase()
      );
      const matchedTrack = allTracks.find(
        (t) => t.artistName.toLowerCase() === artistName.toLowerCase()
      );
      return {
        id: matchedArtist?.id ?? matchedTrack?.artistId ?? '',
        name: artistName,
        avatarUrl:
          matchedArtist?.avatarUrl ??
          matchedTrack?.coverUrl ??
          catalogArtists[0]?.avatarUrl ??
          '',
        plays,
      };
    });
  }, [allTracks, catalogArtists, listeningStats.artistPlays]);

  const handleCopyWrapped = async () => {
    const topSongLine = topPlayedTracks[0]
      ? `Top Song: ${topPlayedTracks[0].track.title} — ${topPlayedTracks[0].track.artistName} (${topPlayedTracks[0].count} plays)`
      : 'Top Song: Just getting started';
    const topArtistLine = topArtists[0]
      ? `Top Artist: ${topArtists[0].name}${topArtists[0].plays > 0 ? ` (${topArtists[0].plays} plays)` : ''}`
      : 'Top Artist: Exploring';
    const summary = [
      'My LOKA Wrapped (100% Local & Private)',
      `Listening Time: ${minutesStreamed} min (${hoursStreamed} hrs)`,
      `Total Plays: ${totalPlays} | Liked Songs: ${likedTrackIds.length} | 5★ Gems: ${fiveStarCount}`,
      `Top Genre: ${topGenreLabel}`,
      topArtistLine,
      topSongLine,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      showToast('Copied your LOKA Wrapped summary card');
    } catch {
      showToast('Could not access clipboard');
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Local Wrapped Header */}
      <header className="rounded-2xl bg-gradient-to-br from-brand-primary/20 via-elevated/80 to-surface/90 backdrop-blur-2xl border border-brand-primary/30 p-6 lg:p-8 flex flex-col sm:flex-row items-center gap-6">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-brand-primary/20 border-2 border-brand-primary flex flex-col items-center justify-center shrink-0 text-brand-primary shadow-lg">
          <MaterialIcon name="auto_graph" filled className="text-[42px]" />
          <span className="font-caption text-[11px] font-bold uppercase tracking-widest mt-0.5">
            Wrapped
          </span>
        </div>
        <div className="flex flex-col gap-1.5 text-center sm:text-left flex-1 min-w-0 w-full">
          <span className="font-caption text-[12px] font-semibold text-brand-primary uppercase tracking-widest truncate">
            On-Device Listening Insights · Zero Login
          </span>
          <h1 className="font-headline text-[28px] lg:text-[32px] font-bold text-text-primary break-words">
            Your LOKA Wrapped
          </h1>
          <p className="font-body text-[15px] text-text-secondary break-words">
            Tracked privately in your browser vault · {playlists.length} Playlists ·{' '}
            {savedSheets.length} Saved Sheets · {likedTrackIds.length} Liked Tracks
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyWrapped()}
            className="px-5 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="share" className="text-[18px]" />
            <span>Copy Wrapped Card</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="px-5 py-2.5 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="settings" className="text-[18px]" />
            <span>Vault &amp; Themes</span>
          </button>
        </div>
      </header>

      {/* Core KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">
            Minutes Streamed
          </span>
          <span className="font-headline text-[28px] font-bold text-brand-primary tabular-nums truncate">
            {minutesStreamed.toLocaleString()}
          </span>
          <span className="font-caption text-[12px] text-text-muted truncate">
            {hoursStreamed} hrs on this device
          </span>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">
            Total Song Plays
          </span>
          <span className="font-headline text-[28px] font-bold text-text-primary tabular-nums truncate">
            {totalPlays.toLocaleString()}
          </span>
          <span className="font-caption text-[12px] text-text-muted truncate">
            {fiveStarCount} rated 5★ gems
          </span>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">Top Genre</span>
          <span
            title={topGenreLabel}
            className="font-headline text-[24px] sm:text-[28px] font-bold text-text-primary truncate"
          >
            {topGenreLabel}
          </span>
          <span className="font-caption text-[12px] text-text-muted truncate">
            {topGenres[0] ? `${topGenres[0].count} plays` : 'Play songs to unlock'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('liked')}
          className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 hover:border-brand-primary/50 p-5 flex flex-col gap-1 text-left transition-colors"
        >
          <span className="font-caption text-[13px] text-text-secondary truncate">
            Liked Tracks
          </span>
          <span className="font-headline text-[28px] font-bold text-text-primary tabular-nums truncate">
            {likedTrackIds.length}
          </span>
          <span className="font-caption text-[12px] text-brand-primary truncate">
            Open Liked Songs →
          </span>
        </button>
      </section>

      {/* Top Played Songs + Genre Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section className="lg:col-span-3 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Most Played Tracks
              </h2>
              <p className="font-caption text-[13px] text-text-secondary">
                Your personal heavy rotation from this browser.
              </p>
            </div>
            {topPlayedTracks.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  playList(
                    topPlayedTracks.map((item) => item.track.id),
                    false
                  )
                }
                className="px-4 py-2 rounded-full bg-brand-primary/15 border border-brand-primary/40 hover:bg-brand-primary hover:text-on-brand-primary text-brand-primary font-label text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MaterialIcon name="play_arrow" filled className="text-[18px]" />
                <span>Play Top Mix</span>
              </button>
            )}
          </div>

          {topPlayedTracks.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <MaterialIcon name="headphones" className="text-[36px] text-text-muted" />
              <p className="font-body text-[14px] text-text-secondary">
                Play a few tracks and your top songs will automatically appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {topPlayedTracks.map(({ track, count }, idx) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() =>
                    playTrack(
                      track.id,
                      topPlayedTracks.map((item) => item.track.id)
                    )
                  }
                  className="flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-xl hover:bg-elevated/60 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 text-center font-headline text-[16px] font-bold text-brand-primary tabular-nums shrink-0">
                      #{idx + 1}
                    </span>
                    <ArtworkImg
                      src={track.coverUrl}
                      alt={track.title}
                      className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-title text-[15px] font-semibold text-text-primary truncate">
                        {track.title}
                      </p>
                      <p className="font-caption text-[13px] text-text-secondary truncate">
                        {track.artistName} · {track.genre}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-elevated border border-white/10 font-caption text-[12px] font-semibold text-text-primary tabular-nums shrink-0">
                    {count} {count === 1 ? 'play' : 'plays'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Genre DNA */}
        <section className="lg:col-span-2 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Genre DNA
            </h2>
            <p className="font-caption text-[13px] text-text-secondary">
              Your top vibes based on listening history.
            </p>
          </div>

          {topGenres.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <MaterialIcon name="equalizer" className="text-[36px] text-text-muted" />
              <p className="font-body text-[14px] text-text-secondary">
                Stream songs across moods and genres to build your sound profile.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {topGenres.map((item) => (
                <div key={item.genre} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-label font-semibold text-text-primary truncate">
                      {item.genre}
                    </span>
                    <span className="font-caption text-text-secondary tabular-nums shrink-0">
                      {item.count} {item.count === 1 ? 'play' : 'plays'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all duration-500"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Top Artists */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          Top Artists
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {topArtists.map((artist) => (
            <button
              key={artist.name}
              type="button"
              onClick={() => {
                if (artist.id) {
                  navigate('artist', { id: artist.id });
                } else {
                  navigate('search', { query: artist.name });
                }
              }}
              className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col items-center gap-2.5 transition-colors"
            >
              <ArtworkImg
                src={artist.avatarUrl}
                alt={artist.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border border-white/10"
              />
              <h3
                title={artist.name}
                className="font-title text-[16px] font-semibold text-text-primary truncate w-full text-center"
              >
                {artist.name}
              </h3>
              <span className="font-caption text-[12px] text-text-secondary tabular-nums">
                {artist.plays > 0
                  ? `${artist.plays} ${artist.plays === 1 ? 'play' : 'plays'}`
                  : 'Featured Artist'}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
