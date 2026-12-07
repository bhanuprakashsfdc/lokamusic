import { IMAGES, MOODS } from '../data/catalog';
import { Album, Artist, Playlist, Track } from '../types/music';
import { LoadedSheetTabSummary } from './youtubeCsv';

export interface DerivedGenreCollection {
  id: string;
  name: string;
  trackIds: string[];
  coverUrl: string;
  subtitle: string;
}

export interface DerivedSheetCatalog {
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  genres: DerivedGenreCollection[];
  moods: string[];
  quickSearchTerms: string[];
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'collection'
  );
}

/**
 * Derives rich Artists, Albums, Playlists (per sheet tab, genre, mood, and favorites),
 * Genres, Moods, and Quick Search terms directly from the user's loaded Google Sheet tracks.
 */
export function buildSheetCatalog(
  youtubeTracks: Track[],
  sheetTabs: LoadedSheetTabSummary[],
  likedTrackIds: string[]
): DerivedSheetCatalog {
  if (youtubeTracks.length === 0) {
    return {
      artists: [],
      albums: [],
      playlists: [],
      genres: [],
      moods: MOODS,
      quickSearchTerms: [],
    };
  }

  // 1. Group by Artist
  const artistGroups = new Map<string, Track[]>();
  for (const track of youtubeTracks) {
    const key = track.artistId || `yt-artist-${slugify(track.artistName)}`;
    const existing = artistGroups.get(key) ?? [];
    existing.push(track);
    artistGroups.set(key, existing);
  }

  // 2. Group by Sheet Tab (or fallback to single "YouTube Sheet" collection)
  const tabGroups = new Map<string, Track[]>();
  for (const track of youtubeTracks) {
    const tabName = track.sheetTab?.trim() || 'YouTube Library';
    const existing = tabGroups.get(tabName) ?? [];
    existing.push(track);
    tabGroups.set(tabName, existing);
  }

  // Preserve sheet tab ordering from workbook when available
  const orderedTabNames: string[] = [];
  for (const tab of sheetTabs) {
    if (tabGroups.has(tab.name) && !orderedTabNames.includes(tab.name)) {
      orderedTabNames.push(tab.name);
    }
  }
  for (const name of tabGroups.keys()) {
    if (!orderedTabNames.includes(name)) {
      orderedTabNames.push(name);
    }
  }

  // 3. Build derived Albums (Movie Soundtracks + one per Sheet Tab + per Artist)
  const albums: Album[] = [];
  const artistAlbumIds = new Map<string, string[]>();

  // 3a. Movie Soundtracks (grouped by normalized movie name)
  const movieGroups = new Map<string, { displayName: string; tracks: Track[] }>();
  for (const track of youtubeTracks) {
    const rawMovie = track.movie?.trim();
    if (!rawMovie) continue;
    const movieKey = slugify(rawMovie);
    const existing = movieGroups.get(movieKey);
    if (existing) {
      existing.tracks.push(track);
    } else {
      movieGroups.set(movieKey, { displayName: rawMovie, tracks: [track] });
    }
  }

  Array.from(movieGroups.entries())
    .sort((a, b) => b[1].tracks.length - a[1].tracks.length || a[1].displayName.localeCompare(b[1].displayName))
    .forEach(([movieSlug, { displayName, tracks }]) => {
      const first = tracks[0];
      const directors = Array.from(
        new Set(tracks.flatMap((t) => t.musicDirectors ?? []))
      ).slice(0, 2);
      const heroes = Array.from(
        new Set(tracks.flatMap((t) => t.heroes ?? []))
      ).slice(0, 2);
      const uniqueArtists = Array.from(new Set(tracks.map((t) => t.artistName)));
      const creditLabel = [
        directors.length ? directors.join(', ') : '',
        heroes.length ? heroes.join(', ') : '',
      ]
        .filter(Boolean)
        .join(' · ');

      albums.push({
        id: `sheet-album-movie-${movieSlug}`,
        title: displayName,
        artistId: first.artistId,
        artistName:
          creditLabel ||
          (uniqueArtists.length > 1
            ? `${uniqueArtists[0]} & ${uniqueArtists.length - 1} more`
            : uniqueArtists[0]),
        year: new Date().getFullYear(),
        type: tracks.length >= 4 ? 'Album' : tracks.length >= 2 ? 'EP' : 'Single',
        coverUrl: first.coverUrl || IMAGES.albumDeccanNights,
        trackIds: tracks.map((t) => t.id),
        audioTag: 'Movie Soundtrack',
      });
    });

  // 3b. One Album per Sheet Tab
  orderedTabNames.forEach((tabName) => {
    const tracks = tabGroups.get(tabName) ?? [];
    if (tracks.length === 0) return;
    const first = tracks[0];
    const albumId = `sheet-album-tab-${slugify(tabName)}`;
    const uniqueArtists = Array.from(new Set(tracks.map((t) => t.artistName)));
    albums.push({
      id: albumId,
      title: tabName,
      artistId: first.artistId,
      artistName:
        uniqueArtists.length > 1
          ? `${uniqueArtists[0]} & ${uniqueArtists.length - 1} more`
          : uniqueArtists[0],
      year: new Date().getFullYear(),
      type: tracks.length >= 4 ? 'Album' : tracks.length >= 2 ? 'EP' : 'Single',
      coverUrl: first.coverUrl || IMAGES.albumMidnightEchoes,
      trackIds: tracks.map((t) => t.id),
      audioTag: 'Google Sheet Collection',
    });
  });

  // 4. Build derived Artists
  const artists: Artist[] = Array.from(artistGroups.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([artistId, tracks]) => {
      const first = tracks[0];
      const uniqueGenres = Array.from(new Set(tracks.map((t) => t.genre).filter(Boolean)));
      const uniqueTabs = Array.from(new Set(tracks.map((t) => t.sheetTab).filter(Boolean)));
      const artistAlbumId = `sheet-album-artist-${slugify(first.artistName)}`;

      albums.push({
        id: artistAlbumId,
        title: `${first.artistName} — Essentials`,
        artistId,
        artistName: first.artistName,
        year: new Date().getFullYear(),
        type: tracks.length >= 4 ? 'Album' : tracks.length >= 2 ? 'EP' : 'Single',
        coverUrl: first.coverUrl || IMAGES.albumIndieHorizon,
        trackIds: tracks.map((t) => t.id),
        audioTag: 'YouTube Library',
      });
      artistAlbumIds.set(artistId, [artistAlbumId]);

      return {
        id: artistId,
        name: first.artistName,
        monthlyListeners: `${tracks.length} song${tracks.length === 1 ? '' : 's'} in your sheet`,
        verified: true,
        avatarUrl: first.coverUrl || IMAGES.artistArjunVerma,
        bio: `Featured in your Google Sheet library${
          uniqueGenres.length ? ` across ${uniqueGenres.slice(0, 3).join(', ')}` : ''
        }${uniqueTabs.length ? ` (${uniqueTabs.join(' · ')})` : ''}.`,
        topHours: Math.max(1, tracks.length * 2),
        popularTrackIds: tracks.map((t) => t.id),
        albumIds: artistAlbumIds.get(artistId) ?? [],
      };
    });

  // 5. Group by Genre
  const genreGroups = new Map<string, Track[]>();
  for (const track of youtubeTracks) {
    const g = track.genre?.trim() || 'Indie / Alt';
    const existing = genreGroups.get(g) ?? [];
    existing.push(track);
    genreGroups.set(g, existing);
  }

  const genres: DerivedGenreCollection[] = Array.from(genreGroups.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([genreName, tracks]) => {
      const topArtists = Array.from(new Set(tracks.map((t) => t.artistName))).slice(0, 2);
      return {
        id: `sheet-genre-${slugify(genreName)}`,
        name: genreName,
        trackIds: tracks.map((t) => t.id),
        coverUrl: tracks[0]?.coverUrl || IMAGES.playlistTopIndia,
        subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'}${
          topArtists.length ? ` · ${topArtists.join(', ')}` : ''
        }`,
      };
    });

  // 6. Group by Mood
  const moodGroups = new Map<string, Track[]>();
  for (const track of youtubeTracks) {
    for (const rawMood of track.moods) {
      const m = rawMood.trim();
      if (!m) continue;
      const existing = moodGroups.get(m) ?? [];
      existing.push(track);
      moodGroups.set(m, existing);
    }
  }
  const moods = Array.from(moodGroups.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([m]) => m);

  // 7. Build derived Playlists
  const playlists: Playlist[] = [];

  // 7a. One playlist per Google Sheet Tab
  orderedTabNames.forEach((tabName, idx) => {
    const tracks = tabGroups.get(tabName) ?? [];
    if (tracks.length === 0) return;
    const topArtists = Array.from(new Set(tracks.map((t) => t.artistName))).slice(0, 3);
    playlists.push({
      id: `sheet-tab-${slugify(tabName)}`,
      title: tabName,
      subtitle: `Sheet #${idx + 1} · ${tracks.length} songs`,
      description: `Loaded directly from the "${tabName}" tab in your Google Sheet${
        topArtists.length ? ` featuring ${topArtists.join(', ')}` : ''
      }.`,
      curator: 'Google Sheet Tab',
      coverUrl: tracks[0]?.coverUrl || IMAGES.playlistTopIndia,
      trackIds: tracks.map((t) => t.id),
      tag: `Sheet #${idx + 1}`,
    });
  });

  // 7b. Favorites from Sheet (if any liked youtube tracks exist)
  const likedSheetTracks = youtubeTracks.filter((t) => likedTrackIds.includes(t.id));
  if (likedSheetTracks.length > 0) {
    playlists.push({
      id: 'sheet-favorites-mix',
      title: 'Sheet Favorites',
      subtitle: `${likedSheetTracks.length} favorited songs`,
      description: 'Your favorited YouTube songs synced from your Google Sheet.',
      curator: 'Your Library',
      coverUrl: likedSheetTracks[0].coverUrl || IMAGES.albumMonsoonRaga,
      trackIds: likedSheetTracks.map((t) => t.id),
      tag: 'Favorites Mix',
    });
  }

  // 7c. All Sheet Songs master mix
  playlists.push({
    id: 'sheet-all-songs',
    title: 'All Sheet Songs',
    subtitle: `${youtubeTracks.length} songs across ${orderedTabNames.length} sheet${
      orderedTabNames.length === 1 ? '' : 's'
    }`,
    description: 'Every song loaded across all tabs of your connected Google Sheet.',
    curator: 'Personal YouTube Library',
    coverUrl: youtubeTracks[0].coverUrl || IMAGES.albumMidnightEchoes,
    trackIds: youtubeTracks.map((t) => t.id),
    tag: 'Complete Sheet',
  });

  // 7d. Per-Genre playlists
  for (const g of genres) {
    playlists.push({
      id: g.id,
      title: g.name,
      subtitle: g.subtitle,
      description: `All ${g.name} tracks from your Google Sheet library.`,
      curator: 'Genre Mix',
      coverUrl: g.coverUrl,
      trackIds: g.trackIds,
      tag: 'Genre',
    });
  }

  // 7e. Per-Mood playlists
  for (const [moodName, tracks] of moodGroups.entries()) {
    playlists.push({
      id: `sheet-mood-${slugify(moodName)}`,
      title: `Mood: ${moodName}`,
      subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'}`,
      description: `${moodName} tracks curated from your Google Sheet.`,
      curator: 'Mood Mix',
      coverUrl: tracks[0]?.coverUrl || IMAGES.playlistLofiChill,
      trackIds: tracks.map((t) => t.id),
      tag: 'Mood',
      mood: moodName,
    });
  }

  // 8. Quick Search Terms (top artists + genres + tab names)
  const quickSearchSet = new Set<string>();
  for (const a of artists.slice(0, 4)) quickSearchSet.add(a.name);
  for (const g of genres.slice(0, 3)) quickSearchSet.add(g.name);
  for (const tab of orderedTabNames.slice(0, 3)) quickSearchSet.add(tab);

  return {
    artists,
    albums,
    playlists,
    genres,
    moods: moods.length > 0 ? moods : MOODS,
    quickSearchTerms: Array.from(quickSearchSet).slice(0, 8),
  };
}
