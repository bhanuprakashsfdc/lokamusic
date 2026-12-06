import React, { useEffect, useRef } from 'react';
import { useLoka } from '../context/LokaContext';

interface YTPlayer {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayer }) => void;
        onStateChange?: (event: { data: number; target: YTPlayer }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayer;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    const existingCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (existingCallback) existingCallback();
      if (window.YT) resolve(window.YT);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

/**
 * Hidden YouTube IFrame API player that handles real playback whenever
 * the currently selected track has a `youtubeVideoId`.
 */
export const YouTubeAudioBridge: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    volume,
    playbackSpeed,
    externalSeekRequest,
    clearExternalSeekRequest,
    syncYouTubeTime,
    handleYouTubeEnded,
    showToast,
  } = useLoka();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const volumeRef = useRef(volume);
  const speedRef = useRef(playbackSpeed);
  const onEndedRef = useRef(handleYouTubeEnded);

  isPlayingRef.current = isPlaying;
  volumeRef.current = volume;
  speedRef.current = playbackSpeed;
  onEndedRef.current = handleYouTubeEnded;

  const videoId = currentTrack.youtubeVideoId ?? null;

  // Initialize player on first YouTube track
  useEffect(() => {
    if (!videoId || playerRef.current || !containerRef.current) return;

    let cancelled = false;
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || playerRef.current) return;
        const hostEl = document.createElement('div');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(hostEl);

        playerRef.current = new YT.Player(hostEl, {
          height: '200',
          width: '200',
          videoId,
          playerVars: {
            autoplay: isPlayingRef.current ? 1 : 0,
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: (e) => {
              readyRef.current = true;
              loadedVideoIdRef.current = videoId;
              e.target.setVolume(Math.round(volumeRef.current * 100));
              try {
                e.target.setPlaybackRate(speedRef.current);
              } catch {
                // ignore unsupported rate
              }
              if (isPlayingRef.current) {
                e.target.playVideo();
              }
            },
            onStateChange: (e) => {
              // 0 === ENDED
              if (e.data === 0) {
                onEndedRef.current();
              }
            },
            onError: () => {
              showToast('This YouTube video cannot be embedded — try opening it on YouTube.');
            },
          },
        });
      })
      .catch(() => {
        // ignore load error
      });

    return () => {
      cancelled = true;
    };
  }, [showToast, videoId]);

  // Switch videos or stop when leaving a YouTube track
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;

    if (!videoId) {
      player.pauseVideo();
      loadedVideoIdRef.current = null;
      return;
    }

    if (loadedVideoIdRef.current !== videoId) {
      loadedVideoIdRef.current = videoId;
      if (isPlaying) {
        player.loadVideoById(videoId, 0);
      } else {
        player.cueVideoById(videoId, 0);
      }
      return;
    }

    if (isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [isPlaying, videoId]);

  // Volume sync
  useEffect(() => {
    if (playerRef.current && readyRef.current) {
      playerRef.current.setVolume(Math.round(volume * 100));
    }
  }, [volume]);

  // Speed sync
  useEffect(() => {
    if (playerRef.current && readyRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackSpeed);
      } catch {
        // ignore
      }
    }
  }, [playbackSpeed]);

  // Seek sync
  useEffect(() => {
    if (externalSeekRequest === null) return;
    if (videoId && playerRef.current && readyRef.current) {
      playerRef.current.seekTo(externalSeekRequest, true);
    }
    clearExternalSeekRequest();
  }, [clearExternalSeekRequest, externalSeekRequest, videoId]);

  // Poll YouTube player progress while playing
  useEffect(() => {
    if (!videoId || !isPlaying) return;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      try {
        const cur = player.getCurrentTime();
        const dur = player.getDuration();
        if (typeof cur === 'number' && !Number.isNaN(cur)) {
          syncYouTubeTime(cur, typeof dur === 'number' && dur > 0 ? dur : undefined);
        }
      } catch {
        // ignore transient iframe error
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isPlaying, syncYouTubeTime, videoId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed -left-[9999px] -top-[9999px] w-[200px] h-[200px] overflow-hidden opacity-0 pointer-events-none"
    >
      <div ref={containerRef} />
    </div>
  );
};
