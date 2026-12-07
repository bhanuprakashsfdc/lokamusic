/**
 * Generates a tiny, valid 1-second silent WAV Blob URL in memory (zero network requests).
 * Used as an HTML5 <audio> session anchor so mobile browsers expose full OS Lock-Screen
 * and Bluetooth/AirPods MediaSession controls (Play/Pause/Next/Prev) even when playing
 * cross-origin YouTube IFrame audio.
 */
let cachedSilentWavUrl: string | null = null;

export function getSilentAudioBlobUrl(): string {
  if (cachedSilentWavUrl) return cachedSilentWavUrl;

  const sampleRate = 8000;
  const numChannels = 1;
  const bitsPerSample = 8;
  const numSamples = sampleRate; // 1 second
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  // 8-bit unsigned PCM silence is 128 (0x80)
  for (let i = 0; i < dataSize; i++) {
    view.setUint8(44 + i, 128);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  cachedSilentWavUrl = URL.createObjectURL(blob);
  return cachedSilentWavUrl;
}

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekTo: (timeSec: number) => void;
  onSeekOffset: (deltaSec: number) => void;
}

export function updateLockScreenMetadata(params: {
  title: string;
  artist: string;
  album: string;
  artworkUrl?: string;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (typeof window === 'undefined' || typeof MediaMetadata === 'undefined') return;

  try {
    const absoluteArt = params.artworkUrl
      ? new URL(params.artworkUrl, window.location.origin).href
      : undefined;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: params.title,
      artist: params.artist,
      album: params.album,
      artwork: absoluteArt
        ? [
            { src: absoluteArt, sizes: '96x96', type: 'image/jpeg' },
            { src: absoluteArt, sizes: '256x256', type: 'image/jpeg' },
            { src: absoluteArt, sizes: '512x512', type: 'image/jpeg' },
          ]
        : [],
    });
  } catch {
    // ignore unsupported artwork URLs or browser restrictions
  }
}

export function updateLockScreenPlaybackState(isPlaying: boolean): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  } catch {
    // ignore
  }
}

export function updateLockScreenPosition(params: {
  duration: number;
  position: number;
  playbackRate: number;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (typeof navigator.mediaSession.setPositionState !== 'function') return;

  const duration = Number.isFinite(params.duration) && params.duration > 0 ? params.duration : 0;
  if (duration <= 0) return;
  const position = Math.max(0, Math.min(duration, Number.isFinite(params.position) ? params.position : 0));
  const playbackRate =
    Number.isFinite(params.playbackRate) && params.playbackRate > 0 ? params.playbackRate : 1;

  try {
    navigator.mediaSession.setPositionState({
      duration,
      position,
      playbackRate,
    });
  } catch {
    // ignore browser position state errors
  }
}

export function registerLockScreenHandlers(handlers: MediaSessionHandlers): () => void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return () => undefined;
  }

  const ms = navigator.mediaSession;
  const safeSet = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // ignore unsupported action on specific browsers
    }
  };

  safeSet('play', () => handlers.onPlay());
  safeSet('pause', () => handlers.onPause());
  safeSet('nexttrack', () => handlers.onNext());
  safeSet('previoustrack', () => handlers.onPrev());
  safeSet('seekto', (details) => {
    if (typeof details.seekTime === 'number') {
      handlers.onSeekTo(details.seekTime);
    }
  });
  safeSet('seekbackward', (details) => {
    handlers.onSeekOffset(-(details.seekOffset ?? 10));
  });
  safeSet('seekforward', (details) => {
    handlers.onSeekOffset(details.seekOffset ?? 10);
  });

  return () => {
    safeSet('play', null);
    safeSet('pause', null);
    safeSet('nexttrack', null);
    safeSet('previoustrack', null);
    safeSet('seekto', null);
    safeSet('seekbackward', null);
    safeSet('seekforward', null);
  };
}
