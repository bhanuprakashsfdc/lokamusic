export type RouteName =
  | 'home'
  | 'explore'
  | 'spotlight'
  | 'search'
  | 'library'
  | 'liked'
  | 'playlist'
  | 'album'
  | 'artist'
  | 'queue'
  | 'now-playing'
  | 'lyrics'
  | 'profile'
  | 'settings'
  | 'youtube-library';

export type CreditRole = 'hero' | 'heroine' | 'director' | 'singer';

export interface RouteEntry {
  name: RouteName;
  id?: string;
  query?: string;
  mood?: string;
}

export interface LyricLine {
  time: number; // seconds
  en: string;
  hi: string;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  featuredArtist?: string;
  albumId: string;
  albumTitle: string;
  durationSec: number;
  coverUrl: string;
  plays: string;
  moods: string[];
  region: string;
  genre: string;
  movie?: string;
  language?: string;
  singers?: string[];
  musicDirectors?: string[];
  heroes?: string[];
  heroines?: string[];
  synthScale: number[];
  synthTempoMs: number;
  lyrics: LyricLine[];
  youtubeUrl?: string;
  youtubeVideoId?: string;
  audioUrl?: string;
  hookSec?: number;
  notes?: string;
  sheetTab?: string;
  source?: 'catalog' | 'youtube';
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  year: number;
  type: 'Album' | 'EP' | 'Single';
  coverUrl: string;
  trackIds: string[];
  audioTag: string;
}

export interface Playlist {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  curator: string;
  coverUrl: string;
  trackIds: string[];
  tag: string;
  region?: string;
  mood?: string;
  folder?: string;
  isUserCreated?: boolean;
}

export interface SavedSheetProfile {
  id: string;
  name: string;
  url: string;
  trackCount: number;
  lastSyncedAt: string;
}

export interface ListeningStats {
  totalSeconds: number;
  playCounts: Record<string, number>;
  artistPlays: Record<string, number>;
  genrePlays: Record<string, number>;
}

export type ThemeId = 'amber-studio' | 'midnight-oled' | 'emerald-vinyl' | 'sunset-warm';
export type SleepTimerValue = number | 'end-of-song' | null;

export interface Artist {
  id: string;
  name: string;
  monthlyListeners: string;
  verified: boolean;
  avatarUrl: string;
  bio: string;
  topHours?: number;
  popularTrackIds: string[];
  albumIds: string[];
}

export interface PodcastItem {
  id: string;
  title: string;
  host: string;
  episode: string;
  duration: string;
  coverUrl: string;
}

export type AudioQuality = 'Lossless' | 'High' | 'Normal';
export type EqualizerPreset = 'Studio' | 'Warm Bass' | 'Acoustic' | 'Vocal Boost';
export type RepeatMode = 'off' | 'all' | 'one';
export type LyricsSize = 'M' | 'L' | 'XL';
export type LyricsLang = 'en' | 'bilingual';

export interface AudioDevice {
  id: string;
  name: string;
  protocol: string;
  icon: string;
}
