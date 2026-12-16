'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import React, { useRef, useState } from 'react';
import Image from 'next/image';
import {
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatDuration } from '@/lib/library-utils';
import type { RepeatMode, Track } from '@/lib/types';

interface SoundGlassDockProps {
  track: Track | null;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  immersiveOpen: boolean;
  queueTracks: Track[];
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onOpenSound:()=>void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleImmersive: () => void;
  onPlayFromQueue: (trackId: string) => void;
}

export default function SoundGlassDock({
  track,
  isPlaying,
  currentTimeSec,
  durationSec,
  volume,
  muted,
  shuffle,
  repeat,
  immersiveOpen,
  queueTracks,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onOpenSound,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onToggleImmersive,
  onPlayFromQueue,
}: SoundGlassDockProps) {
 useUILanguage();
  const [queueOpen, setQueueOpen] = useState(false);
  const [hoverProgress, setHoverProgress] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const waveformRef = useRef<HTMLDivElement>(null);

  if (!track) return null;

  const safeDuration = Math.max(1, durationSec || track.durationSec);
  const progress = Math.max(0, Math.min(1, currentTimeSec / safeDuration));
  const bars = track.waveform.length > 0 ? track.waveform : Array(64).fill(0.45);

  const computeRatioFromClientX = (clientX: number): number => {
    const el = waveformRef.current;
    if (!el) return progress;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return progress;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    const ratio = computeRatioFromClientX(e.clientX);
    setHoverProgress(ratio);
    onSeek(ratio * safeDuration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = computeRatioFromClientX(e.clientX);
    setHoverProgress(ratio);
    if (isScrubbing) {
      onSeek(ratio * safeDuration);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      setIsScrubbing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer already released
      }
    }
  };

  return (
    <div className="tm-dock-slot relative z-40 shrink-0">
      <div className="tm-dock-inner relative w-full pointer-events-auto">
        {/* Queue Popover (Tier G3 Liquid Glass) */}
        <AnimatePresence>
          {queueOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="tm-dock-queue absolute right-0 w-[320px] max-w-full rounded-2xl glass-g3 p-3.5 shadow-2xl"
              role="region"
              aria-label={tr("File de lecture")}
            >
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-white/[0.08]">
                <span className="text-[13.5px] font-medium text-[#F4F5F7]">{tr("File de lecture (")}{queueTracks.length})
                </span>
                <button
                  type="button"
                  onClick={() => setQueueOpen(false)}
                  aria-label={tr("Fermer la file de lecture")}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8E98A6] hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-[290px] overflow-y-auto glass-scroll flex flex-col gap-1">
                {queueTracks.map((item) => {
                  const isCurrent = item.id === track.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPlayFromQueue(item.id)}
                      aria-current={isCurrent || undefined}
                      className={`tm-song flex items-center justify-between gap-2.5 px-2 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-white/[0.11] text-white'
                          : 'hover:bg-white/[0.06] text-[#B9C0CA]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-8 h-8 rounded-md overflow-hidden shrink-0 border border-white/10">
                          <Image
                            src={item.coverUrl}
                            alt={item.title}
                            fill
                            sizes="32px"
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`tm-song-title text-[13px] font-medium truncate ${
                              isCurrent
                                ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                                : 'text-[#F4F5F7]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="tm-song-detail text-[11.5px] text-[#8E98A6] truncate">
                            {item.artist}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11.5px] tabular-nums text-[#8E98A6] shrink-0">
                        {formatDuration(item.durationSec)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Integrated playback console */}
        <footer
          aria-label={tr("Lecteur audio SoundGlass")}
          className="tm-dock-console"
        >
          {/* Left: Track Info + Favorite */}
          <div className="tm-dock-track flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onToggleImmersive}
              aria-label={
                immersiveOpen
                  ? tr('Réduire le lecteur immersif')
                  : tr('Ouvrir le lecteur immersif avec paroles')
              }
              data-tm-shared-cover
              className="group relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden shrink-0 border border-white/15 bg-[#1B2027] shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Image
                key={track.coverUrl}
                src={track.coverUrl}
                alt={track.title}
                fill
                sizes="48px"
                referrerPolicy="no-referrer"
                className="object-cover tm-cover-in"
              />
              <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                {immersiveOpen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={onToggleImmersive}
                className="text-[14px] font-medium text-[#F4F5F7] hover:underline underline-offset-2 truncate block max-w-full text-left cursor-pointer"
              >
                {track.title}
              </button>
              <p className="text-[12px] text-[#8E98A6] truncate mt-0.5">
                {track.artist}
                {track.isDemo ? tr(' · Démo') : tr(' · Local')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onToggleFavorite(track.id)}
              aria-label={
                track.favorite
                  ? tr('Retirer des favoris')
                  : tr('Ajouter aux favoris')
              }
              className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center transition-colors shrink-0 cursor-pointer ${
                track.favorite
                  ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                  : 'text-[#8E98A6] hover:text-white'
              }`}
            >
              <Heart
                key={String(track.favorite)}
                className={`tm-favorite-feedback w-4 h-4 ${track.favorite ? 'fill-current' : ''}`}
              />
            </button>
          </div>

          {/* Center-Left: Transport Controls */}
          <div className="tm-dock-transport flex items-center justify-center gap-0.5 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={tr("Lecture aléatoire")}
              aria-pressed={shuffle}
              className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center transition-colors cursor-pointer ${
                shuffle
                  ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] bg-white/[0.08]'
                  : 'text-[#8E98A6] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label={tr("Piste précédente")}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[#D5DBE3] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <SkipBack className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? tr('Mettre en pause') : tr('Lire')}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full tm-dock-play glass-button flex items-center justify-center text-white cursor-pointer"
              style={{
                boxShadow: isPlaying
                  ? 'inset 0 1px 0 rgba(255,255,255,0.38), 0 0 22px -4px rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.55)'
                  : undefined,
              }}
            >
              <span key={String(isPlaying)} className="tm-play-icon">
              {isPlaying ? (
                <Pause className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] fill-current" />
              ) : (
                <Play className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] fill-current ml-0.5" />
              )}
              </span>
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label={tr("Piste suivante")}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[#D5DBE3] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <SkipForward className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={(tr("Répétition : ")+String(repeat)+tr(""))}
              aria-pressed={repeat !== 'off'}
              className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center transition-colors cursor-pointer ${
                repeat !== 'off'
                  ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] bg-white/[0.08]'
                  : 'text-[#8E98A6] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Center-Right: Signature Interactive SoundGlass Waveform */}
          <div className="tm-dock-progress flex items-center gap-3 min-w-0">
            <div className="tm-dock-wave relative flex-1 min-w-0 flex items-center h-11">
              {/* Interactive visual SoundGlass bars */}
              <div
                ref={waveformRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() => {
                  if (!isScrubbing) setHoverProgress(null);
                }}
                data-testid="soundglass-waveform"
                className="relative w-full h-10 flex items-center justify-between gap-[2px] cursor-pointer select-none touch-none px-1"
              >
                {bars.map((amp, idx) => {
                  const barRatio = (idx + 0.5) / bars.length;
                  const isPlayed = barRatio <= progress;
                  const isHovered =
                    hoverProgress !== null && barRatio <= hoverProgress;
                  const distanceFromHead = Math.abs(barRatio - progress);
                  const pulseBoost =
                    isPlaying && distanceFromHead < 0.06
                      ? 1 + (0.06 - distanceFromHead) * 3.2
                      : 1;
                  const heightPx = Math.max(
                    4,
                    Math.min(34, Math.round(amp * 30 * pulseBoost))
                  );

                  return (
                    <span
                      key={idx}
                      className="flex-1 max-w-[3.5px] rounded-full transition-[height,background-color] duration-150"
                      style={{
                        height: `${heightPx}px`,
                        backgroundColor: isPlayed
                          ? distanceFromHead < 0.035
                            ? 'rgba(255, 245, 238, 0.96)'
                            : 'rgb(var(--accent-r), var(--accent-g), var(--accent-b))'
                          : isHovered
                          ? 'rgba(255, 255, 255, 0.44)'
                          : 'rgba(255, 255, 255, 0.21)',
                        boxShadow:
                          isPlayed && distanceFromHead < 0.05
                            ? '0 0 8px rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.7)'
                            : undefined,
                      }}
                    />
                  );
                })}
              </div>

              {/* Hover time tooltip */}
              {hoverProgress !== null && (
                <div
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md glass-g3 text-[11px] tabular-nums text-[#F4F5F7]"
                  style={{ left: `${Math.round(hoverProgress * 100)}%` }}
                >
                  {formatDuration(hoverProgress * safeDuration)}
                </div>
              )}

              {/* Accessible native range input for keyboard navigation */}
              <input
                type="range"
                min={0}
                max={safeDuration}
                step={0.5}
                value={Math.min(currentTimeSec, safeDuration)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label={tr("Position de lecture")}
                className="sr-only"
              />
            </div>

            <div className="text-[12px] tabular-nums text-[#B9C0CA] shrink-0 whitespace-nowrap">
              <span className="text-[#F4F5F7]">
                {formatDuration(currentTimeSec)}
              </span>
              <span className="text-[#8E98A6] mx-1">/</span>
              <span>{formatDuration(safeDuration)}</span>
            </div>
          </div>

          {/* Right: Volume + Lyrics Immersive + Queue */}
          <div className="tm-dock-actions flex items-center justify-end gap-1 sm:gap-2 shrink-0">
            <button type="button" onClick={onOpenSound} title={tr("Réglages audio")} aria-label={tr("Réglages audio")} className="tm-dock-eq w-8 h-8 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10"><SlidersHorizontal size={16}/></button>
            <div className="tm-dock-volume flex items-center gap-2 mr-1">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? tr('Réactiver le son') : tr('Couper le son')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B9C0CA] hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-[18px] h-[18px]" />
                ) : (
                  <Volume2 className="w-[18px] h-[18px]" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label={tr("Volume")}
                className="tm-dock-volume-slider glass-range w-20"
              />
            </div>

            <button
              type="button"
              onClick={onToggleImmersive}
              aria-label={tr("Lecteur immersif et paroles")}
              aria-pressed={immersiveOpen}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                immersiveOpen
                  ? 'glass-nav-active text-white'
                  : 'text-[#B9C0CA] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Mic2 className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setQueueOpen((prev) => !prev)}
              aria-label={tr("Afficher la file de lecture")}
              aria-expanded={queueOpen}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                queueOpen
                  ? 'glass-nav-active text-white'
                  : 'text-[#B9C0CA] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <ListMusic className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
