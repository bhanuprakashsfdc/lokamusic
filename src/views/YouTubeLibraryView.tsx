import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { MOODS } from '../data/catalog';
import {
  exportLokaCsv,
  extractYouTubeVideoId,
  getYouTubeThumbnail,
  YOUTUBE_GENRES,
} from '../utils/youtubeCsv';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';

const SHEET_GENRE_BUCKETS = [
  'Pop',
  'Rock',
  'Hip-Hop',
  'Electronic',
  'Indie / Alt',
  'Lo-Fi / Chill',
];

const QUICK_TAGS = ['Gym', 'Focus', 'Late Night', 'Road Trip', 'Banger'];

export const YouTubeLibraryView: React.FC = () => {
  const {
    youtubeTracks,
    currentTrack,
    isPlaying,
    likedTrackIds,
    hiddenTrackIds,
    trackRatings,
    setTrackRating,
    trackTags,
    toggleTrackTag,
    toggleHideTrack,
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
    playTrack,
    playList,
    playTabMashup,
    togglePlayPause,
    toggleLikeTrack,
    addToQueue,
    playNext,
    showToast,
  } = useLoka();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState(sheetUrl);
  const [selectedTab, setSelectedTab] = useState<string>('All');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'sheet' | 'hero' | 'heroine' | 'director' | 'singer' | 'title'>('sheet');
  const [visibleRowsCount, setVisibleRowsCount] = useState<number>(50);
  const [minRating, setMinRating] = useState<number>(0);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pastedRowsText, setPastedRowsText] = useState('');

  // Multi-Sheet Switcher (#4)
  const [saveProfileOpen, setSaveProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState('');

  // Cross-Tab Mashup (#5)
  const [mashupMode, setMashupMode] = useState(false);
  const [mashupTabs, setMashupTabs] = useState<string[]>([]);

  useEffect(() => {
    setUrlInput(sheetUrl);
  }, [sheetUrl]);

  const safeSheetHref = useMemo(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) return null;
    try {
      const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
      if (u.protocol === 'https:' && u.hostname === 'docs.google.com') {
        return u.toString();
      }
    } catch {
      // ignore invalid URL
    }
    return null;
  }, [urlInput]);

  // Add Song form state
  const [ytUrl, setYtUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songGenre, setSongGenre] = useState('Indie / Alt');
  const [songMood, setSongMood] = useState('Chill');
  const [songNotes, setSongNotes] = useState('');
  const [songFav, setSongFav] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);

  const previewVideoId = useMemo(() => extractYouTubeVideoId(ytUrl), [ytUrl]);

  const allAvailableTags = useMemo(() => {
    const tagSet = new Set<string>(QUICK_TAGS);
    for (const tags of Object.values(trackTags)) {
      for (const t of tags) tagSet.add(t);
    }
    return Array.from(tagSet);
  }, [trackTags]);

  // Spreadsheet KPI metrics
  const stats = useMemo(() => {
    const visibleSource = youtubeTracks.filter((t) => !hiddenTrackIds.includes(t.id));
    const uniqueArtists = new Set(visibleSource.map((t) => t.artistName.toLowerCase())).size;
    const favorites = visibleSource.filter((t) => likedTrackIds.includes(t.id)).length;
    const genreCounts: Record<string, number> = {};
    for (const g of SHEET_GENRE_BUCKETS) genreCounts[g] = 0;

    const allGenreCounts: Record<string, number> = {};
    for (const t of visibleSource) {
      allGenreCounts[t.genre] = (allGenreCounts[t.genre] || 0) + 1;
      if (t.genre in genreCounts) {
        genreCounts[t.genre] += 1;
      }
    }
    const topGenreEntry = Object.entries(allGenreCounts).sort((a, b) => b[1] - a[1])[0];

    const tabCounts: Record<string, number> = {};
    for (const t of visibleSource) {
      if (t.sheetTab) {
        tabCounts[t.sheetTab] = (tabCounts[t.sheetTab] || 0) + 1;
      }
    }

    return {
      totalSongs: visibleSource.length,
      uniqueArtists,
      favorites,
      topGenre: topGenreEntry ? topGenreEntry[0] : '—',
      genreCounts,
      tabCounts,
    };
  }, [hiddenTrackIds, likedTrackIds, youtubeTracks]);

  const filteredTracks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = youtubeTracks.filter((t) => {
      if (hiddenTrackIds.includes(t.id)) return false;
      const matchesTab = selectedTab === 'All' || t.sheetTab === selectedTab;
      const matchesGenre = selectedGenre === 'All' || t.genre === selectedGenre;
      const rating = trackRatings[t.id] ?? 0;
      const matchesRating = minRating === 0 || rating >= minRating;
      const tags = trackTags[t.id] ?? [];
      const matchesTag = selectedTag === 'All' || tags.includes(selectedTag);
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.artistName.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q) ||
        (t.language ?? '').toLowerCase().includes(q) ||
        (t.sheetTab ?? '').toLowerCase().includes(q) ||
        (t.notes ?? '').toLowerCase().includes(q) ||
        (t.heroes ?? []).some((h) => h.toLowerCase().includes(q)) ||
        (t.heroines ?? []).some((h) => h.toLowerCase().includes(q)) ||
        (t.musicDirectors ?? []).some((d) => d.toLowerCase().includes(q)) ||
        (t.singers ?? []).some((s) => s.toLowerCase().includes(q)) ||
        tags.some((tag) => tag.toLowerCase().includes(q));
      return matchesTab && matchesGenre && matchesRating && matchesTag && matchesQuery;
    });

    if (sortBy === 'sheet') return list;
    const primaryVal = (arr: string[] | undefined, fallback = 'zzz') =>
      arr && arr.length > 0 ? arr[0].toLowerCase() : fallback;

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'hero':
          return primaryVal(a.heroes).localeCompare(primaryVal(b.heroes)) || a.title.localeCompare(b.title);
        case 'heroine':
          return primaryVal(a.heroines).localeCompare(primaryVal(b.heroines)) || a.title.localeCompare(b.title);
        case 'director':
          return (
            primaryVal(a.musicDirectors).localeCompare(primaryVal(b.musicDirectors)) ||
            a.title.localeCompare(b.title)
          );
        case 'singer':
          return (
            primaryVal(a.singers, a.artistName.toLowerCase()).localeCompare(
              primaryVal(b.singers, b.artistName.toLowerCase())
            ) || a.title.localeCompare(b.title)
          );
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });
  }, [
    hiddenTrackIds,
    minRating,
    searchTerm,
    selectedGenre,
    selectedTab,
    selectedTag,
    sortBy,
    trackRatings,
    trackTags,
    youtubeTracks,
  ]);

  useEffect(() => {
    setVisibleRowsCount(50);
  }, [selectedTab, selectedGenre, minRating, selectedTag, searchTerm, sortBy]);

  const toggleMashupTab = (tabName: string) => {
    setMashupTabs((prev) =>
      prev.includes(tabName) ? prev.filter((t) => t !== tabName) : [...prev, tabName]
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      importFromCsvText(text, file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const csv = exportLokaCsv(youtubeTracks, likedTrackIds);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'LokaMusic_Personal_YouTube_Library.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported LokaMusic CSV spreadsheet');
  };

  const handleAutoFillYouTube = async () => {
    const id = extractYouTubeVideoId(ytUrl);
    if (!id) {
      showToast('Paste a valid YouTube URL or 11-character Video ID first');
      return;
    }
    setFetchingMeta(true);
    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(
          `https://www.youtube.com/watch?v=${id}`
        )}&format=json`
      );
      if (res.ok) {
        const data = (await res.json()) as { title?: string; author_name?: string };
        if (data.title && !songTitle) setSongTitle(data.title);
        if (data.author_name && !songArtist) setSongArtist(data.author_name);
        showToast('Filled title and artist from YouTube');
      } else {
        showToast('Could not auto-fetch metadata — enter title manually');
      }
    } catch {
      showToast('Could not auto-fetch metadata — enter title manually');
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeVideoId(ytUrl);
    if (!id) {
      showToast('Please enter a valid YouTube URL or 11-character Video ID');
      return;
    }
    const created = addYouTubeTrack({
      title: songTitle.trim() || `YouTube Track (${id})`,
      artist: songArtist.trim() || 'YouTube Artist',
      genre: songGenre,
      mood: songMood,
      youtubeUrl: ytUrl.trim(),
      notes: songNotes.trim(),
      favorite: songFav,
    });
    setYtUrl('');
    setSongTitle('');
    setSongArtist('');
    setSongNotes('');
    setSongFav(false);
    setAddModalOpen(false);
    playTrack(created.id, [created.id, ...youtubeTracks.map((t) => t.id)]);
  };

  const handleSaveSheetProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim() || !urlInput.trim()) return;
    saveSheetProfile(profileName.trim(), urlInput.trim());
    setProfileName('');
    setSaveProfileOpen(false);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-caption text-[13px] font-medium text-brand-primary uppercase tracking-widest">
            Personal YouTube Library
          </span>
          <h1 className="font-headline text-[28px] lg:text-[34px] font-bold tracking-tight text-text-primary">
            LokaMusic YouTube Sheet
          </h1>
          <p className="font-body text-[15px] text-text-secondary">
            Switch between multiple Google Sheets, blend cross-tab mashups, and organize tracks with stars &amp; tags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="px-5 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>Add YouTube Song</span>
          </button>
          {filteredTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playList(filteredTracks.map((t) => t.id), false)}
              className="px-5 py-2.5 rounded-full bg-elevated/80 border border-white/10 hover:bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="play_arrow" filled className="text-[20px]" />
              <span>Play Filtered ({filteredTracks.length})</span>
            </button>
          )}
        </div>
      </header>

      {/* Spreadsheet KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">Total Songs</span>
          <span className="font-headline text-[28px] font-bold text-brand-primary tabular-nums truncate">
            {stats.totalSongs}
          </span>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">
            Unique Artists
          </span>
          <span className="font-headline text-[28px] font-bold text-text-primary tabular-nums truncate">
            {stats.uniqueArtists}
          </span>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">Favorites</span>
          <span className="font-headline text-[28px] font-bold text-text-primary tabular-nums truncate">
            {stats.favorites}
          </span>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-5 flex flex-col gap-1">
          <span className="font-caption text-[13px] text-text-secondary truncate">Top Genre</span>
          <span
            title={stats.topGenre}
            className="font-headline text-[24px] sm:text-[28px] font-bold text-text-primary truncate"
          >
            {stats.topGenre}
          </span>
        </div>
      </section>

      {/* Google Sheets Link, Multi-Sheet Switcher (#4) & Cross-Tab Mashup (#5) */}
      <section className="rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Google Sheet &amp; Multi-Sheet Switcher
            </h2>
            <p className="font-caption text-[13px] text-text-secondary">
              No API key required. Save multiple sheets (Gym, Telugu, Focus, Party) and switch libraries in one tap.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
            {safeSheetHref && (
              <a
                href={safeSheetHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MaterialIcon name="open_in_new" className="text-[17px]" />
                <span>Open Sheet</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setSaveProfileOpen((v) => !v)}
              className="px-3.5 py-2 rounded-full bg-surface/80 border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="bookmark_add" className="text-[17px] text-brand-primary" />
              <span>Save Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setPasteModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="content_paste" className="text-[17px]" />
              <span>Paste Rows</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="upload_file" className="text-[17px]" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-full bg-surface/80 border border-white/10 hover:bg-surface text-text-primary font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <MaterialIcon name="download" className="text-[17px]" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Saved Sheet Profiles Bar (#4) */}
        {(savedSheets.length > 0 || saveProfileOpen) && (
          <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-surface/70 border border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-caption text-[12px] uppercase tracking-wider text-text-secondary inline-flex items-center gap-1 mr-1">
                <MaterialIcon name="table_chart" className="text-[15px] text-brand-primary" />
                Saved Sheets ({savedSheets.length}):
              </span>
              {savedSheets.map((profile) => {
                const isActive = profile.url.trim() === sheetUrl.trim();
                return (
                  <div
                    key={profile.id}
                    className={`inline-flex items-center rounded-full border transition-colors ${
                      isActive
                        ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                        : 'bg-elevated/80 border-white/10 text-text-primary'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isSyncingSheet}
                      onClick={() => {
                        setSelectedTab('All');
                        void switchSavedSheet(profile.id);
                      }}
                      className="pl-3.5 pr-2 py-1.5 font-label text-[12px] font-semibold inline-flex items-center gap-1.5 max-w-[200px]"
                    >
                      <span className="truncate">{profile.name}</span>
                      {profile.trackCount > 0 && (
                        <span className="opacity-75 shrink-0">· {profile.trackCount}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedSheet(profile.id)}
                      aria-label={`Remove ${profile.name}`}
                      className="pr-2.5 pl-1 py-1.5 text-text-secondary hover:text-error transition-colors"
                    >
                      <MaterialIcon name="close" className="text-[14px]" />
                    </button>
                  </div>
                );
              })}
            </div>

            {saveProfileOpen && (
              <form
                onSubmit={handleSaveSheetProfile}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10"
              >
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Profile name (e.g. Telugu Gym Mix, Chill Lo-Fi)"
                  className="flex-1 rounded-full bg-elevated border border-white/10 px-4 py-2 text-[13px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[13px] font-semibold whitespace-nowrap"
                >
                  Save Current URL
                </button>
              </form>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = urlInput.trim();
            setSheetUrl(trimmed);
            setSelectedTab('All');
            void syncFromSheetUrl(trimmed);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/.../edit?usp=sharing"
            aria-label="Google Sheets URL or CSV URL"
            className="flex-1 rounded-full bg-surface/90 border border-white/10 px-5 py-3 text-[14px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none min-h-[44px]"
          />
          <button
            type="submit"
            disabled={isSyncingSheet}
            className="px-6 py-3 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="sync" className="text-[18px]" />
            <span>{isSyncingSheet ? 'Loading All Sheets...' : 'Sync All Sheets'}</span>
          </button>
        </form>

        {syncError && (
          <p className="font-caption text-[13px] text-warning break-words">{syncError}</p>
        )}

        {lastSyncInfo && !syncError && (
          <p className="font-caption text-[13px] text-text-secondary break-words">
            {lastSyncInfo.isTemplateEmpty
              ? `Scanned ${lastSyncInfo.sourceLabel}${lastSyncInfo.tabCount && lastSyncInfo.tabCount > 1 ? ` (${lastSyncInfo.tabCount} sheets)` : ''} at ${lastSyncInfo.syncedAt} — 0 song rows found yet.`
              : `Loaded ${lastSyncInfo.tracksImported} song${lastSyncInfo.tracksImported === 1 ? '' : 's'}${lastSyncInfo.tabCount && lastSyncInfo.tabCount > 1 ? ` from ${lastSyncInfo.tabCount} sheets in` : ' from'} ${lastSyncInfo.sourceLabel} at ${lastSyncInfo.syncedAt}.`}
          </p>
        )}

        {/* Sheet Tabs + Cross-Tab Mashup Queue (#5) */}
        {sheetTabs.length > 0 && (
          <div className="flex flex-col gap-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-caption text-[12px] uppercase tracking-wider text-text-secondary mr-1">
                  Sheets ({sheetTabs.length}):
                </span>
                {!mashupMode && (
                  <button
                    type="button"
                    onClick={() => setSelectedTab('All')}
                    className={`px-3.5 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      selectedTab === 'All'
                        ? 'bg-brand-primary text-on-brand-primary'
                        : 'bg-surface/80 border border-white/10 text-text-primary hover:bg-surface'
                    }`}
                  >
                    All Sheets · {stats.totalSongs}
                  </button>
                )}
                {sheetTabs.map((tab) => {
                  const isMashupChecked = mashupTabs.includes(tab.name);
                  const isActiveTab = !mashupMode && selectedTab === tab.name;
                  const liveCount = stats.tabCounts[tab.name] ?? tab.songCount;
                  return (
                    <button
                      key={tab.gid}
                      type="button"
                      onClick={() =>
                        mashupMode ? toggleMashupTab(tab.name) : setSelectedTab(tab.name)
                      }
                      title={`${tab.name} · ${liveCount}`}
                      className={`max-w-[220px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors ${
                        mashupMode
                          ? isMashupChecked
                            ? 'bg-brand-primary text-on-brand-primary'
                            : 'bg-surface/80 border border-dashed border-white/25 text-text-secondary hover:text-text-primary'
                          : isActiveTab
                          ? 'bg-brand-primary text-on-brand-primary'
                          : 'bg-surface/80 border border-white/10 text-text-primary hover:bg-surface'
                      }`}
                    >
                      {mashupMode && (
                        <MaterialIcon
                          name={isMashupChecked ? 'check_box' : 'check_box_outline_blank'}
                          className="text-[15px] shrink-0"
                        />
                      )}
                      <span className="truncate">{tab.name}</span>
                      <span className="shrink-0">· {liveCount}</span>
                    </button>
                  );
                })}
              </div>

              {sheetTabs.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMashupMode((prev) => {
                        const next = !prev;
                        if (next && mashupTabs.length === 0) {
                          setMashupTabs(sheetTabs.slice(0, 2).map((t) => t.name));
                        }
                        return next;
                      });
                    }}
                    className={`px-3.5 py-1.5 rounded-full font-label text-[12px] font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                      mashupMode
                        ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                        : 'bg-surface/80 border-white/10 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <MaterialIcon name="blender" className="text-[16px]" />
                    <span>{mashupMode ? 'Done Blending' : 'Mashup Tabs'}</span>
                  </button>

                  {mashupMode && (
                    <button
                      type="button"
                      disabled={mashupTabs.length < 2}
                      onClick={() => playTabMashup(mashupTabs)}
                      className="px-4 py-1.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                    >
                      <MaterialIcon name="shuffle" className="text-[16px]" />
                      <span>Play Blended Mashup ({mashupTabs.length})</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Genre, Rating & Custom Tag Filters (#22) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedGenre('All')}
              className={`px-4 py-2 rounded-full font-label text-[13px] font-semibold min-h-[40px] transition-colors whitespace-nowrap ${
                selectedGenre === 'All'
                  ? 'bg-brand-primary text-on-brand-primary'
                  : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
              }`}
            >
              All · {stats.totalSongs}
            </button>
            {SHEET_GENRE_BUCKETS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGenre(g)}
                title={`${g} · ${stats.genreCounts[g] ?? 0}`}
                className={`max-w-[220px] inline-flex items-center px-4 py-2 rounded-full font-label text-[13px] font-semibold min-h-[40px] transition-colors ${
                  selectedGenre === g
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                <span className="truncate">{g}</span>
                <span className="shrink-0 ml-1">· {stats.genreCounts[g] ?? 0}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="Sort library rows"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'sheet' | 'hero' | 'heroine' | 'director' | 'singer' | 'title'
                )
              }
              className="rounded-full bg-surface/80 border border-white/10 px-3.5 py-2 text-[13px] font-medium text-text-primary focus:border-brand-primary focus:outline-none min-h-[40px]"
            >
              <option value="sheet">Sort: Sheet Order</option>
              <option value="hero">Sort: Hero (A–Z)</option>
              <option value="heroine">Sort: Heroine (A–Z)</option>
              <option value="director">Sort: Music Director (A–Z)</option>
              <option value="singer">Sort: Singer (A–Z)</option>
              <option value="title">Sort: Title (A–Z)</option>
            </select>

            <div className="relative flex-1 sm:w-64">
              <MaterialIcon
                name="search"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary text-[18px] pointer-events-none"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter hero, heroine, director, song..."
                aria-label="Filter YouTube songs"
                className="w-full rounded-full bg-surface/80 border border-white/10 pl-10 pr-4 py-2 text-[14px] text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none min-h-[40px]"
              />
            </div>
          </div>
        </div>

        {/* Rating & Personal Tag Filter Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-caption text-[12px] uppercase tracking-wider text-text-secondary mr-1">
            Rating:
          </span>
          {[
            { label: 'Any', value: 0 },
            { label: '4★+', value: 4 },
            { label: '5★ Only', value: 5 },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setMinRating(opt.value)}
              className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                minRating === opt.value
                  ? 'bg-amber-400/20 border border-amber-400/60 text-amber-300'
                  : 'bg-surface/80 border border-white/10 text-text-secondary hover:text-text-primary'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <span className="font-caption text-[12px] uppercase tracking-wider text-text-secondary ml-2 mr-1">
            Tags:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTag('All')}
            className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
              selectedTag === 'All'
                ? 'bg-brand-primary/20 border border-brand-primary/50 text-brand-primary'
                : 'bg-surface/80 border border-white/10 text-text-secondary hover:text-text-primary'
            }`}
          >
            All Tags
          </button>
          {allAvailableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? 'All' : tag)}
              className={`px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                selectedTag === tag
                  ? 'bg-brand-primary/20 border border-brand-primary/50 text-brand-primary'
                  : 'bg-surface/80 border border-white/10 text-text-secondary hover:text-text-primary'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </section>

      {/* YouTube Song Table */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 overflow-hidden">
        {filteredTracks.length === 0 ? (
          <div className="p-10 flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-brand-primary/15 text-brand-primary flex items-center justify-center">
              <MaterialIcon name="smart_display" filled className="text-[30px]" />
            </div>
            <h3 className="font-headline text-[20px] font-semibold text-text-primary">
              {youtubeTracks.length === 0
                ? 'Your Personal YouTube Library is ready'
                : 'No songs match these filters'}
            </h3>
            <p className="font-body text-[15px] text-text-secondary max-w-md">
              {youtubeTracks.length === 0
                ? 'Paste a YouTube link to start playing real YouTube tracks, or sync your Google Sheet.'
                : 'Try clearing your search, star rating, or tag filters.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              {(minRating > 0 || selectedTag !== 'All' || selectedGenre !== 'All' || searchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setMinRating(0);
                    setSelectedTag('All');
                    setSelectedGenre('All');
                    setSelectedTab('All');
                    setSearchTerm('');
                  }}
                  className="px-5 py-2.5 rounded-full bg-elevated border border-white/10 text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="px-6 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors"
              >
                <MaterialIcon name="add" className="text-[20px]" />
                <span>Add YouTube Song</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {filteredTracks.slice(0, visibleRowsCount).map((track, idx) => {
              const active = currentTrack.id === track.id;
              const isLiked = likedTrackIds.includes(track.id);
              const rating = trackRatings[track.id] ?? 0;
              const tags = trackTags[track.id] ?? [];
              return (
                <div
                  key={track.id}
                  className={`flex items-center justify-between gap-2 sm:gap-4 p-3 sm:p-4 transition-colors overflow-hidden ${
                    active ? 'bg-brand-primary/10' : 'hover:bg-elevated/50'
                  }`}
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        active
                          ? togglePlayPause()
                          : playTrack(
                              track.id,
                              filteredTracks.map((t) => t.id)
                            )
                      }
                      aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                      className="w-10 h-10 rounded-full bg-elevated hover:bg-brand-primary hover:text-on-brand-primary flex items-center justify-center shrink-0 transition-colors"
                    >
                      <MaterialIcon
                        name={active && isPlaying ? 'pause' : 'play_arrow'}
                        filled
                        className={`text-[20px] ${active ? 'text-brand-primary' : ''}`}
                      />
                    </button>

                    <ArtworkImg
                      src={track.coverUrl}
                      alt={track.title}
                      className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                    />

                    <div className="min-w-0 flex-1 overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          playTrack(
                            track.id,
                            filteredTracks.map((t) => t.id)
                          )
                        }
                        title={track.title}
                        className={`font-title text-[16px] font-semibold truncate block text-left w-full ${
                          active ? 'text-brand-primary' : 'text-text-primary hover:text-brand-primary'
                        }`}
                      >
                        {idx + 1}. {track.title}
                      </button>
                      <p
                        title={`${track.artistName} · ${track.genre}${track.sheetTab ? ` · ${track.sheetTab}` : ''}${track.moods[0] ? ` · ${track.moods[0]}` : ''}${track.notes ? ` · ${track.notes}` : ''}`}
                        className="font-caption text-[13px] text-text-secondary truncate"
                      >
                        {track.artistName} · {track.genre}
                        {track.sheetTab ? ` · ${track.sheetTab}` : ''}
                        {track.moods[0] ? ` · ${track.moods[0]}` : ''}
                      </p>
                      {(track.heroes?.length ||
                        track.heroines?.length ||
                        track.musicDirectors?.length) && (
                        <p className="font-caption text-[12px] text-text-secondary/80 truncate mt-0.5">
                          {[
                            track.heroes?.length ? `Hero: ${track.heroes.join(', ')}` : '',
                            track.heroines?.length ? `Heroine: ${track.heroines.join(', ')}` : '',
                            track.musicDirectors?.length
                              ? `Music: ${track.musicDirectors.join(', ')}`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {/* Quick inline star rating (#22) */}
                        <div className="inline-flex items-center">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setTrackRating(track.id, rating === star ? 0 : star)}
                              aria-label={`Rate ${track.title} ${star} stars`}
                              className={`p-0.5 transition-colors ${
                                star <= rating
                                  ? 'text-amber-400'
                                  : 'text-text-muted/40 hover:text-amber-300'
                              }`}
                            >
                              <MaterialIcon
                                name="star"
                                filled={star <= rating}
                                className="text-[14px]"
                              />
                            </button>
                          ))}
                        </div>
                        {tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTrackTag(track.id, tag)}
                            title={`Remove #${tag}`}
                            className="px-2 py-0.5 rounded-full bg-brand-primary/15 border border-brand-primary/30 font-caption text-[11px] font-semibold text-brand-primary hover:bg-brand-primary/25"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => playNext(track.id)}
                      aria-label={`Play ${track.title} next`}
                      title="Play Next"
                      className="hidden sm:inline-flex p-2 text-text-secondary hover:text-text-primary rounded-full"
                    >
                      <MaterialIcon name="queue_play_next" className="text-[19px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => addToQueue(track.id)}
                      aria-label={`Add ${track.title} to queue`}
                      title="Add to Queue"
                      className="p-2 text-text-secondary hover:text-text-primary rounded-full"
                    >
                      <MaterialIcon name="playlist_add" className="text-[20px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLikeTrack(track.id)}
                      aria-label={isLiked ? `Unfavorite ${track.title}` : `Favorite ${track.title}`}
                      className={`p-2 rounded-full transition-colors ${
                        isLiked ? 'text-brand-primary' : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <MaterialIcon name="favorite" filled={isLiked} className="text-[20px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHideTrack(track.id)}
                      aria-label={`Hide ${track.title}`}
                      title="Not Interested (Hide)"
                      className="hidden sm:inline-flex p-2 text-text-secondary hover:text-warning rounded-full transition-colors"
                    >
                      <MaterialIcon name="visibility_off" className="text-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeYouTubeTrack(track.id)}
                      aria-label={`Remove ${track.title}`}
                      className="p-2 text-text-secondary hover:text-error rounded-full transition-colors"
                    >
                      <MaterialIcon name="delete" className="text-[19px]" />
                    </button>
                  </div>
                </div>
              );
            })}
            {visibleRowsCount < filteredTracks.length && (
              <div className="p-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleRowsCount((prev) => prev + 50)}
                  className="px-6 py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 font-label text-[13px] font-semibold text-text-primary min-h-[44px] transition-colors"
                >
                  Show 50 more ({filteredTracks.length - visibleRowsCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Add YouTube Song Modal */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add YouTube song"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Add YouTube Song
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-label text-[13px] font-semibold text-text-secondary">
                YouTube URL or Video ID
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={ytUrl}
                  onChange={(e) => setYtUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or youtu.be/..."
                  className="flex-1 rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAutoFillYouTube()}
                  disabled={!previewVideoId || fetchingMeta}
                  className="px-4 py-2.5 rounded-xl bg-elevated border border-white/10 hover:border-brand-primary/50 text-brand-primary font-label text-[13px] font-semibold disabled:opacity-40 whitespace-nowrap"
                >
                  {fetchingMeta ? 'Fetching...' : 'Auto-Fill'}
                </button>
              </div>
              {previewVideoId && (
                <div className="mt-2 flex items-center gap-3 p-2.5 rounded-xl bg-elevated/60 border border-white/10">
                  <ArtworkImg
                    src={getYouTubeThumbnail(previewVideoId)}
                    alt="YouTube thumbnail preview"
                    className="w-16 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-caption text-[12px] text-success">Valid YouTube Video ID</p>
                    <p className="font-mono text-[13px] text-text-primary">{previewVideoId}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[13px] font-semibold text-text-secondary">
                  Song Title
                </span>
                <input
                  type="text"
                  required
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder="Song title"
                  className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[13px] font-semibold text-text-secondary">
                  Artist
                </span>
                <input
                  type="text"
                  required
                  value={songArtist}
                  onChange={(e) => setSongArtist(e.target.value)}
                  placeholder="Artist or channel"
                  className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[13px] font-semibold text-text-secondary">
                  Genre
                </span>
                <select
                  value={songGenre}
                  onChange={(e) => setSongGenre(e.target.value)}
                  className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                >
                  {YOUTUBE_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[13px] font-semibold text-text-secondary">
                  Mood
                </span>
                <select
                  value={songMood}
                  onChange={(e) => setSongMood(e.target.value)}
                  className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[13px] font-semibold text-text-secondary">
                Notes
              </span>
              <input
                type="text"
                value={songNotes}
                onChange={(e) => setSongNotes(e.target.value)}
                placeholder="Optional listening notes"
                className="rounded-xl bg-elevated border border-white/10 px-4 py-2.5 text-[14px] text-text-primary focus:border-brand-primary focus:outline-none"
              />
            </label>

            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={songFav}
                onChange={(e) => setSongFav(e.target.checked)}
                className="w-4 h-4 rounded accent-brand-primary"
              />
              <span className="font-label text-[14px] text-text-primary">
                Mark as Favorite
              </span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Add &amp; Play
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Paste Sheet Rows Modal */}
      {pasteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paste rows from Google Sheets"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setPasteModalOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pastedRowsText.trim()) return;
              const imported = importFromCsvText(pastedRowsText, 'Pasted Sheet Rows');
              if (imported > 0) {
                setPastedRowsText('');
                setPasteModalOpen(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                Paste Rows from Google Sheets
              </h2>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="font-caption text-[13px] text-text-secondary">
              Select your song rows (including the header row, or just rows containing YouTube links) in Google Sheets, press Ctrl+C / Cmd+C, and paste below.
            </p>
            <textarea
              rows={7}
              required
              value={pastedRowsText}
              onChange={(e) => setPastedRowsText(e.target.value)}
              placeholder="Song Title	Artist	Genre	Mood	YouTube URL..."
              className="w-full rounded-xl bg-elevated border border-white/10 p-3.5 text-[13px] font-mono text-text-primary placeholder:text-text-secondary focus:border-brand-primary focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-elevated text-text-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
              >
                Load Songs
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
