import { Track } from '../types/music';

/**
 * Normalizes punctuation and spacing so queries like "ar rahman", "spb", or "allu arjun telugu"
 * cleanly match "A. R. Rahman", "S. P. Balasubrahmanyam", and multi-field track metadata.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  return norm ? norm.split(' ').filter(Boolean) : [];
}

export function matchesTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const norm = normalizeSearchText(haystack);
  return tokens.every((tok) => norm.includes(tok));
}

export function buildTrackSearchHaystack(track: Track): string {
  return [
    track.title,
    track.movie ?? '',
    track.artistName,
    track.albumTitle,
    track.genre,
    track.region,
    track.language ?? '',
    track.sheetTab ?? '',
    track.notes ?? '',
    track.moods.join(' '),
    (track.heroes ?? []).join(' '),
    (track.heroines ?? []).join(' '),
    (track.musicDirectors ?? []).join(' '),
    (track.singers ?? []).join(' '),
  ].join(' ');
}

export function scoreTrackSearchMatch(track: Track, query: string, tokens: string[]): number {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return 1;

  const normTitle = normalizeSearchText(track.title);
  if (normTitle === normQuery) return 100;

  const normMovie = track.movie ? normalizeSearchText(track.movie) : '';
  if (normMovie && normMovie === normQuery) return 92;

  if (normTitle.startsWith(normQuery)) return 85;
  if (normMovie && normMovie.startsWith(normQuery)) return 80;
  if (normMovie && normMovie.includes(normQuery)) return 75;
  if (normTitle.includes(normQuery)) return 70;

  const creditsText = normalizeSearchText(
    [
      ...(track.heroes ?? []),
      ...(track.heroines ?? []),
      ...(track.musicDirectors ?? []),
      ...(track.singers ?? []),
      track.artistName,
    ].join(' ')
  );
  if (creditsText.includes(normQuery)) return 60;

  const full = normalizeSearchText(buildTrackSearchHaystack(track));
  if (tokens.every((tok) => full.includes(tok))) return 40;

  return 0;
}
