'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Disc3, ListMusic, Play, Search, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDuration } from '@/lib/library-utils';
import type { Playlist, Track } from '@/lib/types';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  tracks: Track[];
  playlists: Playlist[];
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
}

function CommandSearch({
  open,
  onClose,
  tracks,
  playlists,
  onPlayTrack,
}: CommandSearchProps) {
 useUILanguage();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const matchingTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks.slice(0, 6);
    return tracks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [tracks, query]);

  const matchingPlaylists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return playlists.slice(0, 3);
    return playlists
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [playlists, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[11vh] px-4 bg-black/55 backdrop-blur-sm"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={tr("Recherche globale TeleMusic")}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl rounded-2xl glass-g3 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 h-14 border-b border-white/[0.09]">
              <Search className="w-[18px] h-[18px] text-[#8E98A6] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') handleClose();
                  if (e.key === 'Enter' && matchingTracks[0]) {
                    onPlayTrack(matchingTracks[0].id);
                    handleClose();
                  }
                }}
                placeholder={tr("Rechercher un titre, un artiste, un album ou une playlist...")}
                className="flex-1 bg-transparent text-[15px] text-[#F4F5F7] placeholder:text-[#8E98A6] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleClose}
                aria-label={tr("Fermer la recherche")}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E98A6] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[58vh] overflow-y-auto glass-scroll p-3 flex flex-col gap-4">
              {matchingTracks.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E98A6] flex items-center gap-1.5">
                    <Disc3 className="w-3.5 h-3.5" />
                    <span>{tr("Titres")}</span>
                  </p>
                  <div className="flex flex-col gap-0.5">
                    {matchingTracks.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          onPlayTrack(track.id);
                          handleClose();
                        }}
                        className="group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-white/[0.08] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                            <Image
                              src={track.coverUrl}
                              alt={track.title}
                              fill
                              sizes="40px"
                              referrerPolicy="no-referrer"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-[#F4F5F7] truncate">
                              {track.title}
                            </p>
                            <p className="text-[12px] text-[#8E98A6] truncate">
                              {track.artist} · {track.album}
                              {track.source === 'local' ? tr(' · Local') : tr(' · Démo')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[12px] tabular-nums text-[#8E98A6]">
                            {formatDuration(track.durationSec)}
                          </span>
                          <Play className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 fill-current" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingPlaylists.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E98A6] flex items-center gap-1.5">
                    <ListMusic className="w-3.5 h-3.5" />
                    <span>{tr("Playlists")}</span>
                  </p>
                  <div className="flex flex-col gap-0.5">
                    {matchingPlaylists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          if (pl.trackIds[0]) {
                            onPlayTrack(pl.trackIds[0], pl.trackIds);
                          }
                          handleClose();
                        }}
                        className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-white/[0.08] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-white/10">
                            <Image
                              src={pl.coverUrl}
                              alt={pl.name}
                              fill
                              sizes="36px"
                              referrerPolicy="no-referrer"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-[#F4F5F7] truncate">
                              {pl.name}
                            </p>
                            <p className="text-[12px] text-[#8E98A6] truncate">
                              {pl.subtitle} · {pl.trackIds.length}{tr(" titres ")}</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingTracks.length === 0 && matchingPlaylists.length === 0 && (
                <p className="py-8 text-center text-[13.5px] text-[#8E98A6]">{tr("Aucun résultat pour « ")}{query} ».
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default React.memo(CommandSearch);
