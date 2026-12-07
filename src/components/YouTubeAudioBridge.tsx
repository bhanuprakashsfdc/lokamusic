import React, { useEffect, useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { PIP_VIDEO_SLOT_ID } from './FloatingPipVideo';
import {
  getSilentAudioBlobUrl,
  registerLockScreenHandlers,
  updateLockScreenMetadata,
  updateLockScreenPlaybackState,
  updateLockScreenPosition,
} from '../utils/mediaSessionKeepAlive';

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
  getPlayerState?: () => number;
  getIframe?: () => HTMLIFrameElement;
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
        onError?: (event: { data: number; target: YTPlayer }) => void;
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

export const VIDEO_STAGE_SLOT_ID = 'loka-video-stage-slot';

interface StageRect {
  left: number;
  top: number;
  width: number;
  height: number;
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

const MAX_CONSECUTIVE_SKIPS = 8;

function getYouTubeErrorReason(code?: number): string {
  switch (code) {
    case 100:
      return 'video removed or private';
    case 101:
    case 150:
    case 153:
      return 'region or embed restricted';
    case 2:
      return 'invalid video link';
    case 5:
      return 'not playable in browser';
    default:
      return 'video unavailable';
  }
}

/**
 * Persistent YouTube + Direct Audio + Lock-Screen MediaSession bridge.
 * - Stays hidden off-screen for uninterrupted background audio on browse pages & Gym Lock mode.
 * - Seamlessly docks over `#loka-video-stage-slot` in NowPlayingView (fullscreen)
 *   without ever unmounting or reloading the iframe.
 * - Anchors an HTML5 audio session + navigator.mediaSession so phone lock screens
 *   and Bluetooth/gym earbuds control Play/Pause/Next/Prev and auto-resume after screen lock.
 */
export const YouTubeAudioBridge: React.FC = () => {
  const {
    route,
    currentTrack,
    isPlaying,
    progressSec,
    volume,
    playbackSpeed,
    gymLockOpen,
    carModeOpen,
    pipVideoOpen,
    externalSeekRequest,
    clearExternalSeekRequest,
    syncYouTubeTime,
    syncYouTubePlayState,
    handleYouTubeEnded,
    setPlayingState,
    nextTrack,
    prevTrack,
    seekTo,
    showToast,
  } = useLoka();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const directAudioRef = useRef<HTMLAudioElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);

  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastProgrammaticPlayAtRef = useRef<number>(0);
  const resumeAfterUnlockRef = useRef<boolean>(false);
  const hiddenRetryTimerRef = useRef<number | null>(null);
  const autoSkipTimerRef = useRef<number | null>(null);
  const consecutiveSkipCountRef = useRef<number>(0);
  const failedStreakIdsRef = useRef<Set<string>>(new Set());
  const erroredVideoReasonsRef = useRef<Map<string, string>>(new Map());
  const lastHandledErrorKeyRef = useRef<string | null>(null);

  const currentTrackRef = useRef(currentTrack);
  const isPlayingRef = useRef(isPlaying);
  const progressRef = useRef(progressSec);
  const volumeRef = useRef(volume);
  const speedRef = useRef(playbackSpeed);
  const onEndedRef = useRef(handleYouTubeEnded);
  const onPlayStateSyncRef = useRef(syncYouTubePlayState);
  const setPlayingStateRef = useRef(setPlayingState);
  const nextTrackRef = useRef(nextTrack);
  const prevTrackRef = useRef(prevTrack);
  const seekToRef = useRef(seekTo);
  const showToastRef = useRef(showToast);

  currentTrackRef.current = currentTrack;
  isPlayingRef.current = isPlaying;
  progressRef.current = progressSec;
  volumeRef.current = volume;
  speedRef.current = playbackSpeed;
  onEndedRef.current = handleYouTubeEnded;
  onPlayStateSyncRef.current = syncYouTubePlayState;
  setPlayingStateRef.current = setPlayingState;
  nextTrackRef.current = nextTrack;
  prevTrackRef.current = prevTrack;
  seekToRef.current = seekTo;
  showToastRef.current = showToast;

  const clearPendingAutoSkip = () => {
    if (autoSkipTimerRef.current !== null) {
      window.clearTimeout(autoSkipTimerRef.current);
      autoSkipTimerRef.current = null;
    }
  };

  const resetErrorStreak = () => {
    consecutiveSkipCountRef.current = 0;
    failedStreakIdsRef.current.clear();
    lastHandledErrorKeyRef.current = null;
  };

  const handleTrackLoadFailureRef = useRef<(trackId: string, reason: string, mediaKey: string) => void>(
    () => undefined
  );

  handleTrackLoadFailureRef.current = (trackId: string, reason: string, mediaKey: string) => {
    erroredVideoReasonsRef.current.set(mediaKey, reason);

    // Only auto-skip when playback is actively intended (avoid auto-playing on paused initial load)
    if (!isPlayingRef.current) {
      showToastRef.current(`"${currentTrackRef.current.title}" is unavailable (${reason}).`);
      return;
    }

    // Ignore duplicate error callbacks for the exact same failed track instance
    const errKey = `${trackId}:${mediaKey}`;
    if (lastHandledErrorKeyRef.current === errKey) {
      return;
    }
    lastHandledErrorKeyRef.current = errKey;

    clearPendingAutoSkip();

    // Circuit breaker: stop if we looped back to an already-failed track or hit consecutive limit
    if (
      failedStreakIdsRef.current.has(trackId) ||
      consecutiveSkipCountRef.current >= MAX_CONSECUTIVE_SKIPS
    ) {
      resetErrorStreak();
      setPlayingStateRef.current(false);
      showToastRef.current(
        'Skipped multiple unavailable songs — playback paused. Try another playlist or check connection.'
      );
      return;
    }

    failedStreakIdsRef.current.add(trackId);
    consecutiveSkipCountRef.current += 1;

    const failedTitle = currentTrackRef.current.title;
    showToastRef.current(`Skipping "${failedTitle}" (${reason})…`);

    autoSkipTimerRef.current = window.setTimeout(() => {
      autoSkipTimerRef.current = null;
      // Only skip if we are still on the same broken track and still playing
      if (isPlayingRef.current && currentTrackRef.current.id === trackId) {
        lastHandledErrorKeyRef.current = null;
        nextTrackRef.current();
      }
    }, 650);
  };

  const directAudioUrl = currentTrack.audioUrl ?? null;
  const videoId = directAudioUrl ? null : currentTrack.youtubeVideoId ?? null;
  const activeDockSlotId =
    !videoId || gymLockOpen || carModeOpen
      ? null
      : route.name === 'now-playing'
      ? VIDEO_STAGE_SLOT_ID
      : pipVideoOpen && route.name !== 'lyrics'
      ? PIP_VIDEO_SLOT_ID
      : null;
  const [stageRect, setStageRect] = useState<StageRect | null>(null);

  // 1. OS Lock-Screen & Bluetooth Earbud Media Session metadata + handlers
  useEffect(() => {
    updateLockScreenMetadata({
      title: currentTrack.title,
      artist: currentTrack.artistName,
      album: currentTrack.sheetTab ? `LOKA · ${currentTrack.sheetTab}` : currentTrack.albumTitle,
      artworkUrl: currentTrack.coverUrl,
    });
  }, [currentTrack.albumTitle, currentTrack.artistName, currentTrack.coverUrl, currentTrack.sheetTab, currentTrack.title]);

  useEffect(() => {
    updateLockScreenPlaybackState(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    updateLockScreenPosition({
      duration: currentTrack.durationSec,
      position: progressSec,
      playbackRate: playbackSpeed,
    });
  }, [currentTrack.durationSec, playbackSpeed, progressSec]);

  useEffect(() => {
    return registerLockScreenHandlers({
      onPlay: () => {
        setPlayingStateRef.current(true);
        if (playerRef.current && readyRef.current && loadedVideoIdRef.current) {
          lastProgrammaticPlayAtRef.current = Date.now();
          try {
            playerRef.current.playVideo();
          } catch {
            // ignore
          }
        }
        if (directAudioRef.current && directAudioRef.current.src) {
          void directAudioRef.current.play().catch(() => undefined);
        }
      },
      onPause: () => {
        resumeAfterUnlockRef.current = false;
        setPlayingStateRef.current(false);
        if (playerRef.current && readyRef.current) {
          try {
            playerRef.current.pauseVideo();
          } catch {
            // ignore
          }
        }
        if (directAudioRef.current) {
          directAudioRef.current.pause();
        }
      },
      onNext: () => nextTrackRef.current(),
      onPrev: () => prevTrackRef.current(),
      onSeekTo: (timeSec) => seekToRef.current(timeSec),
      onSeekOffset: (deltaSec) => seekToRef.current(progressRef.current + deltaSec),
    });
  }, []);

  // 2. Silent HTML5 <audio> session anchor (keeps MediaSession active on lock screen for YouTube & synth)
  useEffect(() => {
    const keepAlive = keepAliveAudioRef.current;
    if (!keepAlive) return;

    if (!keepAlive.src) {
      keepAlive.src = getSilentAudioBlobUrl();
    }

    if (isPlaying && !directAudioUrl) {
      keepAlive.volume = 0.01;
      void keepAlive.play().catch(() => {
        // Autoplay restriction until user gesture — safe to ignore
      });
    } else {
      keepAlive.pause();
    }
  }, [directAudioUrl, isPlaying]);

  // 3. Background screen-lock visibility watcher:
  // Attempts to keep YouTube playing when locked (works on Brave/Firefox/Desktop-site/PWA)
  // and auto-resumes seamlessly if the mobile OS suspended the iframe during screen lock.
  useEffect(() => {
    const handleVisibility = () => {
      const player = playerRef.current;
      if (!player || !readyRef.current || !loadedVideoIdRef.current) return;

      if (document.hidden) {
        if (isPlayingRef.current) {
          resumeAfterUnlockRef.current = true;
          if (hiddenRetryTimerRef.current) {
            window.clearTimeout(hiddenRetryTimerRef.current);
          }
          // Immediate nudge right after screen lock for browsers that allow background resume
          hiddenRetryTimerRef.current = window.setTimeout(() => {
            if (!isPlayingRef.current || !playerRef.current || !readyRef.current) return;
            try {
              const state = playerRef.current.getPlayerState?.();
              if (state !== 1) {
                lastProgrammaticPlayAtRef.current = Date.now();
                playerRef.current.playVideo();
              }
            } catch {
              // ignore
            }
          }, 260);
        }
      } else {
        if (hiddenRetryTimerRef.current) {
          window.clearTimeout(hiddenRetryTimerRef.current);
          hiddenRetryTimerRef.current = null;
        }
        if (resumeAfterUnlockRef.current || isPlayingRef.current) {
          resumeAfterUnlockRef.current = false;
          try {
            const state = player.getPlayerState?.();
            if (state !== 1) {
              lastProgrammaticPlayAtRef.current = Date.now();
              player.playVideo();
            }
          } catch {
            // ignore
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (hiddenRetryTimerRef.current) {
        window.clearTimeout(hiddenRetryTimerRef.current);
      }
    };
  }, []);

  // 4. Native HTML5 <audio> playback for direct .mp3 / .m4a / .ogg / .wav URLs (100% screen-off native!)
  useEffect(() => {
    const audio = directAudioRef.current;
    if (!audio) return;

    if (!directAudioUrl) {
      audio.pause();
      if (audio.getAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
      }
      return;
    }

    if (audio.src !== directAudioUrl) {
      audio.src = directAudioUrl;
      audio.currentTime = 0;
    }
    audio.volume = volume;
    audio.playbackRate = playbackSpeed;

    if (isPlaying) {
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [directAudioUrl, isPlaying, playbackSpeed, volume]);

  // 5. Track the visible video stage slot (NowPlayingView or FloatingPipVideo) so the live iframe aligns pixel-perfectly
  useEffect(() => {
    if (!activeDockSlotId) {
      setStageRect(null);
      return;
    }

    let rafId = 0;
    let slotResizeObserver: ResizeObserver | null = null;
    let observedSlot: HTMLElement | null = null;

    const measure = () => {
      const slot = document.getElementById(activeDockSlotId);
      if (!slot) {
        if (observedSlot && slotResizeObserver) {
          slotResizeObserver.unobserve(observedSlot);
          observedSlot = null;
        }
        setStageRect(null);
        return;
      }

      if (slot !== observedSlot) {
        if (observedSlot && slotResizeObserver) {
          slotResizeObserver.unobserve(observedSlot);
        }
        if (typeof ResizeObserver !== 'undefined') {
          slotResizeObserver = slotResizeObserver ?? new ResizeObserver(() => scheduleMeasure());
          slotResizeObserver.observe(slot);
        }
        observedSlot = slot;
      }

      const rect = slot.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) {
        setStageRect(null);
        return;
      }

      setStageRect((prev) => {
        if (
          prev &&
          Math.abs(prev.left - rect.left) < 0.5 &&
          Math.abs(prev.top - rect.top) < 0.5 &&
          Math.abs(prev.width - rect.width) < 0.5 &&
          Math.abs(prev.height - rect.height) < 0.5
        ) {
          return prev;
        }
        return {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        };
      });
    };

    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    measure();
    const settleTimer = window.setTimeout(measure, 120);
    const settleTimer2 = window.setTimeout(measure, 360);

    const mutationObserver = new MutationObserver(() => {
      scheduleMeasure();
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'id', 'style'],
    });

    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('scroll', scheduleMeasure, { passive: true, capture: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.clearTimeout(settleTimer2);
      mutationObserver.disconnect();
      if (slotResizeObserver) slotResizeObserver.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [activeDockSlotId]);

  // 6. Initialize YouTube player on first YouTube track
  useEffect(() => {
    if (!videoId || playerRef.current || !containerRef.current) return;

    let cancelled = false;
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || playerRef.current) return;
        const hostEl = document.createElement('div');
        hostEl.style.width = '100%';
        hostEl.style.height = '100%';
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(hostEl);

        playerRef.current = new YT.Player(hostEl, {
          height: '100%',
          width: '100%',
          videoId,
          playerVars: {
            autoplay: isPlayingRef.current ? 1 : 0,
            controls: 1,
            fs: 1,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: (e) => {
              readyRef.current = true;
              loadedVideoIdRef.current = videoId;
              const iframe = e.target.getIframe?.();
              if (iframe) {
                iframe.style.width = '100%';
                iframe.style.height = '100%';
                iframe.style.border = '0';
                iframe.setAttribute('allowfullscreen', 'true');
                iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
              }
              e.target.setVolume(Math.round(volumeRef.current * 100));
              try {
                e.target.setPlaybackRate(speedRef.current);
              } catch {
                // ignore unsupported rate
              }
              if (isPlayingRef.current) {
                lastProgrammaticPlayAtRef.current = Date.now();
                e.target.playVideo();
              }
            },
            onStateChange: (e) => {
              // 0 === ENDED, 1 === PLAYING, 2 === PAUSED
              if (e.data === 0) {
                onEndedRef.current();
              } else if (e.data === 1) {
                clearPendingAutoSkip();
                resetErrorStreak();
                if (loadedVideoIdRef.current) {
                  erroredVideoReasonsRef.current.delete(loadedVideoIdRef.current);
                }
                if (!isPlayingRef.current) {
                  onPlayStateSyncRef.current(true);
                }
              } else if (e.data === 2 && isPlayingRef.current) {
                // If mobile OS force-paused the YouTube iframe because the phone screen locked,
                // immediately try resuming once and preserve playing intent for lock-screen/unlock resume.
                if (document.hidden) {
                  resumeAfterUnlockRef.current = true;
                  if (Date.now() - lastProgrammaticPlayAtRef.current > 1000) {
                    lastProgrammaticPlayAtRef.current = Date.now();
                    try {
                      e.target.playVideo();
                    } catch {
                      // ignore
                    }
                  }
                  return;
                }
                if (Date.now() - lastProgrammaticPlayAtRef.current > 800) {
                  onPlayStateSyncRef.current(false);
                }
              }
            },
            onError: (e) => {
              const reason = getYouTubeErrorReason(e?.data);
              const failedMediaKey =
                loadedVideoIdRef.current ?? currentTrackRef.current.youtubeVideoId ?? 'yt';
              handleTrackLoadFailureRef.current(
                currentTrackRef.current.id,
                reason,
                failedMediaKey
              );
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
  }, [videoId]);

  // Switch videos or stop when leaving a YouTube track
  useEffect(() => {
    clearPendingAutoSkip();
    lastHandledErrorKeyRef.current = null;
    if (!isPlaying) {
      resetErrorStreak();
    }

    const player = playerRef.current;
    if (!player || !readyRef.current) return;

    if (!videoId) {
      player.pauseVideo();
      loadedVideoIdRef.current = null;
      return;
    }

    // If this exact already-loaded video threw a restriction/unavailable error while paused, skip immediately on Play
    if (
      isPlaying &&
      loadedVideoIdRef.current === videoId &&
      erroredVideoReasonsRef.current.has(videoId)
    ) {
      const cachedReason = erroredVideoReasonsRef.current.get(videoId) ?? 'video unavailable';
      handleTrackLoadFailureRef.current(currentTrack.id, cachedReason, videoId);
      return;
    }

    if (loadedVideoIdRef.current !== videoId) {
      loadedVideoIdRef.current = videoId;
      lastProgrammaticPlayAtRef.current = Date.now();
      if (isPlaying) {
        player.loadVideoById(videoId, 0);
      } else {
        player.cueVideoById(videoId, 0);
      }
      return;
    }

    if (isPlaying) {
      lastProgrammaticPlayAtRef.current = Date.now();
      player.playVideo();
    } else {
      resumeAfterUnlockRef.current = false;
      player.pauseVideo();
    }
  }, [currentTrack.id, isPlaying, videoId]);

  // Watchdog for silently blocked / geo-restricted YouTube videos that stay unstarted with 0 duration
  useEffect(() => {
    if (!videoId || !isPlaying) return;
    const trackId = currentTrack.id;
    const timer = window.setTimeout(() => {
      if (document.hidden || !isPlayingRef.current || currentTrackRef.current.id !== trackId) {
        return;
      }
      const player = playerRef.current;
      if (!player || !readyRef.current || loadedVideoIdRef.current !== videoId) return;
      try {
        const state = player.getPlayerState?.();
        const dur = player.getDuration?.() ?? 0;
        const cur = player.getCurrentTime?.() ?? 0;
        // -1 === UNSTARTED with no metadata loaded after 7s (never skip during 3 === BUFFERING)
        if (state === -1 && dur <= 0 && cur <= 0) {
          handleTrackLoadFailureRef.current(trackId, 'region restricted or unavailable', videoId);
        }
      } catch {
        // ignore transient iframe error
      }
    }, 7000);

    return () => window.clearTimeout(timer);
  }, [currentTrack.id, isPlaying, videoId]);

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

  // Seek sync (YouTube & direct audio)
  useEffect(() => {
    if (externalSeekRequest === null) return;
    if (directAudioUrl && directAudioRef.current) {
      directAudioRef.current.currentTime = externalSeekRequest;
    } else if (videoId && playerRef.current && readyRef.current) {
      playerRef.current.seekTo(externalSeekRequest, true);
    }
    clearExternalSeekRequest();
  }, [clearExternalSeekRequest, directAudioUrl, externalSeekRequest, videoId]);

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
      clearPendingAutoSkip();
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

  const isDocked = Boolean(activeDockSlotId && stageRect);
  const isPipDocked = activeDockSlotId === PIP_VIDEO_SLOT_ID;

  return (
    <>
      {/* Silent audio session anchor for phone Lock Screen & Bluetooth headset controls */}
      <audio ref={keepAliveAudioRef} loop playsInline aria-hidden="true" className="hidden" />

      {/* Direct HTML5 audio element for .mp3 / .m4a / .ogg / .wav tracks (100% screen-off native) */}
      <audio
        ref={directAudioRef}
        playsInline
        preload="auto"
        className="hidden"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          syncYouTubeTime(
            el.currentTime,
            Number.isFinite(el.duration) && el.duration > 0 ? el.duration : undefined
          );
        }}
        onEnded={() => onEndedRef.current()}
        onPlay={() => {
          clearPendingAutoSkip();
          resetErrorStreak();
          if (!isPlayingRef.current) onPlayStateSyncRef.current(true);
        }}
        onPause={() => {
          if (isPlayingRef.current && !directAudioRef.current?.ended) {
            onPlayStateSyncRef.current(false);
          }
        }}
        onError={() => {
          if (directAudioUrl) {
            handleTrackLoadFailureRef.current(
              currentTrackRef.current.id,
              'audio source unavailable',
              directAudioUrl
            );
          }
        }}
      />

      {/* Persistent YouTube IFrame container */}
      <div
        aria-hidden={!isDocked}
        style={
          isDocked && stageRect
            ? {
                left: `${stageRect.left}px`,
                top: `${stageRect.top}px`,
                width: `${stageRect.width}px`,
                height: `${stageRect.height}px`,
              }
            : undefined
        }
        className={
          isDocked
            ? `fixed ${isPipDocked ? 'z-[35] rounded-none' : 'z-20 rounded-2xl border border-white/15 shadow-2xl'} overflow-hidden bg-black pointer-events-auto opacity-100`
            : 'fixed -left-[9999px] -top-[9999px] w-[320px] h-[180px] overflow-hidden opacity-0 pointer-events-none'
        }
      >
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </>
  );
};
