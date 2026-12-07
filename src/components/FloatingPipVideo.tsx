import React, { useRef, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { ArtworkImg } from './ArtworkImg';
import { MaterialIcon } from './MaterialIcon';

export const PIP_VIDEO_SLOT_ID = 'loka-pip-video-slot';

/**
 * Draggable floating Picture-in-Picture corner video card.
 * Hosts `#loka-pip-video-slot` so YouTubeAudioBridge docks the live YouTube iframe
 * right inside while the user browses Home, Explore, Search, or Library.
 */
export const FloatingPipVideo: React.FC = () => {
  const {
    route,
    currentTrack,
    isPlaying,
    pipVideoOpen,
    setPipVideoOpen,
    gymLockOpen,
    carModeOpen,
    togglePlayPause,
    nextTrack,
    navigate,
  } = useLoka();

  const [pos, setPos] = useState<{ right: number; bottom: number }>({ right: 20, bottom: 112 });
  const dragRef = useRef<{ startX: number; startY: number; startRight: number; startBottom: number } | null>(
    null
  );

  // Only render when PiP is enabled, on browse pages (not fullscreen now-playing/lyrics), and not inside Gym/Car Lock
  const visible =
    pipVideoOpen &&
    Boolean(currentTrack.youtubeVideoId) &&
    route.name !== 'now-playing' &&
    route.name !== 'lyrics' &&
    !gymLockOpen &&
    !carModeOpen;

  if (!visible) return null;

  const onDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startRight: pos.right,
      startBottom: pos.bottom,
    };
  };

  const onDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxRight = Math.max(12, window.innerWidth - 332);
    const maxBottom = Math.max(80, window.innerHeight - 250);
    setPos({
      right: Math.min(maxRight, Math.max(12, dragRef.current.startRight - dx)),
      bottom: Math.min(maxBottom, Math.max(80, dragRef.current.startBottom - dy)),
    });
  };

  const onDragEnd = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }}
      className="fixed z-30 w-[280px] sm:w-[320px] rounded-2xl bg-surface/95 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden flex flex-col"
    >
      {/* Draggable Header Bar */}
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        className="flex items-center justify-between gap-2 px-3 py-2 bg-elevated/90 border-b border-white/10 cursor-grab active:cursor-grabbing select-none touch-none"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <MaterialIcon name="drag_indicator" className="text-[16px] text-text-muted shrink-0" />
          <span className="font-label text-[12px] font-semibold text-text-primary truncate">
            {currentTrack.title}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => navigate('now-playing')}
            aria-label="Expand to Fullscreen Player"
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-text-secondary hover:text-text-primary"
          >
            <MaterialIcon name="open_in_full" className="text-[15px]" />
          </button>
          <button
            type="button"
            onClick={() => setPipVideoOpen(false)}
            aria-label="Close Mini Video"
            className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-text-secondary hover:text-text-primary"
          >
            <MaterialIcon name="close" className="text-[16px]" />
          </button>
        </div>
      </div>

      {/* Live Video Slot */}
      <div className="relative w-full aspect-video bg-black">
        <ArtworkImg
          src={currentTrack.coverUrl}
          alt={currentTrack.title}
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div id={PIP_VIDEO_SLOT_ID} className="relative z-10 w-full h-full" />
      </div>

      {/* Compact Footer Controls */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-surface/95">
        <span className="font-caption text-[11px] text-text-secondary truncate flex-1">
          {currentTrack.artistName}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-7 h-7 rounded-full bg-brand-primary text-on-brand-primary flex items-center justify-center"
          >
            <MaterialIcon name={isPlaying ? 'pause' : 'play_arrow'} filled className="text-[16px]" />
          </button>
          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next track"
            className="w-7 h-7 rounded-full bg-elevated text-text-primary hover:text-brand-primary flex items-center justify-center"
          >
            <MaterialIcon name="skip_next" filled className="text-[16px]" />
          </button>
        </div>
      </div>
    </div>
  );
};
