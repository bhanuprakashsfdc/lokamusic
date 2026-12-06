import React, { useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { USER_PROFILE } from '../data/catalog';
import { AudioQuality, EqualizerPreset } from '../types/music';
import { MaterialIcon } from '../components/MaterialIcon';

const QUALITIES: AudioQuality[] = ['Lossless', 'High', 'Normal'];
const EQ_PRESETS: EqualizerPreset[] = ['Studio', 'Warm Bass', 'Acoustic', 'Vocal Boost'];

export const SettingsView: React.FC = () => {
  const {
    audioQuality,
    setAudioQuality,
    crossfadeEnabled,
    toggleCrossfade,
    eqPreset,
    setEqPreset,
    privateSession,
    togglePrivateSession,
    showToast,
  } = useLoka();

  const [planModalOpen, setPlanModalOpen] = useState(false);

  return (
    <div className="max-w-[960px] mx-auto w-full flex flex-col gap-8">
      <header>
        <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
          Settings
        </h1>
        <p className="font-body text-[15px] text-text-secondary">
          Audio quality, playback, equalizer, and account preferences.
        </p>
      </header>

      {/* Audio Quality */}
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3">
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
      </section>

      {/* Subscription & Account */}
      <section className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 p-6 flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          Subscription &amp; Privacy
        </h2>

        <div className="flex items-center justify-between gap-4 py-3 border-b border-border-subtle">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              LOKA Hi-Fi Individual
            </p>
            <p className="font-caption text-[13px] text-success">
              Active · Renews {USER_PROFILE.renewsOn}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlanModalOpen(true)}
            className="px-4 py-2 rounded-full bg-elevated border border-white/10 hover:bg-elevated/80 text-text-primary font-label text-[14px] font-semibold min-h-[44px] whitespace-nowrap"
          >
            Manage Plan
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <p className="font-title text-[16px] font-semibold text-text-primary">
              Private Listening Session
            </p>
            <p className="font-caption text-[13px] text-text-secondary">
              Hide your current activity from followers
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

      {planModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Subscription details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setPlanModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[20px] font-semibold text-text-primary">
                LOKA Hi-Fi Individual
              </h3>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="font-body text-[15px] text-text-secondary">
              You are enjoying 24-bit / 192 kHz Lossless FLAC audio, Spatial Audio mixes, and
              unlimited offline downloads. Next renewal on {USER_PROFILE.renewsOn}.
            </p>
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="w-full py-3 rounded-full bg-brand-primary text-on-brand-primary font-label text-[14px] font-semibold min-h-[44px]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
