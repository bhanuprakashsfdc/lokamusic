import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
  LyricsLang,
  LyricsSize,
  Playlist,
  RepeatMode,
  RouteEntry,
  RouteName,
  Track,
} from '../types/music';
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

interface LokaContextValue {
  // Navigation & history
  route: RouteEntry;
  canGoBack: boolean;
  canGoForward: boolean;
  navigate: (name: RouteName, opts?: { id?: string; query?: string; mood?: string }) => void;
  goBack: () => void;
  goForward: () => void;

  // Active catalog (dynamically switches to loaded Google Sheet songs when available)
  hasSheetData: boolean;
  allTracks: Track[];
  youtubeTracks: Track[];
  catalogTracks: Track[];
  catalogArtists: Artist[];
  catalogAlbums: Album[];
  catalogGenres: DerivedGenreCollection[];
  catalogMoods: string[];
  quickSearchTerms: string[];

  // Playback state
  currentTrack: Track;
  isPlaying: boolean;
  progressSec: number;
  volume: number; // 0 to 1
  shuffle: boolean;
  repeat: RepeatMode;
  playbackSpeed: number;
  sleepTimerMin: number | null;
  activeDevice: AudioDevice;
  queueIds: string[];
  recentlyPlayedIds: string[];

  // External YouTube Bridge coordination
  externalSeekRequest: number | null;
  clearExternalSeekRequest: () => void;
  syncYouTubeTime: (currentSec: number, durationSec?: number) => void;
  syncYouTubePlayState: (playing: boolean) => void;
  handleYouTubeEnded: () => void;

  // Playback actions
  playTrack: (trackId: string, queueList?: string[]) => void;
  playList: (trackIds: string[], shuffleStart?: boolean) => void;
  togglePlayPause: () => void;
  seekTo: (sec: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  cyclePlaybackSpeed: () => void;
  setSleepTimerMin: (mins: number | null) => void;
  setActiveDevice: (device: AudioDevice) => void;
  addToQueue: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (index: number, direction: 'up' | 'down') => void;
  clearQueue: () => void;

  // Personal YouTube Library & Sheet Sync
  sheetUrl: string;
  setSheetUrl: (url: string) => void;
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

  // Library & Preferences
  likedTrackIds: string[];
  toggleLikeTrack: (trackId: string) => void;
  savedAlbumIds: string[];
  toggleSaveAlbum: (albumId: string) => void;
  downloadedAlbumIds: string[];
  toggleDownloadAlbum: (albumId: string) => void;
  followedArtistIds: string[];
  toggleFollowArtist: (artistId: string) => void;
  followedPlaylistIds: string[];
  toggleFollowPlaylist: (playlistId: string) => void;
  playlists: Playlist[];
  createPlaylist: (title: string, description?: string) => Playlist;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;

  // Search
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;

  // Lyrics preferences
  lyricsSize: LyricsSize;
  cycleLyricsSize: () => void;
  lyricsLang: LyricsLang;
  toggleLyricsLang: () => void;

  // Settings
  audioQuality: AudioQuality;
  setAudioQuality: (q: AudioQuality) => void;
  crossfadeEnabled: boolean;
  toggleCrossfade: () => void;
  eqPreset: EqualizerPreset;
  setEqPreset: (preset: EqualizerPreset) => void;
  privateSession: boolean;
  togglePrivateSession: () => void;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const LokaContext = createContext<LokaContextValue | null>(null);

const STORAGE_KEY = 'loka_music_state_v2';
const ATTACHED_CSV_PATH = '/assets/aistudio/lokamusic_987428b4';

interface StoredState {
  likedTrackIds: string[];
  savedAlbumIds: string[];
  downloadedAlbumIds: string[];
  followedArtistIds: string[];
  followedPlaylistIds: string[];
  userPlaylists: Playlist[];
  youtubeTracks: Track[];
  sheetUrl: string;
  sheetTabs: LoadedSheetTabSummary[];
  recentSearches: string[];
  audioQuality: AudioQuality;
  crossfadeEnabled: boolean;
  eqPreset: EqualizerPreset;
  privateSession: boolean;
}

const EXPIRED_STITCH_IMG_RE = /^https?:\/\/lh3\.googleusercontent\.com\/aida\//i;

function loadStoredState(): Partial<StoredState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('loka_music_state_v1');
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredState>;

    if (Array.isArray(parsed.youtubeTracks)) {
      parsed.youtubeTracks = parsed.youtubeTracks.map((t) => {
        if (t.youtubeVideoId && (!t.coverUrl || EXPIRED_STITCH_IMG_RE.test(t.coverUrl))) {
          return {
            ...t,
            coverUrl: `https://i.ytimg.com/vi/${t.youtubeVideoId}/hqdefault.jpg`,
          };
        }
        return t;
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

  // Personal YouTube Library state
  const [youtubeTracks, setYoutubeTracks] = useState<Track[]>(stored.youtubeTracks ?? []);
  const [sheetUrl, setSheetUrl] = useState<string>(stored.sheetUrl ?? '');
  const [sheetTabs, setSheetTabs] = useState<LoadedSheetTabSummary[]>(stored.sheetTabs ?? []);
  const [isSyncingSheet, setIsSyncingSheet] = useState<boolean>(false);
  const [lastSyncInfo, setLastSyncInfo] = useState<SyncStatusInfo | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const allTracks = useMemo(() => [...youtubeTracks, ...TRACKS], [youtubeTracks]);

  // Playback state
  const [currentTrackId, setCurrentTrackId] = useState<string>('midnight-echoes');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasUserInteractedAudio, setHasUserInteractedAudio] = useState<boolean>(false);
  const [progressSec, setProgressSec] = useState<number>(134);
  const [externalSeekRequest, setExternalSeekRequest] = useState<number | null>(null);
  const [volume, setVolumeState] = useState<number>(0.8);
  const [shuffle, setShuffle] = useState<boolean>(true);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [sleepTimerMin, setSleepTimerMin] = useState<number | null>(null);
  const [activeDevice, setActiveDevice] = useState<AudioDevice>(AUDIO_DEVICES[0]);
  const [queueIds, setQueueIds] = useState<string[]>([
    'deccan-rain',
    'monsoon-raga',
    'glass-horizon',
    'neon-bhangra',
  ]);
  const [recentlyPlayedIds, setRecentlyPlayedIds] = useState<string[]>([
    'midnight-echoes',
    'deccan-rain',
    'monsoon-raga',
    'neon-bhangra',
  ]);

  // Library & Preferences
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(
    stored.likedTrackIds ?? [
      'midnight-echoes',
      'deccan-rain',
      'monsoon-raga',
      'amber-frequencies',
      'indie-dawn',
    ]
  );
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
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>(stored.userPlaylists ?? []);
  const [recentSearches, setRecentSearches] = useState<string[]>(
    stored.recentSearches ?? INITIAL_RECENT_SEARCHES
  );

  // Lyrics & Settings
  const [lyricsSize, setLyricsSize] = useState<LyricsSize>('L');
  const [lyricsLang, setLyricsLang] = useState<LyricsLang>('bilingual');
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
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Auto-load Google Sheet from saved URL, VITE_GOOGLE_SHEET_URL, or Vercel GOOGLE_SHEET_URL env var
  useEffect(() => {
    let active = true;

    const applyBootMultiSheet = (
      multi: Awaited<ReturnType<typeof fetchAllTabsFromSheetLink>>
    ) => {
      if (!active) return;
      if (multi.sheetUrl) {
        setSheetUrl((prev) => prev || multi.sheetUrl || '');
      }
      setSheetTabs(multi.tabs);
      if (multi.tracks.length > 0) {
        setYoutubeTracks((prev) => {
          const byId = new Map<string, Track>();
          for (const t of multi.tracks) byId.set(t.id, t);
          for (const t of prev) {
            if (!byId.has(t.id)) byId.set(t.id, t);
          }
          return Array.from(byId.values());
        });
        if (multi.favoriteIds.length > 0) {
          setLikedTrackIds((prev) => Array.from(new Set([...multi.favoriteIds, ...prev])));
        }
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
      const clientConfiguredUrl = (
        stored.sheetUrl?.trim() ||
        (import.meta.env.VITE_GOOGLE_SHEET_URL as string | undefined)?.trim() ||
        ''
      );

      if (clientConfiguredUrl) {
        try {
          const multi = await fetchAllTabsFromSheetLink(clientConfiguredUrl);
          applyBootMultiSheet(multi);
          return;
        } catch {
          // continue to server default or attached CSV fallback
        }
      }

      // Check if GOOGLE_SHEET_URL is configured on Vercel / server environment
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
  }, [stored.sheetUrl]);

  // Persist user library & settings to localStorage
  useEffect(() => {
    try {
      const payload: StoredState = {
        likedTrackIds,
        savedAlbumIds,
        downloadedAlbumIds,
        followedArtistIds,
        followedPlaylistIds,
        userPlaylists,
        youtubeTracks,
        sheetUrl,
        sheetTabs,
        recentSearches,
        audioQuality,
        crossfadeEnabled,
        eqPreset,
        privateSession,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [
    likedTrackIds,
    savedAlbumIds,
    downloadedAlbumIds,
    followedArtistIds,
    followedPlaylistIds,
    userPlaylists,
    youtubeTracks,
    sheetUrl,
    sheetTabs,
    recentSearches,
    audioQuality,
    crossfadeEnabled,
    eqPreset,
    privateSession,
  ]);

  const hasSheetData = youtubeTracks.length > 0;

  const sheetCatalog = useMemo(
    () => buildSheetCatalog(youtubeTracks, sheetTabs, likedTrackIds),
    [likedTrackIds, sheetTabs, youtubeTracks]
  );

  const catalogTracks = useMemo(
    () => (hasSheetData ? youtubeTracks : TRACKS),
    [hasSheetData, youtubeTracks]
  );

  const catalogArtists = useMemo(
    () => (hasSheetData ? sheetCatalog.artists : ARTISTS),
    [hasSheetData, sheetCatalog.artists]
  );

  const catalogAlbums = useMemo(
    () => (hasSheetData ? sheetCatalog.albums : ALBUMS),
    [hasSheetData, sheetCatalog.albums]
  );

  const catalogGenres = useMemo(
    () => sheetCatalog.genres,
    [sheetCatalog.genres]
  );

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

  // When Google Sheet songs are loaded and player is still idle on the default hardcoded track,
  // smoothly switch active track, queue, and recently played to the loaded sheet songs.
  useEffect(() => {
    if (youtubeTracks.length === 0) return;
    const isCurrentFromSheet = youtubeTracks.some((t) => t.id === currentTrackId);
    if (!isCurrentFromSheet && !isPlaying) {
      setCurrentTrackId(youtubeTracks[0].id);
      setProgressSec(0);
      setQueueIds(youtubeTracks.slice(1, 9).map((t) => t.id));
    }
    setRecentlyPlayedIds((prev) => {
      const sheetRecent = prev.filter((id) => youtubeTracks.some((t) => t.id === id));
      if (sheetRecent.length > 0) return sheetRecent;
      return youtubeTracks.slice(0, 8).map((t) => t.id);
    });
  }, [currentTrackId, isPlaying, youtubeTracks]);

  const syncAudioEngine = useCallback(
    (track: Track, playing: boolean) => {
      // Real YouTube tracks are played by YouTubeAudioBridge; keep Web Audio synth paused for them.
      if (track.youtubeVideoId) {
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
    (trackId: string, queueList?: string[]) => {
      const target = allTracks.find((t) => t.id === trackId) ?? TRACKS[0];
      setHasUserInteractedAudio(true);
      setCurrentTrackId(target.id);
      setProgressSec(0);
      setIsPlaying(true);
      setRecentlyPlayedIds((prev) =>
        [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 12)
      );
      if (queueList) {
        const idx = queueList.indexOf(target.id);
        const upcoming =
          idx >= 0 ? queueList.slice(idx + 1) : queueList.filter((id) => id !== target.id);
        setQueueIds(upcoming);
      }
      syncAudioEngine(target, true);
    },
    [allTracks, syncAudioEngine]
  );

  const playList = useCallback(
    (trackIds: string[], shuffleStart = false) => {
      if (trackIds.length === 0) return;
      let ordered = [...trackIds];
      if (shuffleStart) {
        ordered = [...trackIds].sort(() => Math.random() - 0.5);
        setShuffle(true);
      }
      playTrack(ordered[0], ordered);
    },
    [playTrack]
  );

  const togglePlayPause = useCallback(() => {
    setHasUserInteractedAudio(true);
    setIsPlaying((prev) => {
      const next = !prev;
      syncAudioEngine(currentTrack, next);
      return next;
    });
  }, [currentTrack, syncAudioEngine]);

  const nextTrack = useCallback(() => {
    setHasUserInteractedAudio(true);
    if (queueIds.length > 0) {
      const nextId = shuffle
        ? queueIds[Math.floor(Math.random() * queueIds.length)]
        : queueIds[0];
      const nextQueue = queueIds.filter((id) => id !== nextId);
      const target = allTracks.find((t) => t.id === nextId) ?? TRACKS[0];
      setCurrentTrackId(target.id);
      setQueueIds(nextQueue);
      setProgressSec(0);
      setIsPlaying(true);
      setRecentlyPlayedIds((prev) =>
        [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 12)
      );
      syncAudioEngine(target, true);
      return;
    }

    const idx = allTracks.findIndex((t) => t.id === currentTrackId);
    const nextIdx = shuffle
      ? Math.floor(Math.random() * allTracks.length)
      : (idx + 1) % allTracks.length;
    const target = allTracks[nextIdx] ?? TRACKS[0];
    setCurrentTrackId(target.id);
    setProgressSec(0);
    setIsPlaying(true);
    setRecentlyPlayedIds((prev) =>
      [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 12)
    );
    syncAudioEngine(target, true);
  }, [allTracks, currentTrackId, queueIds, shuffle, syncAudioEngine]);

  const prevTrack = useCallback(() => {
    setHasUserInteractedAudio(true);
    if (progressSec > 5) {
      setProgressSec(0);
      if (currentTrack.youtubeVideoId) {
        setExternalSeekRequest(0);
      }
      return;
    }
    const idx = allTracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = (idx - 1 + allTracks.length) % allTracks.length;
    const target = allTracks[prevIdx] ?? TRACKS[0];
    setCurrentTrackId(target.id);
    setProgressSec(0);
    setIsPlaying(true);
    syncAudioEngine(target, true);
  }, [allTracks, currentTrack.youtubeVideoId, currentTrackId, progressSec, syncAudioEngine]);

  // Playback progress ticker for built-in synth tracks (YouTube tracks sync from IFrame API)
  useEffect(() => {
    if (!isPlaying || currentTrack.youtubeVideoId) return;
    const interval = window.setInterval(() => {
      setProgressSec((prev) => {
        const next = prev + playbackSpeed;
        if (next >= currentTrack.durationSec) {
          if (repeat === 'one') {
            return 0;
          }
          window.setTimeout(() => nextTrack(), 0);
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [currentTrack.durationSec, currentTrack.youtubeVideoId, isPlaying, nextTrack, playbackSpeed, repeat]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepTimerMin === null) return;
    const timer = window.setTimeout(() => {
      setIsPlaying(false);
      audioEngine.pause();
      setSleepTimerMin(null);
      showToast('Sleep timer ended playback');
    }, sleepTimerMin * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [sleepTimerMin, showToast]);

  const seekTo = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(currentTrack.durationSec, sec));
      setProgressSec(clamped);
      if (currentTrack.youtubeVideoId) {
        setExternalSeekRequest(clamped);
      }
    },
    [currentTrack.durationSec, currentTrack.youtubeVideoId]
  );

  const clearExternalSeekRequest = useCallback(() => {
    setExternalSeekRequest(null);
  }, []);

  const syncYouTubeTime = useCallback(
    (currentSec: number, durationSec?: number) => {
      setProgressSec(currentSec);
      if (durationSec && durationSec > 0 && currentTrack.youtubeVideoId) {
        const rounded = Math.round(durationSec);
        if (Math.abs(currentTrack.durationSec - rounded) > 2) {
          setYoutubeTracks((prev) =>
            prev.map((t) => (t.id === currentTrack.id ? { ...t, durationSec: rounded } : t))
          );
        }
      }
    },
    [currentTrack.durationSec, currentTrack.id, currentTrack.youtubeVideoId]
  );

  const syncYouTubePlayState = useCallback((playing: boolean) => {
    setHasUserInteractedAudio(true);
    setIsPlaying(playing);
  }, []);

  const handleYouTubeEnded = useCallback(() => {
    if (repeat === 'one') {
      setProgressSec(0);
      setExternalSeekRequest(0);
    } else {
      nextTrack();
    }
  }, [nextTrack, repeat]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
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
        next === 'off' ? 'Repeat off' : next === 'all' ? 'Repeating queue' : 'Repeating current track'
      );
      return next;
    });
  }, [showToast]);

  const cyclePlaybackSpeed = useCallback(() => {
    const speeds = [1.0, 1.25, 1.5, 0.75];
    setPlaybackSpeed((prev) => {
      const next = speeds[(speeds.indexOf(prev) + 1) % speeds.length];
      audioEngine.setSpeed(next);
      showToast(`Playback speed: ${next.toFixed(next % 1 === 0 ? 1 : 2)}x`);
      return next;
    });
  }, [showToast]);

  const addToQueue = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => [...prev, trackId]);
      const t = allTracks.find((x) => x.id === trackId);
      if (t) showToast(`Added "${t.title}" to queue`);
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

  const clearQueue = useCallback(() => {
    setQueueIds([]);
    showToast('Play queue cleared');
  }, [showToast]);

  // CSV & Google Sheets Import / Sync (zero API keys, auto-discovers all sheet tabs)
  const applyParsedSheetResult = useCallback(
    (parsed: ParsedLokaCsvResult, sourceLabel: string, tabCount?: number): number => {
      if (!parsed.headerFound && parsed.tracks.length === 0) {
        setSyncError(
          'Sheet loaded, but no song rows or YouTube links were found. Check that at least one sheet tab has "Song Title" / "YouTube URL" columns or valid YouTube links.'
        );
        return 0;
      }

      if (parsed.tracks.length > 0) {
        setYoutubeTracks((prev) => {
          const byId = new Map<string, Track>();
          for (const t of parsed.tracks) byId.set(t.id, t);
          for (const t of prev) {
            if (!byId.has(t.id)) byId.set(t.id, t);
          }
          return Array.from(byId.values());
        });
        if (parsed.favoriteIds.length > 0) {
          setLikedTrackIds((prev) => Array.from(new Set([...parsed.favoriteIds, ...prev])));
        }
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

  const syncFromSheetUrl = useCallback(
    async (urlOverride?: string) => {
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
        applyParsedSheetResult(
          {
            tracks: multi.tracks,
            favoriteIds: multi.favoriteIds,
            headerFound: multi.headerFound,
            totalRowsScanned: multi.tracks.length,
          },
          multi.sheetTitle || 'Google Sheet',
          multi.tabs.length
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

  // Library toggles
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
        showToast(exists ? 'Removed offline download' : 'Downloaded in 24-bit Lossless');
        return exists ? prev.filter((id) => id !== albumId) : [...prev, albumId];
      });
    },
    [showToast]
  );

  const toggleFollowArtist = useCallback(
    (artistId: string) => {
      const artist =
        catalogArtists.find((a) => a.id === artistId) ??
        ARTISTS.find((a) => a.id === artistId);
      setFollowedArtistIds((prev) => {
        const exists = prev.includes(artistId);
        showToast(
          exists
            ? `Unfollowed ${artist?.name ?? 'artist'}`
            : `Following ${artist?.name ?? 'artist'}`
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

  const createPlaylist = useCallback(
    (title: string, description = 'Custom collection curated by Aarav Mehta'): Playlist => {
      const clean = title.trim() || 'Untitled Mix';
      const coverPool = catalogAlbums.length > 0 ? catalogAlbums : ALBUMS;
      const seedIds = Array.from(
        new Set([currentTrack.id, ...catalogTracks.slice(0, 3).map((t) => t.id)])
      ).slice(0, 4);
      const newPl: Playlist = {
        id: `user-pl-${Date.now()}`,
        title: clean,
        subtitle: 'Custom Playlist',
        description,
        curator: 'Aarav Mehta',
        coverUrl: coverPool[userPlaylists.length % coverPool.length].coverUrl,
        trackIds: seedIds,
        tag: 'Personal Playlist',
        isUserCreated: true,
      };
      setUserPlaylists((prev) => [newPl, ...prev]);
      setFollowedPlaylistIds((prev) => [newPl.id, ...prev]);
      showToast(`Created playlist "${clean}"`);
      return newPl;
    },
    [catalogAlbums, catalogTracks, currentTrack.id, showToast, userPlaylists.length]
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
    if (isPlaying && !currentTrack.youtubeVideoId) {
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
    quickSearchTerms,
    currentTrack,
    isPlaying,
    progressSec,
    volume,
    shuffle,
    repeat,
    playbackSpeed,
    sleepTimerMin,
    activeDevice,
    queueIds,
    recentlyPlayedIds,
    externalSeekRequest,
    clearExternalSeekRequest,
    syncYouTubeTime,
    syncYouTubePlayState,
    handleYouTubeEnded,
    playTrack,
    playList,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    cyclePlaybackSpeed,
    setSleepTimerMin,
    setActiveDevice,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    sheetUrl,
    setSheetUrl,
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
    savedAlbumIds,
    toggleSaveAlbum,
    downloadedAlbumIds,
    toggleDownloadAlbum,
    followedArtistIds,
    toggleFollowArtist,
    followedPlaylistIds,
    toggleFollowPlaylist,
    playlists,
    createPlaylist,
    addTrackToPlaylist,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    lyricsSize,
    cycleLyricsSize,
    lyricsLang,
    toggleLyricsLang,
    audioQuality,
    setAudioQuality,
    crossfadeEnabled,
    toggleCrossfade,
    eqPreset,
    setEqPreset,
    privateSession,
    togglePrivateSession,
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
