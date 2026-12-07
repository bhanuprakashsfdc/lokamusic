import React, { useMemo, useRef } from 'react';
import { useLoka } from '../context/LokaContext';
import { AudioQuality, EqualizerPreset } from '../types/music';
import { LOKA_THEMES } from '../utils/clientFeatures';
import { ArtworkImg } from '../components/ArtworkImg';
import { MaterialIcon } from '../components/MaterialIcon';
import { PWAInstallButton } from '../components/PWAInstallButton';

const QUALITIES: AudioQuality[] = ['Lossless', 'High', 'Normal'];
const EQ_PRESETS: EqualizerPreset[] = ['Studio', 'Warm Bass', 'Acoustic', 'Vocal Boost'];

export const SettingsView: React.FC = () => {
  const {
    allTracks,
    themeId,
    setThemeId,
    ambilightEnabled,
    toggleAmbilight,
    audioQuality,
    setAudioQuality,
    crossfadeEnabled,
    toggleCrossfade,
    eqPreset,
    setEqPreset,
    privateSession,
    togglePrivateSession,
    hiddenTrackIds,
    toggleHideTrack,
    likedTrackIds,
    playlists,
    savedSheets,
    exportVaultJson,
    importVaultJson,
    showToast,
  } = useLoka();

  const vaultFileRef = useRef<HTMLInputElement | null>(null);

  const hiddenTracks = useMemo(() => {
    const map = new Map(allTracks.map((t) => [t.id, t]));
    return hiddenTrackIds
      .map((id) => map.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [allTracks, hiddenTrackIds]);

  const handleDownloadVault = () => {
    const json = exportVaultJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `loka-music-vault-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded LOKA local vault backup (.json)');
  };

  const handleUploadVault = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      importVaultJson(text);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUnhideAll = () => {
    for (const id of hiddenTrackIds) {
      toggleHideTrack(id);
    }
    showToast('Restored all hidden tracks');
  };

  return (
    <div className="max-w-[960px] mx-auto w-full flex flex-col gap-8">
      <header>
        <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
          Settings, Themes &amp; Local Vault
        </h1>
        <p className="font-body text-[15px] text-text-secondary">
          Customize studio themes, back up or restore your device vault, manage hidden tracks, and install LOKA as a PWA.
        </p>
      </header>

      {/* Studio Theme & Accent Picker (#24) */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Studio Theme &amp; Ambilight
            </h2>
            <p className="font-caption text-[13px] text-text-secondary">
              Instant color palettes persisted locally on your device.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {LOKA_THEMES.map((theme) => {
            const active = themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setThemeId(theme.id)}
                className={`rounded-2xl p-4 border text-left transition-all flex items-center justify-between gap-3 ${
                  active
                    ? 'border-brand-primary bg-brand-primary/10 ring-1 ring-brand-primary/40'
                    : 'border-white/10 bg-elevated/60 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl border border-white/15 flex items-center justify-center shrink-0 relative overflow-hidden"
                    style={{ backgroundColor: theme.canvas }}
                  >
                    <span
                      className="w-6 h-6 rounded-full shadow-md"
                      style={{ backgroundColor: theme.brandPrimary }}
                    />
                    <span
                      className="absolute bottom-0 inset-x-0 h-2.5"
                      style={{ backgroundColor: theme.surface }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-text-primary truncate">
                      {theme.name}
                    </p>
                    <p className="font-caption text-[12px] text-text-secondary truncate">
                      {theme.subtitle}
                    </p>
                  </div>
                </div>
                {active && (
                  <span className="w-7 h-7 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center shrink-0">
                    <MaterialIcon name="check" className="text-[16px]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-border-subtle">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Now Playing Ambilight Glow
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              Dynamic artwork-inspired cinema aura behind full-screen playback
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={ambilightEnabled}
            aria-label="Toggle Ambilight glow"
            onClick={toggleAmbilight}
            className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 ${
              ambilightEnabled
                ? 'bg-brand-primary justify-end'
                : 'bg-elevated border border-white/10 justify-start'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full ${
                ambilightEnabled ? 'bg-on-brand-primary' : 'bg-text-secondary'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Backup & Restore JSON Vault (#27) */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Backup &amp; Restore JSON Vault
          </h2>
          <p className="font-caption text-[13px] text-text-secondary">
            Zero-login portability: export your likes ({likedTrackIds.length}), custom playlists ({playlists.filter((p) => p.isUserCreated).length}), saved sheets ({savedSheets.length}), star ratings, tags, Wrapped stats, and theme to a single `.json` file to move between phone and laptop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={vaultFileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleUploadVault}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleDownloadVault}
            className="px-5 py-2.5 rounded-full bg-brand-primary hover:bg-brand-hover text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="download" className="text-[19px]" />
            <span>Download Vault Backup (.json)</span>
          </button>
          <button
            type="button"
            onClick={() => vaultFileRef.current?.click()}
            className="px-5 py-2.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[14px] font-semibold min-h-[44px] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MaterialIcon name="upload_file" className="text-[19px] text-brand-primary" />
            <span>Restore from JSON File</span>
          </button>
        </div>
      </section>

      {/* Installable Offline App (PWA #28) */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Install LOKA App (PWA)
          </h2>
          <p className="font-caption text-[13px] text-text-secondary">
            Add LOKA to your Home Screen or Desktop for a full-screen standalone player with offline app caching.
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton />
        </div>
      </section>

      {/* Hidden / "Not Interested" Songs Manager (#23) */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Hidden / &ldquo;Not Interested&rdquo; Songs ({hiddenTrackIds.length})
            </h2>
            <p className="font-caption text-[13px] text-text-secondary">
              Hidden tracks are automatically skipped in queues, radios, and Surprise Me shuffles.
            </p>
          </div>
          {hiddenTrackIds.length > 1 && (
            <button
              type="button"
              onClick={handleUnhideAll}
              className="px-4 py-2 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-text-primary font-label text-[13px] font-semibold whitespace-nowrap"
            >
              Unhide All
            </button>
          )}
        </div>

        {hiddenTracks.length === 0 ? (
          <p className="font-caption text-[13px] text-text-muted py-2">
            No hidden songs right now. Tap the eye-off icon on any track to skip it automatically.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border-subtle">
            {hiddenTracks.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <ArtworkImg
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/10 opacity-70"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-title text-[14px] font-semibold text-text-primary truncate">
                      {track.title}
                    </p>
                    <p className="font-caption text-[12px] text-text-secondary truncate">
                      {track.artistName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleHideTrack(track.id)}
                  className="px-3.5 py-1.5 rounded-full bg-elevated border border-white/10 hover:border-brand-primary/50 text-brand-primary font-label text-[12px] font-semibold whitespace-nowrap shrink-0"
                >
                  Unhide
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Audio Quality & Playback */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          Audio Quality &amp; Playback
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 border-b border-border-subtle">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Streaming Quality (Wi-Fi)
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              {audioQuality === 'Lossless'
                ? 'Lossless FLAC up to 24-bit / 192 kHz'
                : audioQuality === 'High'
                ? '320 kbps AAC Master'
                : '160 kbps Data Saver'}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-elevated border border-white/10">
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setAudioQuality(q);
                  showToast(`Streaming quality set to ${q}`);
                }}
                className={`px-3.5 py-1.5 rounded-full font-label text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  audioQuality === q
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-3 border-b border-border-subtle">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Crossfade Tracks
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              Smoothly blend between songs (6 seconds)
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={crossfadeEnabled}
            aria-label="Toggle crossfade"
            onClick={toggleCrossfade}
            className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 ${
              crossfadeEnabled
                ? 'bg-brand-primary justify-end'
                : 'bg-elevated border border-white/10 justify-start'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full ${
                crossfadeEnabled ? 'bg-on-brand-primary' : 'bg-text-secondary'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 border-b border-border-subtle">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Equalizer Preset
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              {eqPreset === 'Studio'
                ? 'Balanced Studio Reference'
                : eqPreset === 'Warm Bass'
                ? 'Deep Sub-Bass & Warm Low-End'
                : eqPreset === 'Acoustic'
                ? 'Crisp Strings & Natural Air'
                : 'Forward Vocals & Clear Midrange'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {EQ_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setEqPreset(preset)}
                className={`px-3.5 py-2 rounded-full font-label text-[13px] font-semibold border transition-colors whitespace-nowrap ${
                  eqPreset === preset
                    ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                    : 'bg-elevated border-white/10 text-text-primary hover:bg-elevated/80'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-3">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Private Listening Session
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              Pause recording plays into your local LOKA Wrapped stats
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={privateSession}
            aria-label="Toggle private session"
            onClick={togglePrivateSession}
            className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors shrink-0 ${
              privateSession
                ? 'bg-brand-primary justify-end'
                : 'bg-elevated border border-white/10 justify-start'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full ${
                privateSession ? 'bg-on-brand-primary' : 'bg-text-secondary'
              }`}
            />
          </button>
        </div>
      </section>
    </div>
  );
};
