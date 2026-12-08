import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { audioEngine } from '../audio/audioEngine';
import {
  ALBUMS,
  ARTISTS,
  AUDIO_DEVICES,
  INITIAL_PLAYLISTS,
  INITIAL_RECENT_SEARCHES,
  MOODS,
  TRACKS,
  TRENDING_SEARCHES,
} from '../data/catalog';
import {
  Album,
  Artist,
  AudioDevice,
  AudioQuality,
  EqualizerPreset,
  ListeningStats,
  LyricsLang,
  LyricsSize,
  Playlist,
  RepeatMode,
  RouteEntry,
  RouteName,
  SavedSheetProfile,
  SleepTimerValue,
  ThemeId,
  Track,
} from '../types/music';
import {
  applyLokaTheme,
  decodePlaylistShareCode,
} from '../utils/clientFeatures';
import {
  buildCreditsIndex,
  CreditsIndex,
} from '../utils/creditsIndex';
import {
  buildSheetCatalog,
  DerivedGenreCollection,
} from '../utils/sheetCatalog';
import {
  buildYouTubeTrack,
  fetchAllTabsFromSheetLink,
  fetchDefaultServerSheet,
  LoadedSheetTabSummary,
  ParsedLokaCsvResult,
  parseLokaCsv,
} from '../utils/youtubeCsv';

interface SyncStatusInfo {
  sourceLabel: string;
  tracksImported: number;
  syncedAt: string;
  tabCount?: number;
  isTemplateEmpty?: boolean;
}

export interface AbLoopState {
  startSec: number | null;
  endSec: number | null;
}

export interface ResumeSessionInfo {
  trackId: string;
  progressSec: number;
}

interface LokaContextValue {
  // Navigation & history
  route: RouteEntry;
  canGoBack: boolean;
  canGoForward: boolean;
  navigate: (name: RouteName, opts?: { id?: string; query?: string; mood?: string }) => void;
  goBack: () => void;
  goForward: () => void;

  // Active catalog
  hasSheetData: boolean;
  allTracks: Track[];
  youtubeTracks: Track[];
  catalogTracks: Track[];
  catalogArtists: Artist[];
  catalogAlbums: Album[];
  catalogGenres: DerivedGenreCollection[];
  catalogMoods: string[];
  creditsIndex: CreditsIndex;
  quickSearchTerms: string[];

  // Playback state
  currentTrack: Track;
  isPlaying: boolean;
  progressSec: number;
  volume: number; // 0 to 1
  shuffle: boolean;
  repeat: RepeatMode;
  playbackSpeed: number;
  sleepTimerMin: SleepTimerValue;
  sleepTimerRemainingSec: number | null;
  abLoop: AbLoopState;
  activeDevice: AudioDevice;
  queueIds: string[];
  recentlyPlayedIds: string[];
  resumeSession: ResumeSessionInfo | null;
  dismissResumeSession: () => void;
  resumeLastSession: () => void;

  // External YouTube / Direct Audio Bridge coordination
  externalSeekRequest: number | null;
  clearExternalSeekRequest: () => void;
  syncYouTubeTime: (currentSec: number, durationSec?: number) => void;
  syncYouTubePlayState: (playing: boolean) => void;
  handleYouTubeEnded: () => void;

  // Playback actions
  playTrack: (trackId: string, queueList?: string[], startSec?: number) => void;
  playList: (trackIds: string[], shuffleStart?: boolean) => void;
  togglePlayPause: () => void;
  setPlayingState: (playing: boolean) => void;
  seekTo: (sec: number) => void;
  skipToHook: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  cyclePlaybackSpeed: () => void;
  setPlaybackSpeed: (speed: number) => void;
  setSleepTimerMin: (mins: SleepTimerValue) => void;
  setLoopPointA: () => void;
  setLoopPointB: () => void;
  clearAbLoop: () => void;
  setActiveDevice: (device: AudioDevice) => void;
  addToQueue: (trackId: string) => void;
  playNext: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (index: number, direction: 'up' | 'down') => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  saveQueueAsPlaylist: (name?: string) => Playlist | null;

  // Discovery & Smart Radios
  playVibeRadio: (vibe: string) => void;
  playSurpriseMe: () => void;
  playArtistRadio: (artistId: string) => void;
  playTabMashup: (tabNames: string[]) => void;

  // Overlay & Immersion Modes
  gymLockOpen: boolean;
  setGymLockOpen: (open: boolean) => void;
  carModeOpen: boolean;
  setCarModeOpen: (open: boolean) => void;
  pipVideoOpen: boolean;
  setPipVideoOpen: (open: boolean) => void;
  pomodoroOpen: boolean;
  setPomodoroOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  ambilightEnabled: boolean;
  toggleAmbilight: () => void;

  // Personal YouTube Library & Multi-Sheet Switcher
  sheetUrl: string;
  setSheetUrl: (url: string) => void;
  savedSheets: SavedSheetProfile[];
  saveSheetProfile: (name: string, url: string) => void;
  switchSavedSheet: (profileId: string) => Promise<void>;
  removeSavedSheet: (profileId: string) => void;
  sheetTabs: LoadedSheetTabSummary[];
  isSyncingSheet: boolean;
  lastSyncInfo: SyncStatusInfo | null;
  syncError: string | null;
  syncFromSheetUrl: (urlOverride?: string) => Promise<void>;
  importFromCsvText: (csvText: string, sourceLabel: string) => number;
  addYouTubeTrack: (input: {
    title: string;
    artist: string;
    genre: string;
    mood: string;
    youtubeUrl: string;
    notes?: string;
    favorite?: boolean;
  }) => Track;
  removeYouTubeTrack: (trackId: string) => void;

  // Library, Folders, Ratings, Tags, Hidden & Preferences
  likedTrackIds: string[];
  toggleLikeTrack: (trackId: string) => void;
  hiddenTrackIds: string[];
  toggleHideTrack: (trackId: string) => void;
  trackRatings: Record<string, number>;
  setTrackRating: (trackId: string, rating: number) => void;
  trackTags: Record<string, string[]>;
  toggleTrackTag: (trackId: string, tag: string) => void;
  savedAlbumIds: string[];
  toggleSaveAlbum: (albumId: string) => void;
  downloadedAlbumIds: string[];
  toggleDownloadAlbum: (albumId: string) => void;
  followedArtistIds: string[];
  toggleFollowArtist: (artistId: string) => void;
  followedPlaylistIds: string[];
  toggleFollowPlaylist: (playlistId: string) => void;
  pinnedPlaylistIds: string[];
  togglePinPlaylist: (playlistId: string) => void;
  playlists: Playlist[];
  createPlaylist: (
    title: string,
    description?: string,
    options?: { trackIds?: string[]; folder?: string }
  ) => Playlist;
  renamePlaylist: (playlistId: string, newTitle: string) => void;
  deletePlaylist: (playlistId: string) => void;
  setPlaylistFolder: (playlistId: string, folder: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  importSharedPlaylistCode: (rawCode: string) => Playlist | null;

  // Local Wrapped Stats
  listeningStats: ListeningStats;

  // Search
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;

  // Lyrics preferences
  lyricsSize: LyricsSize;
  cycleLyricsSize: () => void;
  lyricsLang: LyricsLang;
  toggleLyricsLang: () => void;

  // Settings & JSON Vault
  themeId: ThemeId;
  setThemeId: (theme: ThemeId) => void;
  audioQuality: AudioQuality;
  setAudioQuality: (q: AudioQuality) => void;
  crossfadeEnabled: boolean;
  toggleCrossfade: () => void;
  eqPreset: EqualizerPreset;
  setEqPreset: (preset: EqualizerPreset) => void;
  privateSession: boolean;
  togglePrivateSession: () => void;
  exportVaultJson: () => string;
  importVaultJson: (jsonText: string) => boolean;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const LokaContext = createContext<LokaContextValue | null>(null);

const STORAGE_KEY = 'loka_music_state_v3';
const TRACKS_CACHE_KEY = 'loka_tracks_cache_v1';
const ATTACHED_CSV_PATH = '/assets/aistudio/lokamusic_987428b4';
const TAB_INSTANCE_ID = `loka-tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface StoredState {
  likedTrackIds: string[];
  hiddenTrackIds: string[];
  trackRatings: Record<string, number>;
  trackTags: Record<string, string[]>;
  savedAlbumIds: string[];
  downloadedAlbumIds: string[];
  followedArtistIds: string[];
  followedPlaylistIds: string[];
  pinnedPlaylistIds: string[];
  userPlaylists: Playlist[];
  youtubeTracks: Track[];
  sheetUrl: string;
  savedSheets: SavedSheetProfile[];
  sheetTabs: LoadedSheetTabSummary[];
  recentSearches: string[];
  recentlyPlayedIds: string[];
  lastTrackId?: string;
  lastProgressSec?: number;
  listeningStats: ListeningStats;
  themeId: ThemeId;
  ambilightEnabled: boolean;
  audioQuality: AudioQuality;
  crossfadeEnabled: boolean;
  eqPreset: EqualizerPreset;
  privateSession: boolean;
}

const DEFAULT_STATS: ListeningStats = {
  totalSeconds: 0,
  playCounts: {},
  artistPlays: {},
  genrePlays: {},
};

const EXPIRED_STITCH_IMG_RE = /^https?:\/\/lh3\.googleusercontent\.com\/aida\//i;

function loadStoredState(): Partial<StoredState> {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('loka_music_state_v2') ||
      localStorage.getItem('loka_music_state_v1');
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredState>;

    // Hydrate cached tracks from dedicated lightweight cache key when present
    if (!Array.isArray(parsed.youtubeTracks) || parsed.youtubeTracks.length === 0) {
      const tracksRaw = localStorage.getItem(TRACKS_CACHE_KEY);
      if (tracksRaw) {
        const cachedTracks = JSON.parse(tracksRaw) as Track[];
        if (Array.isArray(cachedTracks) && cachedTracks.length > 0) {
          parsed.youtubeTracks = cachedTracks;
        }
      }
    }

    if (Array.isArray(parsed.youtubeTracks)) {
      parsed.youtubeTracks = parsed.youtubeTracks.map((t) => {
        const base =
          t.youtubeVideoId && (!t.coverUrl || EXPIRED_STITCH_IMG_RE.test(t.coverUrl))
            ? { ...t, coverUrl: `https://i.ytimg.com/vi/${t.youtubeVideoId}/hqdefault.jpg` }
            : t;
        return {
          ...base,
          synthScale:
            Array.isArray(base.synthScale) && base.synthScale.length > 0
              ? base.synthScale
              : [220, 261.63, 329.63, 392, 440],
          synthTempoMs: base.synthTempoMs || 650,
          lyrics:
            Array.isArray(base.lyrics) && base.lyrics.length > 0
              ? base.lyrics
              : [{ time: 0, en: base.notes || `${base.title} — ${base.artistName}`, hi: '' }],
        };
      });
    }

    if (Array.isArray(parsed.userPlaylists)) {
      parsed.userPlaylists = parsed.userPlaylists.map((pl) =>
        !pl.coverUrl || EXPIRED_STITCH_IMG_RE.test(pl.coverUrl)
          ? { ...pl, coverUrl: ALBUMS[0].coverUrl }
          : pl
      );
    }

    return parsed;
  } catch {
    return {};
  }
}

export const LokaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const stored = useMemo(() => loadStoredState(), []);

  // Navigation history
  const [history, setHistory] = useState<RouteEntry[]>([{ name: 'home' }]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const route = history[historyIndex];

  const navigate = useCallback(
    (name: RouteName, opts?: { id?: string; query?: string; mood?: string }) => {
      const next: RouteEntry = { name, ...opts };
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.name === next.name &&
          last.id === next.id &&
          last.query === next.query &&
          last.mood === next.mood
        ) {
          return sliced;
        }
        return [...sliced, next];
      });
      setHistoryIndex((prev) => {
        const current = history[prev];
        if (
          current &&
          current.name === next.name &&
          current.id === next.id &&
          current.query === next.query &&
          current.mood === next.mood
        ) {
          return prev;
        }
        return prev + 1;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [history, historyIndex]
  );

  const goBack = useCallback(() => {
    setHistoryIndex((i) => Math.max(0, i - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((i) => Math.min(history.length - 1, i + 1));
  }, [history.length]);

  // Personal YouTube Library & Multi-Sheet Switcher state
  const [youtubeTracks, setYoutubeTracks] = useState<Track[]>(stored.youtubeTracks ?? []);
  const [sheetUrl, setSheetUrl] = useState<string>(stored.sheetUrl ?? '');
  const [savedSheets, setSavedSheets] = useState<SavedSheetProfile[]>(stored.savedSheets ?? []);
  const [sheetTabs, setSheetTabs] = useState<LoadedSheetTabSummary[]>(stored.sheetTabs ?? []);
  const [isSyncingSheet, setIsSyncingSheet] = useState<boolean>(false);
  const [lastSyncInfo, setLastSyncInfo] = useState<SyncStatusInfo | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const allTracks = useMemo(() => [...youtubeTracks, ...TRACKS], [youtubeTracks]);

  // Playback state
  const [currentTrackId, setCurrentTrackId] = useState<string>(
    stored.lastTrackId || 'midnight-echoes'
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasUserInteractedAudio, setHasUserInteractedAudio] = useState<boolean>(false);
  const [progressSec, setProgressSec] = useState<number>(
    typeof stored.lastProgressSec === 'number' ? stored.lastProgressSec : 0
  );
  const [resumeSession, setResumeSession] = useState<ResumeSessionInfo | null>(() =>
    stored.lastTrackId && (stored.lastProgressSec ?? 0) >= 8
      ? { trackId: stored.lastTrackId, progressSec: Math.floor(stored.lastProgressSec ?? 0) }
      : null
  );
  const [externalSeekRequest, setExternalSeekRequest] = useState<number | null>(null);
  const [volume, setVolumeState] = useState<number>(0.8);
  const volumeBeforeFadeRef = useRef<number>(0.8);
  const [shuffle, setShuffle] = useState<boolean>(true);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackSpeed, setPlaybackSpeedState] = useState<number>(1.0);
  const [sleepTimerMin, setSleepTimerMinState] = useState<SleepTimerValue>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);
  const [abLoop, setAbLoop] = useState<AbLoopState>({ startSec: null, endSec: null });

  // Overlay & Immersion states
  const [gymLockOpen, setGymLockOpen] = useState<boolean>(false);
  const [carModeOpen, setCarModeOpen] = useState<boolean>(false);
  const [pipVideoOpen, setPipVideoOpen] = useState<boolean>(false);
  const [pomodoroOpen, setPomodoroOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [ambilightEnabled, setAmbilightEnabled] = useState<boolean>(
    stored.ambilightEnabled ?? true
  );

  const [activeDevice, setActiveDevice] = useState<AudioDevice>(AUDIO_DEVICES[0]);
  const [queueIds, setQueueIds] = useState<string[]>([
    'deccan-rain',
    'monsoon-raga',
    'glass-horizon',
    'neon-bhangra',
  ]);
  const [recentlyPlayedIds, setRecentlyPlayedIds] = useState<string[]>(
    stored.recentlyPlayedIds && stored.recentlyPlayedIds.length > 0
      ? stored.recentlyPlayedIds.slice(0, 50)
      : ['midnight-echoes', 'deccan-rain', 'monsoon-raga', 'neon-bhangra']
  );

  // Library, Ratings, Tags, Hidden & Preferences
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(
    stored.likedTrackIds ?? [
      'midnight-echoes',
      'deccan-rain',
      'monsoon-raga',
      'amber-frequencies',
      'indie-dawn',
    ]
  );
  const [hiddenTrackIds, setHiddenTrackIds] = useState<string[]>(stored.hiddenTrackIds ?? []);
  const [trackRatings, setTrackRatings] = useState<Record<string, number>>(
    stored.trackRatings ?? {}
  );
  const [trackTags, setTrackTags] = useState<Record<string, string[]>>(stored.trackTags ?? {});
  const [savedAlbumIds, setSavedAlbumIds] = useState<string[]>(
    stored.savedAlbumIds ?? ['midnight-echoes-album', 'monsoon-raga-album']
  );
  const [downloadedAlbumIds, setDownloadedAlbumIds] = useState<string[]>(
    stored.downloadedAlbumIds ?? ['monsoon-raga-album']
  );
  const [followedArtistIds, setFollowedArtistIds] = useState<string[]>(
    stored.followedArtistIds ?? ['arjun-verma', 'ananya-rao']
  );
  const [followedPlaylistIds, setFollowedPlaylistIds] = useState<string[]>(
    stored.followedPlaylistIds ?? ['top-50-india', 'midnight-drive-mix', 'monsoon-lofi']
  );
  const [pinnedPlaylistIds, setPinnedPlaylistIds] = useState<string[]>(
    stored.pinnedPlaylistIds ?? []
  );
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>(stored.userPlaylists ?? []);
  const [recentSearches, setRecentSearches] = useState<string[]>(
    stored.recentSearches ?? INITIAL_RECENT_SEARCHES
  );
  const [listeningStats, setListeningStats] = useState<ListeningStats>(
    stored.listeningStats ?? DEFAULT_STATS
  );

  // Lyrics & Settings
  const [lyricsSize, setLyricsSize] = useState<LyricsSize>('L');
  const [lyricsLang, setLyricsLang] = useState<LyricsLang>('bilingual');
  const [themeId, setThemeIdState] = useState<ThemeId>(stored.themeId ?? 'amber-studio');
  const [audioQuality, setAudioQuality] = useState<AudioQuality>(stored.audioQuality ?? 'Lossless');
  const [crossfadeEnabled, setCrossfadeEnabled] = useState<boolean>(
    stored.crossfadeEnabled ?? true
  );
  const [eqPreset, setEqPresetState] = useState<EqualizerPreset>(stored.eqPreset ?? 'Studio');
  const [privateSession, setPrivateSession] = useState<boolean>(stored.privateSession ?? false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Apply selected studio theme immediately & whenever changed
  useEffect(() => {
    applyLokaTheme(themeId);
  }, [themeId]);

  const setThemeId = useCallback(
    (next: ThemeId) => {
      setThemeIdState(next);
      applyLokaTheme(next);
      showToast(`Theme switched to ${next.replace('-', ' ')}`);
    },
    [showToast]
  );

  // Cross-tab BroadcastChannel single-tab playback guard (#13)
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('loka_playback_sync');
    broadcastRef.current = ch;
    ch.onmessage = (event: MessageEvent<{ type?: string; tabId?: string }>) => {
      if (event.data?.type === 'LOKA_PLAYING' && event.data.tabId !== TAB_INSTANCE_ID) {
        setIsPlaying(false);
        audioEngine.pause();
      }
    };
    return () => {
      ch.close();
      broadcastRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (isPlaying && broadcastRef.current) {
      broadcastRef.current.postMessage({ type: 'LOKA_PLAYING', tabId: TAB_INSTANCE_ID });
    }
  }, [isPlaying]);

  // Pending deep-link target (?track=...&t=...)
  const pendingDeepLinkRef = useRef<{ trackId?: string; timeSec?: number } | null>(null);

  // Auto-load Google Sheet + Deep-Link URL params (?sheet=...&track=...&t=...) + Shared Playlist (#share-pl=...)
  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const urlSheet = params.get('sheet')?.trim() || '';
    const urlTrack = params.get('track')?.trim() || '';
    const urlTime = Number(params.get('t') || '0');
    if (urlTrack) {
      pendingDeepLinkRef.current = {
        trackId: urlTrack,
        timeSec: Number.isFinite(urlTime) && urlTime > 0 ? urlTime : 0,
      };
    }

    // Check for shared playlist code in URL hash (#share-pl=...)
    if (window.location.hash.includes('share-pl=')) {
      const decoded = decodePlaylistShareCode(window.location.hash);
      if (decoded && decoded.ids.length > 0) {
        const importedId = `shared-pl-${Date.now()}`;
        const sharedPl: Playlist = {
          id: importedId,
          title: decoded.t,
          subtitle: 'Shared Playlist',
          description: decoded.d || 'Imported via LOKA share link',
          curator: 'Shared Mix',
          coverUrl: ALBUMS[0].coverUrl,
          trackIds: decoded.ids,
          tag: 'Shared Link',
          folder: 'Shared',
          isUserCreated: true,
        };
        setUserPlaylists((prev) =>
          prev.some((p) => p.title === sharedPl.title && p.trackIds.join(',') === sharedPl.trackIds.join(','))
            ? prev
            : [sharedPl, ...prev]
        );
        setFollowedPlaylistIds((prev) => [importedId, ...prev]);
        showToast(`Imported shared playlist "${decoded.t}"`);
        if (decoded.s && !urlSheet) {
          setSheetUrl(decoded.s);
        }
        try {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch {
          // ignore
        }
      }
    }

    const upsertSheetProfile = (url: string, name: string, count: number) => {
      if (!url.trim()) return;
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSavedSheets((prev) => {
        const existingIdx = prev.findIndex((s) => s.url === url);
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = {
            ...copy[existingIdx],
            name: copy[existingIdx].name || name,
            trackCount: count,
            lastSyncedAt: nowLabel,
          };
          return copy;
        }
        return [
          {
            id: `sheet-${Date.now()}`,
            name: name || 'Google Sheet',
            url,
            trackCount: count,
            lastSyncedAt: nowLabel,
          },
          ...prev,
        ].slice(0, 12);
      });
    };

    const applyBootMultiSheet = (
      multi: Awaited<ReturnType<typeof fetchAllTabsFromSheetLink>>
    ) => {
      if (!active) return;
      if (multi.sheetUrl) {
        setSheetUrl((prev) => urlSheet || prev || multi.sheetUrl || '');
        upsertSheetProfile(multi.sheetUrl, multi.sheetTitle || 'Google Sheet', multi.tracks.length);
      }
      setSheetTabs(multi.tabs);
      if (multi.tracks.length > 0) {
        const lowerToCanonical = new Map<string, string>();
        for (const t of multi.tracks) {
          const lower = t.id.toLowerCase();
          if (!lowerToCanonical.has(lower)) lowerToCanonical.set(lower, t.id);
        }
        setYoutubeTracks((prev) => {
          const incomingIds = new Set(multi.tracks.map((t) => t.id));
          // Keep only manually-added songs (no sheetTab); replace all previously synced sheet tracks cleanly
          const manualTracks = prev.filter((t) => !t.sheetTab && !incomingIds.has(t.id));
          return [...multi.tracks, ...manualTracks];
        });
        setLikedTrackIds((prev) => {
          const remapped = prev.map((id) => lowerToCanonical.get(id.toLowerCase()) ?? id);
          return Array.from(new Set([...multi.favoriteIds, ...remapped]));
        });
        setHiddenTrackIds((prev) =>
          Array.from(new Set(prev.map((id) => lowerToCanonical.get(id.toLowerCase()) ?? id)))
        );
      }
      setLastSyncInfo({
        sourceLabel: multi.sheetTitle || 'Google Sheet',
        tracksImported: multi.tracks.length,
        tabCount: multi.tabs.length,
        syncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isTemplateEmpty: multi.tracks.length === 0,
      });
    };

    const loadInitialData = async () => {
      const clientConfiguredUrl =
        urlSheet ||
        stored.sheetUrl?.trim() ||
        (import.meta.env.VITE_GOOGLE_SHEET_URL as string | undefined)?.trim() ||
        '';

      if (clientConfiguredUrl) {
        try {
          const multi = await fetchAllTabsFromSheetLink(clientConfiguredUrl);
          applyBootMultiSheet(multi);
          return;
        } catch {
          // continue to server default or attached CSV fallback
        }
      }

      const serverDefault = await fetchDefaultServerSheet();
      if (serverDefault) {
        applyBootMultiSheet(serverDefault);
        return;
      }

      try {
        const res = await fetch(ATTACHED_CSV_PATH);
        const csvText = res.ok ? await res.text() : '';
        if (!active || !csvText) return;
        const parsed = parseLokaCsv(csvText);
        if (!parsed.headerFound) return;

        if (parsed.tracks.length > 0) {
          setYoutubeTracks((prev) => {
            const existingIds = new Set(prev.map((t) => t.id));
            const merged = [...prev];
            for (const t of parsed.tracks) {
              if (!existingIds.has(t.id)) merged.push(t);
            }
            return merged;
          });
          if (parsed.favoriteIds.length > 0) {
            setLikedTrackIds((prev) => Array.from(new Set([...parsed.favoriteIds, ...prev])));
          }
        }

        setLastSyncInfo({
          sourceLabel: 'Attached LokaMusic CSV',
          tracksImported: parsed.tracks.length,
          syncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isTemplateEmpty: parsed.tracks.length === 0,
        });
      } catch {
        // ignore if unavailable
      }
    };

    void loadInitialData();

    return () => {
      active = false;
    };
  }, [showToast, stored.sheetUrl]);

  // Resolve pending deep-link track once catalog/sheet tracks are available
  useEffect(() => {
    const pending = pendingDeepLinkRef.current;
    if (!pending?.trackId) return;
    const match = allTracks.find(
      (t) => t.id === pending.trackId || t.youtubeVideoId === pending.trackId
    );
    if (match) {
      pendingDeepLinkRef.current = null;
      setCurrentTrackId(match.id);
      const startAt = pending.timeSec ?? 0;
      setProgressSec(startAt);
      if (startAt > 0) {
        setExternalSeekRequest(startAt);
      }
      showToast(`Loaded shared track "${match.title}"`);
    }
  }, [allTracks, showToast]);

  // Persist compact user state (excludes 2,500+ sheet tracks so playback ticks stay zero-lag)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const manualOnly = youtubeTracks.filter((t) => !t.sheetTab);
        const payload: StoredState = {
          likedTrackIds,
          hiddenTrackIds,
          trackRatings,
          trackTags,
          savedAlbumIds,
          downloadedAlbumIds,
          followedArtistIds,
          followedPlaylistIds,
          pinnedPlaylistIds,
          userPlaylists,
          youtubeTracks: manualOnly,
          sheetUrl,
          savedSheets,
          sheetTabs,
          recentSearches,
          recentlyPlayedIds: recentlyPlayedIds.slice(0, 50),
          lastTrackId: currentTrackId,
          lastProgressSec: Math.floor(progressSec),
          listeningStats,
          themeId,
          ambilightEnabled,
          audioQuality,
          crossfadeEnabled,
          eqPreset,
          privateSession,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    likedTrackIds,
    hiddenTrackIds,
    trackRatings,
    trackTags,
    savedAlbumIds,
    downloadedAlbumIds,
    followedArtistIds,
    followedPlaylistIds,
    pinnedPlaylistIds,
    userPlaylists,
    sheetUrl,
    savedSheets,
    sheetTabs,
    recentSearches,
    recentlyPlayedIds,
    currentTrackId,
    progressSec,
    listeningStats,
    themeId,
    ambilightEnabled,
    audioQuality,
    crossfadeEnabled,
    eqPreset,
    privateSession,
    youtubeTracks,
  ]);

  // Persist lightweight slimmed track cache ONLY when youtubeTracks changes (not on every playback tick)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (youtubeTracks.length === 0) {
          localStorage.removeItem(TRACKS_CACHE_KEY);
          return;
        }
        const compact = youtubeTracks.map((t) => ({
          ...t,
          synthScale: undefined,
          lyrics: t.lyrics && t.lyrics.length > 1 ? t.lyrics : undefined,
        }));
        localStorage.setItem(TRACKS_CACHE_KEY, JSON.stringify(compact));
      } catch {
        // ignore quota errors gracefully — live Google Sheet always reloads fresh
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [youtubeTracks]);

  const hasSheetData = youtubeTracks.length > 0;

  const sheetCatalog = useMemo(
    () => buildSheetCatalog(youtubeTracks, sheetTabs, likedTrackIds),
    [likedTrackIds, sheetTabs, youtubeTracks]
  );

  const catalogTracks = useMemo(() => {
    const base = hasSheetData ? youtubeTracks : TRACKS;
    if (hiddenTrackIds.length === 0) return base;
    const filtered = base.filter((t) => !hiddenTrackIds.includes(t.id));
    return filtered.length > 0 ? filtered : base;
  }, [hasSheetData, hiddenTrackIds, youtubeTracks]);

  const creditsIndex = useMemo(() => buildCreditsIndex(catalogTracks), [catalogTracks]);

  const catalogArtists = useMemo(
    () => (hasSheetData ? sheetCatalog.artists : ARTISTS),
    [hasSheetData, sheetCatalog.artists]
  );

  const catalogAlbums = useMemo(
    () => (hasSheetData ? sheetCatalog.albums : ALBUMS),
    [hasSheetData, sheetCatalog.albums]
  );

  const catalogGenres = useMemo(() => sheetCatalog.genres, [sheetCatalog.genres]);

  const catalogMoods = useMemo(
    () => (hasSheetData ? sheetCatalog.moods : MOODS),
    [hasSheetData, sheetCatalog.moods]
  );

  const quickSearchTerms = useMemo(
    () =>
      hasSheetData && sheetCatalog.quickSearchTerms.length > 0
        ? sheetCatalog.quickSearchTerms
        : TRENDING_SEARCHES,
    [hasSheetData, sheetCatalog.quickSearchTerms]
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) ?? catalogTracks[0] ?? TRACKS[0],
    [allTracks, catalogTracks, currentTrackId]
  );

  const playlists = useMemo(
    () =>
      hasSheetData
        ? [...sheetCatalog.playlists, ...userPlaylists]
        : [...INITIAL_PLAYLISTS, ...userPlaylists],
    [hasSheetData, sheetCatalog.playlists, userPlaylists]
  );

  // Switch idle default hardcoded track to sheet track once synced
  useEffect(() => {
    if (youtubeTracks.length === 0) return;
    if (pendingDeepLinkRef.current) return;
    const isCurrentFromSheet = youtubeTracks.some((t) => t.id === currentTrackId);
    if (!isCurrentFromSheet && !isPlaying && !stored.lastTrackId) {
      setCurrentTrackId(youtubeTracks[0].id);
      setProgressSec(0);
      setQueueIds(youtubeTracks.slice(1, 10).map((t) => t.id));
    }
    setRecentlyPlayedIds((prev) => {
      const valid = prev.filter((id) => allTracks.some((t) => t.id === id));
      if (valid.length > 0) return valid;
      return youtubeTracks.slice(0, 8).map((t) => t.id);
    });
  }, [allTracks, currentTrackId, isPlaying, stored.lastTrackId, youtubeTracks]);

  // Clear A-B loop when switching tracks
  useEffect(() => {
    setAbLoop({ startSec: null, endSec: null });
  }, [currentTrackId]);

  // Accumulate real local "Wrapped" listening seconds while playing (#19)
  useEffect(() => {
    if (!isPlaying || privateSession) return;
    const timer = window.setInterval(() => {
      setListeningStats((prev) => ({
        ...prev,
        totalSeconds: prev.totalSeconds + 5,
      }));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isPlaying, privateSession]);

  const recordTrackPlay = useCallback(
    (track: Track) => {
      if (privateSession) return;
      setListeningStats((prev) => ({
        totalSeconds: prev.totalSeconds,
        playCounts: {
          ...prev.playCounts,
          [track.id]: (prev.playCounts[track.id] || 0) + 1,
        },
        artistPlays: {
          ...prev.artistPlays,
          [track.artistName]: (prev.artistPlays[track.artistName] || 0) + 1,
        },
        genrePlays: {
          ...prev.genrePlays,
          [track.genre]: (prev.genrePlays[track.genre] || 0) + 1,
        },
      }));
    },
    [privateSession]
  );

  const syncAudioEngine = useCallback(
    (track: Track, playing: boolean) => {
      if (track.youtubeVideoId || track.audioUrl) {
        audioEngine.pause();
        return;
      }
      if (playing) {
        audioEngine.setVolume(volume);
        audioEngine.setSpeed(playbackSpeed);
        audioEngine.setEqPreset(eqPreset);
        audioEngine.start(track.synthScale, track.synthTempoMs);
      } else {
        audioEngine.pause();
      }
    },
    [eqPreset, playbackSpeed, volume]
  );

  const playTrack = useCallback(
    (trackId: string, queueList?: string[], startSec = 0) => {
      const target = allTracks.find((t) => t.id === trackId) ?? catalogTracks[0] ?? TRACKS[0];
      setHasUserInteractedAudio(true);
      setResumeSession(null);
      setCurrentTrackId(target.id);
      setProgressSec(startSec);
      if (startSec > 0 && (target.youtubeVideoId || target.audioUrl)) {
        setExternalSeekRequest(startSec);
      }
      setIsPlaying(true);
      recordTrackPlay(target);
      setRecentlyPlayedIds((prev) =>
        [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 50)
      );
      if (queueList) {
        const cleanQueue = queueList.filter((id) => !hiddenTrackIds.includes(id));
        const idx = cleanQueue.indexOf(target.id);
        const upcoming =
          idx >= 0 ? cleanQueue.slice(idx + 1) : cleanQueue.filter((id) => id !== target.id);
        setQueueIds(upcoming);
      }
      syncAudioEngine(target, true);
    },
    [allTracks, catalogTracks, hiddenTrackIds, recordTrackPlay, syncAudioEngine]
  );

  const playList = useCallback(
    (trackIds: string[], shuffleStart = false) => {
      const cleanIds = trackIds.filter((id) => !hiddenTrackIds.includes(id));
      const pool = cleanIds.length > 0 ? cleanIds : trackIds;
      if (pool.length === 0) return;
      let ordered = [...pool];
      if (shuffleStart) {
        ordered = [...pool].sort(() => Math.random() - 0.5);
        setShuffle(true);
      }
      playTrack(ordered[0], ordered);
    },
    [hiddenTrackIds, playTrack]
  );

  const togglePlayPause = useCallback(() => {
    setHasUserInteractedAudio(true);
    setResumeSession(null);
    setIsPlaying((prev) => {
      const next = !prev;
      syncAudioEngine(currentTrack, next);
      return next;
    });
  }, [currentTrack, syncAudioEngine]);

  const setPlayingState = useCallback(
    (playing: boolean) => {
      setHasUserInteractedAudio(true);
      setIsPlaying(playing);
      syncAudioEngine(currentTrack, playing);
    },
    [currentTrack, syncAudioEngine]
  );

  const resumeLastSession = useCallback(() => {
    if (!resumeSession) return;
    playTrack(resumeSession.trackId, undefined, resumeSession.progressSec);
    setResumeSession(null);
    showToast('Resumed your last session');
  }, [playTrack, resumeSession, showToast]);

  const dismissResumeSession = useCallback(() => {
    setResumeSession(null);
  }, []);

  const nextTrack = useCallback(() => {
    setHasUserInteractedAudio(true);
    if (sleepTimerMin === 'end-of-song') {
      setIsPlaying(false);
      audioEngine.pause();
      setSleepTimerMinState(null);
      setSleepTimerRemainingSec(null);
      showToast('Sleep timer paused at end of song');
      return;
    }

    const activePool = catalogTracks.length > 0 ? catalogTracks : allTracks;

    if (queueIds.length > 0) {
      const eligibleQueue = queueIds.filter((id) => !hiddenTrackIds.includes(id));
      const q = eligibleQueue.length > 0 ? eligibleQueue : queueIds;
      const nextId = shuffle ? q[Math.floor(Math.random() * q.length)] : q[0];
      const nextQueue = queueIds.filter((id) => id !== nextId);
      const target = allTracks.find((t) => t.id === nextId) ?? activePool[0] ?? TRACKS[0];
      setCurrentTrackId(target.id);
      setQueueIds(nextQueue);
      setProgressSec(0);
      setIsPlaying(true);
      recordTrackPlay(target);
      setRecentlyPlayedIds((prev) =>
        [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 50)
      );
      syncAudioEngine(target, true);
      return;
    }

    const idx = activePool.findIndex((t) => t.id === currentTrackId);
    const nextIdx = shuffle
      ? Math.floor(Math.random() * activePool.length)
      : (idx + 1) % activePool.length;
    const target = activePool[nextIdx] ?? TRACKS[0];
    setCurrentTrackId(target.id);
    setProgressSec(0);
    setIsPlaying(true);
    recordTrackPlay(target);
    setRecentlyPlayedIds((prev) =>
      [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 50)
    );
    syncAudioEngine(target, true);
  }, [
    allTracks,
    catalogTracks,
    currentTrackId,
    hiddenTrackIds,
    queueIds,
    recordTrackPlay,
    showToast,
    shuffle,
    sleepTimerMin,
    syncAudioEngine,
  ]);

  const prevTrack = useCallback(() => {
    setHasUserInteractedAudio(true);
    if (progressSec > 5) {
      setProgressSec(0);
      if (currentTrack.youtubeVideoId || currentTrack.audioUrl) {
        setExternalSeekRequest(0);
      }
      return;
    }
    const activePool = catalogTracks.length > 0 ? catalogTracks : allTracks;
    const idx = activePool.findIndex((t) => t.id === currentTrackId);
    const prevIdx = (idx - 1 + activePool.length) % activePool.length;
    const target = activePool[prevIdx] ?? TRACKS[0];
    setCurrentTrackId(target.id);
    setProgressSec(0);
    setIsPlaying(true);
    recordTrackPlay(target);
    syncAudioEngine(target, true);
  }, [
    allTracks,
    catalogTracks,
    currentTrack.audioUrl,
    currentTrack.youtubeVideoId,
    currentTrackId,
    progressSec,
    recordTrackPlay,
    syncAudioEngine,
  ]);

  // Playback progress ticker for built-in synth tracks
  useEffect(() => {
    if (!isPlaying || currentTrack.youtubeVideoId || currentTrack.audioUrl) return;
    const interval = window.setInterval(() => {
      setProgressSec((prev) => {
        const next = prev + playbackSpeed;
        if (next >= currentTrack.durationSec) {
          if (repeat === 'one') return 0;
          window.setTimeout(() => nextTrack(), 0);
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [
    currentTrack.audioUrl,
    currentTrack.durationSec,
    currentTrack.youtubeVideoId,
    isPlaying,
    nextTrack,
    playbackSpeed,
    repeat,
  ]);

  // A-B Loop enforcement (#8)
  useEffect(() => {
    if (
      !isPlaying ||
      abLoop.startSec === null ||
      abLoop.endSec === null ||
      abLoop.endSec <= abLoop.startSec + 1
    ) {
      return;
    }
    if (progressSec >= abLoop.endSec) {
      setProgressSec(abLoop.startSec);
      if (currentTrack.youtubeVideoId || currentTrack.audioUrl) {
        setExternalSeekRequest(abLoop.startSec);
      }
    }
  }, [
    abLoop.endSec,
    abLoop.startSec,
    currentTrack.audioUrl,
    currentTrack.youtubeVideoId,
    isPlaying,
    progressSec,
  ]);

  // Sleep Timer with gentle 8-second volume fade-out (#7)
  const setSleepTimerMin = useCallback((mins: SleepTimerValue) => {
    setSleepTimerMinState(mins);
    if (typeof mins === 'number') {
      setSleepTimerRemainingSec(mins * 60);
    } else {
      setSleepTimerRemainingSec(null);
    }
  }, []);

  useEffect(() => {
    if (typeof sleepTimerMin !== 'number') return;
    volumeBeforeFadeRef.current = volume > 0.05 ? volume : 0.8;
    const endAt = Date.now() + sleepTimerMin * 60 * 1000;

    const tick = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setSleepTimerRemainingSec(remaining);

      // Gentle 8-second fade out before pausing
      if (remaining > 0 && remaining <= 8) {
        const ratio = remaining / 8;
        const fadedVol = Math.max(0.02, volumeBeforeFadeRef.current * ratio);
        setVolumeState(fadedVol);
        audioEngine.setVolume(fadedVol);
      }

      if (remaining <= 0) {
        window.clearInterval(tick);
        setIsPlaying(false);
        audioEngine.pause();
        setVolumeState(volumeBeforeFadeRef.current);
        audioEngine.setVolume(volumeBeforeFadeRef.current);
        setSleepTimerMinState(null);
        setSleepTimerRemainingSec(null);
        showToast('Sleep timer gently faded out playback');
      }
    }, 1000);

    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepTimerMin, showToast]);

  const seekTo = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(currentTrack.durationSec, sec));
      setProgressSec(clamped);
      if (currentTrack.youtubeVideoId || currentTrack.audioUrl) {
        setExternalSeekRequest(clamped);
      }
    },
    [currentTrack.audioUrl, currentTrack.durationSec, currentTrack.youtubeVideoId]
  );

  // Skip to Hook / Chorus marker (#11)
  const skipToHook = useCallback(() => {
    const targetSec =
      typeof currentTrack.hookSec === 'number' && currentTrack.hookSec >= 0
        ? currentTrack.hookSec
        : Math.floor(currentTrack.durationSec * 0.3);
    seekTo(targetSec);
    if (!isPlaying) setPlayingState(true);
    const m = Math.floor(targetSec / 60);
    const s = String(Math.floor(targetSec % 60)).padStart(2, '0');
    showToast(`Jumped to hook (${m}:${s})`);
  }, [currentTrack.durationSec, currentTrack.hookSec, isPlaying, seekTo, setPlayingState, showToast]);

  const setLoopPointA = useCallback(() => {
    const point = Math.floor(progressSec);
    setAbLoop((prev) => ({
      startSec: point,
      endSec: prev.endSec !== null && prev.endSec > point + 1 ? prev.endSec : null,
    }));
    showToast(`Loop Point A set at ${Math.floor(point / 60)}:${String(point % 60).padStart(2, '0')}`);
  }, [progressSec, showToast]);

  const setLoopPointB = useCallback(() => {
    const point = Math.floor(progressSec);
    setAbLoop((prev) => {
      const start = prev.startSec ?? Math.max(0, point - 15);
      if (point <= start + 1) {
        showToast('Point B must be after Point A');
        return prev;
      }
      showToast(
        `A-B Loop active (${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')} – ${Math.floor(point / 60)}:${String(point % 60).padStart(2, '0')})`
      );
      return { startSec: start, endSec: point };
    });
  }, [progressSec, showToast]);

  const clearAbLoop = useCallback(() => {
    setAbLoop({ startSec: null, endSec: null });
    showToast('A-B Loop cleared');
  }, [showToast]);

  const clearExternalSeekRequest = useCallback(() => {
    setExternalSeekRequest(null);
  }, []);

  const syncYouTubeTime = useCallback(
    (currentSec: number, durationSec?: number) => {
      setProgressSec(currentSec);
      if (durationSec && durationSec > 0 && (currentTrack.youtubeVideoId || currentTrack.audioUrl)) {
        const rounded = Math.round(durationSec);
        if (Math.abs(currentTrack.durationSec - rounded) > 2) {
          setYoutubeTracks((prev) =>
            prev.map((t) => (t.id === currentTrack.id ? { ...t, durationSec: rounded } : t))
          );
        }
      }
    },
    [currentTrack.audioUrl, currentTrack.durationSec, currentTrack.id, currentTrack.youtubeVideoId]
  );

  const syncYouTubePlayState = useCallback((playing: boolean) => {
    setHasUserInteractedAudio(true);
    setIsPlaying(playing);
  }, []);

  const handleYouTubeEnded = useCallback(() => {
    if (sleepTimerMin === 'end-of-song') {
      setIsPlaying(false);
      setSleepTimerMinState(null);
      setSleepTimerRemainingSec(null);
      showToast('Sleep timer paused at end of song');
      return;
    }
    if (repeat === 'one') {
      setProgressSec(0);
      setExternalSeekRequest(0);
    } else {
      nextTrack();
    }
  }, [nextTrack, repeat, showToast, sleepTimerMin]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    volumeBeforeFadeRef.current = clamped;
    audioEngine.setVolume(clamped);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => {
      const next = !s;
      showToast(next ? 'Shuffle enabled' : 'Shuffle disabled');
      return next;
    });
  }, [showToast]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => {
      const next: RepeatMode = r === 'off' ? 'all' : r === 'all' ? 'one' : 'off';
      showToast(
        next === 'off'
          ? 'Repeat off'
          : next === 'all'
          ? 'Repeating queue'
          : 'Repeating current track'
      );
      return next;
    });
  }, [showToast]);

  const setPlaybackSpeed = useCallback(
    (speed: number) => {
      setPlaybackSpeedState(speed);
      audioEngine.setSpeed(speed);
      const label =
        speed === 0.75
          ? '0.75x Slowed'
          : speed === 1.5
          ? '1.5x Sped-Up'
          : `${speed.toFixed(speed % 1 === 0 ? 1 : 2)}x`;
      showToast(`Playback speed: ${label}`);
    },
    [showToast]
  );

  const cyclePlaybackSpeed = useCallback(() => {
    const speeds = [1.0, 1.25, 1.5, 0.75];
    const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    setPlaybackSpeed(next);
  }, [playbackSpeed, setPlaybackSpeed]);

  // Smart Queue actions (#10)
  const addToQueue = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => [...prev, trackId]);
      const t = allTracks.find((x) => x.id === trackId);
      if (t) showToast(`Added "${t.title}" to queue`);
    },
    [allTracks, showToast]
  );

  const playNext = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => [trackId, ...prev.filter((id) => id !== trackId)]);
      const t = allTracks.find((x) => x.id === trackId);
      if (t) showToast(`"${t.title}" will play next`);
    },
    [allTracks, showToast]
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueueIds((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveQueueItem = useCallback((index: number, direction: 'up' | 'down') => {
    setQueueIds((prev) => {
      const target = direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }, []);

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueueIds((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueueIds([]);
    showToast('Play queue cleared');
  }, [showToast]);

  // Discovery & Smart Radios (#1, #2, #5, #6)
  const playVibeRadio = useCallback(
    (vibe: string) => {
      const key = vibe.toLowerCase();
      const keywords: Record<string, string[]> = {
        focus: ['focus', 'chill', 'lo-fi', 'lofi', 'acoustic', 'study', 'ambient', 'instrumental'],
        'late night': ['late night', 'midnight', 'night', 'chill', 'romantic', 'melody', 'slow', 'soul'],
        workout: ['workout', 'gym', 'energetic', 'hype', 'party', 'mass', 'rock', 'hip-hop', 'electronic', 'bhangra'],
        chill: ['chill', 'calm', 'lofi', 'lo-fi', 'indie', 'acoustic', 'monsoon', 'melody'],
      };
      const terms = keywords[key] ?? [key];
      const matching = catalogTracks.filter((t) => {
        const hay = `${t.title} ${t.artistName} ${t.genre} ${t.sheetTab ?? ''} ${t.moods.join(' ')} ${(trackTags[t.id] ?? []).join(' ')}`.toLowerCase();
        return terms.some((term) => hay.includes(term));
      });
      const pool = matching.length >= 2 ? matching : catalogTracks;
      if (pool.length === 0) return;
      playList(
        pool.map((t) => t.id),
        true
      );
      showToast(`Started ${vibe} Radio (${pool.length} tracks)`);
    },
    [catalogTracks, playList, showToast, trackTags]
  );

  const playSurpriseMe = useCallback(() => {
    if (catalogTracks.length === 0) return;
    const shuffled = [...catalogTracks].sort(() => Math.random() - 0.5);
    const pick = shuffled[0];
    playTrack(
      pick.id,
      shuffled.map((t) => t.id)
    );
    showToast(`Surprise Me: Playing "${pick.title}"`);
  }, [catalogTracks, playTrack, showToast]);

  const playArtistRadio = useCallback(
    (artistId: string) => {
      const artistTracks = catalogTracks.filter((t) => t.artistId === artistId);
      const genres = new Set(artistTracks.map((t) => t.genre.toLowerCase()));
      const similar = catalogTracks.filter(
        (t) => t.artistId !== artistId && genres.has(t.genre.toLowerCase())
      );
      const blended = [...artistTracks, ...similar.sort(() => Math.random() - 0.5).slice(0, 12)];
      const pool = blended.length > 0 ? blended : catalogTracks;
      playList(
        pool.map((t) => t.id),
        true
      );
      const artistName = artistTracks[0]?.artistName || 'Artist';
      showToast(`Playing ${artistName} Radio (${pool.length} tracks)`);
    },
    [catalogTracks, playList, showToast]
  );

  const playTabMashup = useCallback(
    (tabNames: string[]) => {
      if (tabNames.length === 0) {
        showToast('Select at least one sheet tab to mash up');
        return;
      }
      const tabSet = new Set(tabNames);
      const matching = youtubeTracks.filter(
        (t) => t.sheetTab && tabSet.has(t.sheetTab) && !hiddenTrackIds.includes(t.id)
      );
      if (matching.length === 0) {
        showToast('No playable songs found in those selected tabs');
        return;
      }
      playList(
        matching.map((t) => t.id),
        true
      );
      showToast(`Playing Cross-Tab Mashup (${tabNames.join(' + ')} · ${matching.length} songs)`);
    },
    [hiddenTrackIds, playList, showToast, youtubeTracks]
  );

  // CSV & Google Sheets Import / Multi-Sheet Switcher (#4)
  const applyParsedSheetResult = useCallback(
    (parsed: ParsedLokaCsvResult, sourceLabel: string, tabCount?: number, replaceExisting = false): number => {
      if (!parsed.headerFound && parsed.tracks.length === 0) {
        setSyncError(
          'Sheet loaded, but no song rows or YouTube links were found. Check that at least one sheet tab has "Song Title" / "YouTube URL" columns or valid YouTube links.'
        );
        return 0;
      }

      if (parsed.tracks.length > 0) {
        const lowerToCanonical = new Map<string, string>();
        for (const t of parsed.tracks) {
          const lower = t.id.toLowerCase();
          if (!lowerToCanonical.has(lower)) lowerToCanonical.set(lower, t.id);
        }
        setYoutubeTracks((prev) => {
          if (replaceExisting) {
            const incomingIds = new Set(parsed.tracks.map((t) => t.id));
            const manualTracks = prev.filter((t) => !t.sheetTab && !incomingIds.has(t.id));
            return [...parsed.tracks, ...manualTracks];
          }
          const byId = new Map<string, Track>();
          for (const t of parsed.tracks) byId.set(t.id, t);
          for (const t of prev) {
            if (!byId.has(t.id)) byId.set(t.id, t);
          }
          return Array.from(byId.values());
        });
        setLikedTrackIds((prev) => {
          const remapped = prev.map((id) => lowerToCanonical.get(id.toLowerCase()) ?? id);
          return Array.from(new Set([...parsed.favoriteIds, ...remapped]));
        });
        const tabText = tabCount && tabCount > 1 ? ` across ${tabCount} sheets` : '';
        showToast(
          `Loaded ${parsed.tracks.length} song${parsed.tracks.length === 1 ? '' : 's'}${tabText}`
        );
      } else {
        const tabText = tabCount && tabCount > 1 ? ` (${tabCount} sheets checked)` : '';
        showToast(`${sourceLabel} connected${tabText} — 0 song rows found yet.`);
      }

      setLastSyncInfo({
        sourceLabel,
        tracksImported: parsed.tracks.length,
        tabCount,
        syncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isTemplateEmpty: parsed.tracks.length === 0,
      });

      return parsed.tracks.length;
    },
    [showToast]
  );

  const importFromCsvText = useCallback(
    (csvText: string, sourceLabel: string): number => {
      setSyncError(null);
      const parsed = parseLokaCsv(csvText);
      return applyParsedSheetResult(parsed, sourceLabel);
    },
    [applyParsedSheetResult]
  );

  const saveSheetProfile = useCallback(
    (name: string, url: string) => {
      const cleanUrl = url.trim();
      if (!cleanUrl) return;
      const cleanName = name.trim() || 'Saved Google Sheet';
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSavedSheets((prev) => {
        const idx = prev.findIndex((s) => s.url === cleanUrl);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], name: cleanName, lastSyncedAt: nowLabel };
          return copy;
        }
        return [
          {
            id: `sheet-${Date.now()}`,
            name: cleanName,
            url: cleanUrl,
            trackCount: youtubeTracks.length,
            lastSyncedAt: nowLabel,
          },
          ...prev,
        ].slice(0, 12);
      });
      showToast(`Saved sheet "${cleanName}"`);
    },
    [showToast, youtubeTracks.length]
  );

  const syncFromSheetUrl = useCallback(
    async (urlOverride?: string, replaceExisting = true) => {
      const rawUrl = (urlOverride ?? sheetUrl).trim();
      if (!rawUrl) {
        setSyncError('Paste your Google Sheets link first.');
        return;
      }
      setIsSyncingSheet(true);
      setSyncError(null);
      try {
        const multi = await fetchAllTabsFromSheetLink(rawUrl);
        setSheetUrl(rawUrl);
        setSheetTabs(multi.tabs);
        const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setSavedSheets((prev) => {
          const idx = prev.findIndex((s) => s.url === rawUrl);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = {
              ...copy[idx],
              name: copy[idx].name || multi.sheetTitle || 'Google Sheet',
              trackCount: multi.tracks.length,
              lastSyncedAt: nowLabel,
            };
            return copy;
          }
          return [
            {
              id: `sheet-${Date.now()}`,
              name: multi.sheetTitle || 'Google Sheet',
              url: rawUrl,
              trackCount: multi.tracks.length,
              lastSyncedAt: nowLabel,
            },
            ...prev,
          ].slice(0, 12);
        });
        applyParsedSheetResult(
          {
            tracks: multi.tracks,
            favoriteIds: multi.favoriteIds,
            headerFound: multi.headerFound,
            totalRowsScanned: multi.tracks.length,
          },
          multi.sheetTitle || 'Google Sheet',
          multi.tabs.length,
          replaceExisting
        );
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Could not read that Google Sheet link. In Google Sheets, click Share → General access → "Anyone with the link" (Viewer), then paste the link and click Sync Sheet again.';
        setSyncError(msg);
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [applyParsedSheetResult, sheetUrl]
  );

  const switchSavedSheet = useCallback(
    async (profileId: string) => {
      const target = savedSheets.find((s) => s.id === profileId);
      if (!target) return;
      await syncFromSheetUrl(target.url, true);
    },
    [savedSheets, syncFromSheetUrl]
  );

  const removeSavedSheet = useCallback(
    (profileId: string) => {
      setSavedSheets((prev) => prev.filter((s) => s.id !== profileId));
      showToast('Removed saved Google Sheet');
    },
    [showToast]
  );

  const addYouTubeTrack = useCallback(
    (input: {
      title: string;
      artist: string;
      genre: string;
      mood: string;
      youtubeUrl: string;
      notes?: string;
      favorite?: boolean;
    }): Track => {
      const newTrack = buildYouTubeTrack({
        title: input.title,
        artist: input.artist,
        genre: input.genre,
        mood: input.mood,
        youtubeUrl: input.youtubeUrl,
        notes: input.notes,
      });
      setYoutubeTracks((prev) => [newTrack, ...prev.filter((t) => t.id !== newTrack.id)]);
      if (input.favorite) {
        setLikedTrackIds((prev) => (prev.includes(newTrack.id) ? prev : [newTrack.id, ...prev]));
      }
      showToast(`Added "${newTrack.title}" to your YouTube Library`);
      return newTrack;
    },
    [showToast]
  );

  const removeYouTubeTrack = useCallback(
    (trackId: string) => {
      setYoutubeTracks((prev) => prev.filter((t) => t.id !== trackId));
      setLikedTrackIds((prev) => prev.filter((id) => id !== trackId));
      setQueueIds((prev) => prev.filter((id) => id !== trackId));
      showToast('Removed track from YouTube Library');
    },
    [showToast]
  );

  // Library, Ratings, Tags, Hidden & Folders (#21, #22, #23)
  const toggleLikeTrack = useCallback(
    (trackId: string) => {
      setLikedTrackIds((prev) => {
        const exists = prev.includes(trackId);
        showToast(exists ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
        return exists ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
      });
    },
    [showToast]
  );

  const toggleHideTrack = useCallback(
    (trackId: string) => {
      setHiddenTrackIds((prev) => {
        const exists = prev.includes(trackId);
        showToast(exists ? 'Restored song to recommendations' : 'Hidden from shuffles & mixes');
        return exists ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
      });
    },
    [showToast]
  );

  const setTrackRating = useCallback(
    (trackId: string, rating: number) => {
      setTrackRatings((prev) => {
        const nextVal = prev[trackId] === rating ? 0 : rating;
        const copy = { ...prev };
        if (nextVal <= 0) {
          delete copy[trackId];
        } else {
          copy[trackId] = nextVal;
        }
        return copy;
      });
      showToast(rating > 0 ? `Rated ${rating} ★` : 'Cleared rating');
    },
    [showToast]
  );

  const toggleTrackTag = useCallback(
    (trackId: string, tag: string) => {
      const clean = tag.trim();
      if (!clean) return;
      setTrackTags((prev) => {
        const existing = prev[trackId] ?? [];
        const has = existing.includes(clean);
        const updated = has ? existing.filter((t) => t !== clean) : [...existing, clean];
        showToast(has ? `Removed tag #${clean}` : `Tagged #${clean}`);
        return { ...prev, [trackId]: updated };
      });
    },
    [showToast]
  );

  const toggleSaveAlbum = useCallback(
    (albumId: string) => {
      setSavedAlbumIds((prev) => {
        const exists = prev.includes(albumId);
        showToast(exists ? 'Removed album from Library' : 'Saved album to Library');
        return exists ? prev.filter((id) => id !== albumId) : [albumId, ...prev];
      });
    },
    [showToast]
  );

  const toggleDownloadAlbum = useCallback(
    (albumId: string) => {
      setDownloadedAlbumIds((prev) => {
        const exists = prev.includes(albumId);
        showToast(exists ? 'Removed offline download' : 'Saved for Offline Access');
        return exists ? prev.filter((id) => id !== albumId) : [...prev, albumId];
      });
    },
    [showToast]
  );

  const toggleFollowArtist = useCallback(
    (artistId: string) => {
      const artist =
        catalogArtists.find((a) => a.id === artistId) ?? ARTISTS.find((a) => a.id === artistId);
      setFollowedArtistIds((prev) => {
        const exists = prev.includes(artistId);
        showToast(
          exists ? `Unfollowed ${artist?.name ?? 'artist'}` : `Following ${artist?.name ?? 'artist'}`
        );
        return exists ? prev.filter((id) => id !== artistId) : [...prev, artistId];
      });
    },
    [catalogArtists, showToast]
  );

  const toggleFollowPlaylist = useCallback(
    (playlistId: string) => {
      setFollowedPlaylistIds((prev) => {
        const exists = prev.includes(playlistId);
        showToast(exists ? 'Removed playlist from Library' : 'Saved playlist to Library');
        return exists ? prev.filter((id) => id !== playlistId) : [...prev, playlistId];
      });
    },
    [showToast]
  );

  const togglePinPlaylist = useCallback(
    (playlistId: string) => {
      setPinnedPlaylistIds((prev) => {
        const exists = prev.includes(playlistId);
        showToast(exists ? 'Unpinned from sidebar' : 'Pinned playlist to sidebar');
        return exists ? prev.filter((id) => id !== playlistId) : [playlistId, ...prev].slice(0, 6);
      });
    },
    [showToast]
  );

  const createPlaylist = useCallback(
    (
      title: string,
      description = 'Custom local playlist',
      options?: { trackIds?: string[]; folder?: string }
    ): Playlist => {
      const clean = title.trim() || 'Untitled Mix';
      const coverPool = catalogAlbums.length > 0 ? catalogAlbums : ALBUMS;
      const seedIds =
        options?.trackIds && options.trackIds.length > 0
          ? options.trackIds
          : Array.from(
              new Set([currentTrack.id, ...catalogTracks.slice(0, 3).map((t) => t.id)])
            ).slice(0, 4);
      const firstTrackCover = allTracks.find((t) => t.id === seedIds[0])?.coverUrl;
      const newPl: Playlist = {
        id: `user-pl-${Date.now()}`,
        title: clean,
        subtitle: options?.folder ? `Folder · ${options.folder}` : 'Custom Playlist',
        description,
        curator: 'Local Library',
        coverUrl: firstTrackCover || coverPool[userPlaylists.length % coverPool.length].coverUrl,
        trackIds: seedIds,
        tag: options?.folder || 'Personal Playlist',
        folder: options?.folder || 'General',
        isUserCreated: true,
      };
      setUserPlaylists((prev) => [newPl, ...prev]);
      setFollowedPlaylistIds((prev) => [newPl.id, ...prev]);
      showToast(`Created playlist "${clean}"`);
      return newPl;
    },
    [allTracks, catalogAlbums, catalogTracks, currentTrack.id, showToast, userPlaylists.length]
  );

  const saveQueueAsPlaylist = useCallback(
    (name?: string): Playlist | null => {
      const ids = Array.from(new Set([currentTrack.id, ...queueIds]));
      if (ids.length === 0) return null;
      const title =
        name?.trim() ||
        `Queue Mix · ${new Date().toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
      return createPlaylist(title, 'Saved from Play Queue', { trackIds: ids, folder: 'Queues' });
    },
    [createPlaylist, currentTrack.id, queueIds]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, newTitle: string) => {
      const clean = newTitle.trim();
      if (!clean) return;
      setUserPlaylists((prev) =>
        prev.map((pl) => (pl.id === playlistId ? { ...pl, title: clean } : pl))
      );
      showToast(`Renamed playlist to "${clean}"`);
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setUserPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      setPinnedPlaylistIds((prev) => prev.filter((id) => id !== playlistId));
      setFollowedPlaylistIds((prev) => prev.filter((id) => id !== playlistId));
      showToast('Deleted custom playlist');
    },
    [showToast]
  );

  const setPlaylistFolder = useCallback(
    (playlistId: string, folder: string) => {
      const clean = folder.trim() || 'General';
      setUserPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, folder: clean, subtitle: `Folder · ${clean}`, tag: clean }
            : pl
        )
      );
      showToast(`Moved playlist to "${clean}"`);
    },
    [showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setUserPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId && !pl.trackIds.includes(trackId)
            ? { ...pl, trackIds: [...pl.trackIds, trackId] }
            : pl
        )
      );
      showToast('Added track to playlist');
    },
    [showToast]
  );

  const importSharedPlaylistCode = useCallback(
    (rawCode: string): Playlist | null => {
      const decoded = decodePlaylistShareCode(rawCode);
      if (!decoded || decoded.ids.length === 0) {
        showToast('Invalid playlist share link or code');
        return null;
      }
      const created = createPlaylist(decoded.t, decoded.d || 'Imported via share code', {
        trackIds: decoded.ids,
        folder: 'Shared',
      });
      if (decoded.s && decoded.s !== sheetUrl) {
        void syncFromSheetUrl(decoded.s);
      }
      return created;
    },
    [createPlaylist, sheetUrl, showToast, syncFromSheetUrl]
  );

  // Backup & Restore JSON Vault (#27)
  const exportVaultJson = useCallback((): string => {
    const payload = {
      app: 'LOKA',
      version: 3,
      exportedAt: new Date().toISOString(),
      data: {
        likedTrackIds,
        hiddenTrackIds,
        trackRatings,
        trackTags,
        savedAlbumIds,
        downloadedAlbumIds,
        followedArtistIds,
        followedPlaylistIds,
        pinnedPlaylistIds,
        userPlaylists,
        youtubeTracks,
        sheetUrl,
        savedSheets,
        sheetTabs,
        recentSearches,
        recentlyPlayedIds,
        listeningStats,
        themeId,
        ambilightEnabled,
        audioQuality,
        crossfadeEnabled,
        eqPreset,
        privateSession,
      },
    };
    return JSON.stringify(payload, null, 2);
  }, [
    ambilightEnabled,
    audioQuality,
    crossfadeEnabled,
    downloadedAlbumIds,
    eqPreset,
    followedArtistIds,
    followedPlaylistIds,
    hiddenTrackIds,
    likedTrackIds,
    listeningStats,
    pinnedPlaylistIds,
    privateSession,
    recentSearches,
    recentlyPlayedIds,
    savedAlbumIds,
    savedSheets,
    sheetTabs,
    sheetUrl,
    themeId,
    trackRatings,
    trackTags,
    userPlaylists,
    youtubeTracks,
  ]);

  const importVaultJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as { data?: Partial<StoredState> } & Partial<StoredState>;
        const d = parsed.data ?? parsed;
        if (!d || typeof d !== 'object') return false;
        if (Array.isArray(d.likedTrackIds)) setLikedTrackIds(d.likedTrackIds);
        if (Array.isArray(d.hiddenTrackIds)) setHiddenTrackIds(d.hiddenTrackIds);
        if (d.trackRatings && typeof d.trackRatings === 'object') setTrackRatings(d.trackRatings);
        if (d.trackTags && typeof d.trackTags === 'object') setTrackTags(d.trackTags);
        if (Array.isArray(d.userPlaylists)) setUserPlaylists(d.userPlaylists);
        if (Array.isArray(d.pinnedPlaylistIds)) setPinnedPlaylistIds(d.pinnedPlaylistIds);
        if (Array.isArray(d.youtubeTracks)) setYoutubeTracks(d.youtubeTracks);
        if (typeof d.sheetUrl === 'string') setSheetUrl(d.sheetUrl);
        if (Array.isArray(d.savedSheets)) setSavedSheets(d.savedSheets);
        if (Array.isArray(d.sheetTabs)) setSheetTabs(d.sheetTabs);
        if (Array.isArray(d.recentlyPlayedIds)) setRecentlyPlayedIds(d.recentlyPlayedIds.slice(0, 50));
        if (d.listeningStats && typeof d.listeningStats === 'object') {
          setListeningStats({ ...DEFAULT_STATS, ...d.listeningStats });
        }
        if (d.themeId) setThemeIdState(d.themeId);
        if (typeof d.ambilightEnabled === 'boolean') setAmbilightEnabled(d.ambilightEnabled);
        showToast('Restored LOKA JSON Vault backup!');
        return true;
      } catch {
        showToast('Could not parse JSON backup file');
        return false;
      }
    },
    [showToast]
  );

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) =>
      [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 8)
    );
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => prev.filter((t) => t !== term));
  }, []);

  const cycleLyricsSize = useCallback(() => {
    setLyricsSize((s) => (s === 'M' ? 'L' : s === 'L' ? 'XL' : 'M'));
  }, []);

  const toggleLyricsLang = useCallback(() => {
    setLyricsLang((l) => (l === 'bilingual' ? 'en' : 'bilingual'));
  }, []);

  const toggleCrossfade = useCallback(() => {
    setCrossfadeEnabled((c) => !c);
  }, []);

  const toggleAmbilight = useCallback(() => {
    setAmbilightEnabled((a) => {
      const next = !a;
      showToast(next ? 'Ambient Cinema Glow enabled' : 'Ambient Cinema Glow off');
      return next;
    });
  }, [showToast]);

  const setEqPreset = useCallback(
    (preset: EqualizerPreset) => {
      setEqPresetState(preset);
      audioEngine.setEqPreset(preset);
      showToast(`Equalizer set to ${preset}`);
    },
    [showToast]
  );

  const togglePrivateSession = useCallback(() => {
    setPrivateSession((p) => !p);
  }, []);

  // Keep Web Audio synth synced when switching tracks
  useEffect(() => {
    if (!hasUserInteractedAudio) return;
    if (isPlaying && !currentTrack.youtubeVideoId && !currentTrack.audioUrl) {
      audioEngine.start(currentTrack.synthScale, currentTrack.synthTempoMs);
    } else {
      audioEngine.pause();
    }
  }, [currentTrack, hasUserInteractedAudio, isPlaying]);

  const value: LokaContextValue = {
    route,
    canGoBack: historyIndex > 0,
    canGoForward: historyIndex < history.length - 1,
    navigate,
    goBack,
    goForward,
    hasSheetData,
    allTracks,
    youtubeTracks,
    catalogTracks,
    catalogArtists,
    catalogAlbums,
    catalogGenres,
    catalogMoods,
    creditsIndex,
    quickSearchTerms,
    currentTrack,
    isPlaying,
    progressSec,
    volume,
    shuffle,
    repeat,
    playbackSpeed,
    sleepTimerMin,
    sleepTimerRemainingSec,
    abLoop,
    activeDevice,
    queueIds,
    recentlyPlayedIds,
    resumeSession,
    dismissResumeSession,
    resumeLastSession,
    externalSeekRequest,
    clearExternalSeekRequest,
    syncYouTubeTime,
    syncYouTubePlayState,
    handleYouTubeEnded,
    playTrack,
    playList,
    togglePlayPause,
    setPlayingState,
    seekTo,
    skipToHook,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    cyclePlaybackSpeed,
    setPlaybackSpeed,
    setSleepTimerMin,
    setLoopPointA,
    setLoopPointB,
    clearAbLoop,
    setActiveDevice,
    addToQueue,
    playNext,
    removeFromQueue,
    moveQueueItem,
    reorderQueue,
    clearQueue,
    saveQueueAsPlaylist,
    playVibeRadio,
    playSurpriseMe,
    playArtistRadio,
    playTabMashup,
    gymLockOpen,
    setGymLockOpen,
    carModeOpen,
    setCarModeOpen,
    pipVideoOpen,
    setPipVideoOpen,
    pomodoroOpen,
    setPomodoroOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    ambilightEnabled,
    toggleAmbilight,
    sheetUrl,
    setSheetUrl,
    savedSheets,
    saveSheetProfile,
    switchSavedSheet,
    removeSavedSheet,
    sheetTabs,
    isSyncingSheet,
    lastSyncInfo,
    syncError,
    syncFromSheetUrl,
    importFromCsvText,
    addYouTubeTrack,
    removeYouTubeTrack,
    likedTrackIds,
    toggleLikeTrack,
    hiddenTrackIds,
    toggleHideTrack,
    trackRatings,
    setTrackRating,
    trackTags,
    toggleTrackTag,
    savedAlbumIds,
    toggleSaveAlbum,
    downloadedAlbumIds,
    toggleDownloadAlbum,
    followedArtistIds,
    toggleFollowArtist,
    followedPlaylistIds,
    toggleFollowPlaylist,
    pinnedPlaylistIds,
    togglePinPlaylist,
    playlists,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    setPlaylistFolder,
    addTrackToPlaylist,
    importSharedPlaylistCode,
    listeningStats,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    lyricsSize,
    cycleLyricsSize,
    lyricsLang,
    toggleLyricsLang,
    themeId,
    setThemeId,
    audioQuality,
    setAudioQuality,
    crossfadeEnabled,
    toggleCrossfade,
    eqPreset,
    setEqPreset,
    privateSession,
    togglePrivateSession,
    exportVaultJson,
    importVaultJson,
    toastMessage,
    showToast,
  };

  return <LokaContext.Provider value={value}>{children}</LokaContext.Provider>;
};

export function useLoka(): LokaContextValue {
  const ctx = useContext(LokaContext);
  if (!ctx) throw new Error('useLoka must be used inside LokaProvider');
  return ctx;
}
