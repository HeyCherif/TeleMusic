'use client';

import React, { useMemo, useRef, useState, useEffect, useDeferredValue } from 'react';
import {pageWindow} from '@/lib/pagination';
import Image from 'next/image';
import {
  ArrowUpDown,
  CheckCircle2,
  Cloud,
  Disc3,
  FolderPlus,
  HardDrive,
  Heart,
  Menu,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  filterAndSortTracks,
  formatDuration,
  formatFileSize,
  type SortDirection,
  type SortField,
} from '@/lib/library-utils';
import { youtubeImportAdapter } from '@/lib/services/extensible-adapters';
import type { ImportJob, Playlist, Track } from '@/lib/types';
import {lyricsLabels,type LyricsState} from '@/hooks/use-library-lyrics';

interface LibraryViewProps {
  tracks: Track[];
  lyricsStates?: Record<string,LyricsState>;
  onRetryMissingLyrics?:()=>void;
  metadataSearching?:string|null;
  onRetryMetadata?:()=>void;
  playlists: Playlist[];
  importJobs: ImportJob[];
  currentTrackId: string | null;
  isPlaying: boolean;
  initialTab?: 'local' | 'youtube';
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onTogglePlay: () => void;
  onToggleFavorite: (trackId: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onDeleteLocalTrack: (trackId: string) => void;
  onAddTrackToPlaylist: (trackId: string, playlistId: string) => void;
  onAddYouTubePreviewJob: (url: string,format:"mp3"|"wav",authorized:boolean) => Promise<{ ok: boolean; message: string }>;
  onToggleJobPause: (jobId: string) => void;
  onPauseAllJobs: () => void;
  onOpenMobileMenu: () => void;
}

function LibraryView({
  tracks,
  lyricsStates={},
  onRetryMissingLyrics,metadataSearching,onRetryMetadata,
  playlists,
  importJobs,
  currentTrackId,
  isPlaying,
  initialTab = 'local',
  searchInputRef,
  onPlayTrack,
  onTogglePlay,
  onToggleFavorite,
  onImportFiles,
  onDeleteLocalTrack,
  onAddTrackToPlaylist,
  onAddYouTubePreviewJob,
  onToggleJobPause,
  onPauseAllJobs,
  onOpenMobileMenu,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<'local' | 'youtube'>(initialTab);
  const [query, setQuery] = useState('');
  const deferredQuery=useDeferredValue(query);
  const [requestedPage,setRequestedPage]=useState(1);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'local' | 'demo' | 'favorites'>('all');
  const [sortField, setSortField] = useState<SortField>('addedAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [isDragging, setIsDragging] = useState(false);

  // YouTube preview importer state
  const [ytUrl, setYtUrl] = useState('');
  const [format,setFormat]=useState<'mp3'|'wav'>('mp3');
  const [authorized,setAuthorized]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [ytFeedback, setYtFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const albums = new Set(tracks.map((t) => t.album));
    const artists = new Set(tracks.map((t) => t.artist));
    const localCount = tracks.filter((t) => t.source === 'local').length;
    return {
      total: tracks.length,
      albums: albums.size,
      artists: artists.size,
      localCount,
    };
  }, [tracks]);

  const visibleTracks = useMemo(
    () => filterAndSortTracks(tracks, deferredQuery, sourceFilter, sortField, sortDir),
    [tracks, deferredQuery, sourceFilter, sortField, sortDir]
  );

  const queueIds=useMemo(()=>visibleTracks.map(t=>t.id),[visibleTracks]);
  const {page,count,start,end}=pageWindow(visibleTracks.length,requestedPage);
  const pageTracks=useMemo(()=>visibleTracks.slice(start,end),[visibleTracks,start,end]);
  useEffect(()=>{setRequestedPage(1);setPlaylistMenuTrackId(null);},[deferredQuery,sourceFilter,sortField,sortDir]);
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleYouTubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = youtubeImportAdapter.validateUrl(ytUrl);
    if (!validation.valid) {
      setYtFeedback({ type: 'err', text: validation.reason ?? 'URL YouTube invalide.' });
      return;
    }
    if(!authorized||submitting)return;
    setSubmitting(true);setYtFeedback({type:'ok',text:'Importation en cours…'});
    const res = await onAddYouTubePreviewJob(ytUrl,format,authorized);
    setSubmitting(false);
    setYtFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    if (res.ok) setYtUrl('');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      className="tm-library flex flex-col gap-5 pb-6 relative min-w-0"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* Hidden local file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aac,.lrc,.ttml"
        className="hidden"
        aria-label="Sélectionner des fichiers audio locaux"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag & drop overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101318]/75 backdrop-blur-md p-6 pointer-events-none">
          <div className="glass-g2 rounded-3xl px-10 py-10 max-w-md text-center border-dashed border-2 border-white/35">
            <Upload className="w-10 h-10 mx-auto text-white mb-3" />
            <p className="text-lg font-semibold text-white">
              Déposez vos fichiers audio ici
            </p>
            <p className="text-sm text-[#B9C0CA] mt-1.5">
              MP3, WAV, FLAC, M4A, OGG — enregistrés localement dans IndexedDB.
            </p>
          </div>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Ouvrir la navigation"
            className="lg:hidden mt-1 w-10 h-10 rounded-xl glass-g1 flex items-center justify-center text-[#F4F5F7] shrink-0"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>
          <div>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#F4F5F7] leading-tight">
              Bibliothèque
            </h1>
            <p className="text-[13px] text-[#8E98A6] mt-1 tabular-nums">
              {stats.total} titres · {stats.albums} albums · {stats.artists} artistes
              {stats.localCount > 0 ? ` · ${stats.localCount} locaux` : ' · Catalogue démo + import local'}
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-[310px]">
          <Search className="w-4 h-4 text-[#8E98A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher dans ma bibliothèque..."
            className="w-full h-10 pl-10 pr-16 rounded-xl glass-g1 text-[13.5px] text-[#F4F5F7] placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono text-[#8E98A6] bg-white/[0.06] border border-white/[0.08] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
            Ctrl+F
          </kbd>
        </div>
      </div>

      {/* Mode Tabs + Import Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`h-9 px-4 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
              activeTab === 'local'
                ? 'glass-nav-active text-[#F4F5F7]'
                : 'glass-g1-subtle text-[#B9C0CA] hover:text-white'
            }`}
          >
            Bibliothèque locale
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('youtube')}
            className={`h-9 px-4 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
              activeTab === 'youtube'
                ? 'glass-nav-active text-[#F4F5F7]'
                : 'glass-g1-subtle text-[#B9C0CA] hover:text-white'
            }`}
          >
            Importer une playlist YouTube
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center rounded-xl glass-g1-subtle p-0.5 text-[12px]">
            {(
              [
                ['all', 'Tous'],
                ['local', 'Locaux'],
                ['favorites', 'Favoris'],
                
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSourceFilter(key)}
                className={`px-2.5 py-1.5 rounded-[9px] transition-colors cursor-pointer ${
                  sourceFilter === key
                    ? 'bg-white/[0.13] text-white font-medium'
                    : 'text-[#8E98A6] hover:text-[#D5DBE3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="glass-button h-9 px-3.5 rounded-xl text-[13px] font-medium text-[#F4F5F7] flex items-center gap-2 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Importer des fichiers</span>
          </button>
        </div>
      </div>

      {activeTab==="local" && stats.localCount>0 && <div className="tm-library-summary"><span>{Object.values(lyricsStates).filter(x=>x==="synced"||x==="plain").length} titres avec paroles · {Object.values(lyricsStates).filter(x=>x==="searching"||x==="queued").length} en cours</span><button type="button" onClick={onRetryMissingLyrics} className="glass-button px-3 py-1.5 rounded-lg text-xs">Relancer les paroles manquantes</button></div>}
      {playlistMenuTrackId && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4" onClick={()=>setPlaylistMenuTrackId(null)}>
        <div role="dialog" aria-modal="true" aria-label="Ajouter à une playlist" className="glass-g3 w-full max-w-sm rounded-2xl p-5 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="flex justify-between items-center gap-3 mb-3"><h2 className="font-semibold text-white">Ajouter à une playlist</h2><button type="button" className="glass-button rounded-lg px-3 py-1.5 text-xs" onClick={()=>setPlaylistMenuTrackId(null)}>Fermer</button></div>
          <div className="max-h-64 overflow-y-auto glass-scroll space-y-1">{playlists.length?playlists.map(pl=><button key={pl.id} type="button" className="w-full rounded-xl px-3 py-3 text-left hover:bg-white/10 truncate" onClick={()=>{onAddTrackToPlaylist(playlistMenuTrackId,pl.id);setPlaylistMenuTrackId(null);}}>{pl.name}</button>):<p className="text-sm text-white/65">Créez d'abord une playlist dans la section Playlists.</p>}</div>
        </div></div>}
      {activeTab==="local"&&stats.localCount>0&&<div className="tm-library-summary tm-intelligence-summary"><span><strong>Organisation de la bibliothèque</strong> · {tracks.filter(t=>t.metadataStatus==="verified").length}/{stats.localCount} identifiés{metadataSearching?" · Analyse en cours":""} · {tracks.filter(t=>t.metadataStatus==="review"||t.metadataStatus==="unmatched").length} à vérifier</span><button type="button" onClick={onRetryMetadata} disabled={Boolean(metadataSearching)} className="glass-button px-3 py-1.5 rounded-lg text-xs disabled:opacity-40">Actualiser les informations</button></div>}
      {/* Main 2-Column Split (Planche 03 Solstice Bottom Layout) */}
      <div className={`tm-library-layout ${activeTab==="youtube"?"tm-import-layout":""}`}>
        {/* Left: Track Table */}
        <div className="tm-library-table-card glass-g1 rounded-2xl min-w-0">
          {activeTab === 'youtube' && (
            <div className="px-5 py-3.5 border-b border-white/[0.08] bg-white/[0.025] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-[12.5px] text-[#B9C0CA]">
                Les morceaux importés sont disponibles hors connexion.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('local')}
                className="text-[12px] text-[#F4F5F7] underline underline-offset-4 shrink-0 cursor-pointer"
              >
                Ma bibliothèque
              </button>
            </div>
          )}

          <div className="tm-library-table-wrap">
            <table className="tm-library-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11.5px] font-medium text-[#8E98A6] uppercase tracking-[0.05em]">
                  <th className="py-3 pl-4 pr-3 w-[31%]">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Titre</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[15%]">
                    <button
                      type="button"
                      onClick={() => handleSort('artist')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Artiste</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[16%]">
                    <button
                      type="button"
                      onClick={() => handleSort('album')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Album</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[11%] whitespace-nowrap">Source</th>
                  <th className="py-3 px-3 w-[14%] whitespace-nowrap">Statut</th>
                  <th className="py-3 pl-3 pr-4 text-right w-[13%] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('durationSec')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Durée</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTracks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-6 text-center">
                      <p className="text-[14px] text-[#B9C0CA]">
                        Aucun titre ne correspond à votre filtre.
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-3 glass-button px-4 py-2 rounded-xl text-[13px] text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Importer un fichier audio local</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  pageTracks.map((track) => {
                    const isActive = currentTrackId === track.id;

                    return (
                      <tr
                        key={track.id}
                        className={`tm-track-row group border-b border-white/[0.05] last:border-b-0 transition-colors ${
                          isActive
                            ? 'bg-white/[0.085]'
                            : 'hover:bg-white/[0.045]'
                        }`}
                      >
                        {/* Titre */}
                        <td className="py-2.5 pl-4 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                isActive
                                  ? onTogglePlay()
                                  : onPlayTrack(track.id, queueIds)
                              }
                              aria-label={
                                isActive && isPlaying
                                  ? `Mettre en pause ${track.title}`
                                  : `Lire ${track.title}`
                              }
                              className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/12 bg-[#1B2027] cursor-pointer"
                            >
                              <Image
                                src={track.coverUrl}
                                alt={track.title}
                                fill
                                sizes="40px"
                                referrerPolicy="no-referrer"
                                className="object-cover"
                              />
                              <span
                                className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                                  isActive
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                {isActive && isPlaying ? (
                                  <Pause className="w-4 h-4 text-white fill-current" />
                                ) : (
                                  <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                                )}
                              </span>
                            </button>

                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() =>
                                  isActive
                                    ? onTogglePlay()
                                    : onPlayTrack(track.id, queueIds)
                                }
                                className={`text-[14px] font-medium truncate block text-left max-w-full cursor-pointer ${
                                  isActive
                                    ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                                    : 'text-[#F4F5F7]'
                                }`}
                              >
                                {track.title}
                              </button>
                              <span className="tm-library-inline-artist text-[12px] text-white/65 truncate" title={track.artist}>{track.artist}</span>
                              <span className="text-[11.5px] text-[#8E98A6] block truncate">
                                {track.source === 'local'
                                  ? `${formatFileSize(track.fileSizeBytes)} · ${lyricsLabels[lyricsStates[track.id]||"queued"]}`
                                  : 'Piste de démonstration'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Artiste */}
                        <td className="py-2.5 px-3 text-[13.5px] text-[#B9C0CA] truncate max-w-[160px]">
                          {track.artist}
                        </td>

                        {/* Album */}
                        <td className="py-2.5 px-3 text-[13.5px] text-[#8E98A6] truncate max-w-[150px]">
                          {track.album}
                        </td>

                        {/* Source */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#B9C0CA]">
                            {track.source === 'local' ? (
                              <>
                                <HardDrive className="w-3.5 h-3.5 text-[#D5DBE3] shrink-0" />
                                <span>Local</span>
                              </>
                            ) : (
                              <>
                                <Disc3 className="w-3.5 h-3.5 text-[#8E98A6] shrink-0" />
                                <span>Démo</span>
                              </>
                            )}
                          </span>
                        </td>

                        {/* Statut */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                            {track.status === 'offline' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span className="text-[#D5DBE3]">Hors ligne</span>
                              </>
                            ) : (
                              <>
                                <Cloud className="w-3.5 h-3.5 text-[#8E98A6] shrink-0" />
                                <span className="text-[#8E98A6]">Aperçu</span>
                              </>
                            )}
                          </span>
                        </td>

                        {/* Durée & Row Actions */}
                        <td className="py-2.5 pl-3 pr-4">
                          <div className="flex items-center justify-end gap-2 relative">
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(track.id)}
                              aria-label={
                                track.favorite
                                  ? `Retirer ${track.title} des favoris`
                                  : `Ajouter ${track.title} aux favoris`
                              }
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                track.favorite
                                  ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                                  : 'text-[#8E98A6] opacity-0 group-hover:opacity-100 hover:text-white'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  track.favorite ? 'fill-current' : ''
                                }`}
                              />
                            </button>

                            <span className="text-[13px] tabular-nums text-[#B9C0CA] min-w-[36px] text-right">
                              {formatDuration(track.durationSec)}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                setPlaylistMenuTrackId((prev) =>
                                  prev === track.id ? null : track.id
                                )
                              }
                              aria-label={`Ajouter ${track.title} à une playlist`}
                              className="p-1.5 rounded-lg text-[#8E98A6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>

                            {track.source === 'local' && (
                              <button
                                type="button"
                                onClick={() => onDeleteLocalTrack(track.id)}
                                aria-label={`Supprimer le fichier local ${track.title}`}
                                className="p-1.5 rounded-lg text-[#8E98A6] hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {visibleTracks.length>0&&<nav aria-label="Pages de la bibliothèque" className="tm-library-pages"><span>{start+1}–{end} sur {visibleTracks.length} titres</span><div><button type="button" disabled={page<=1} onClick={()=>{setRequestedPage(page-1);setPlaylistMenuTrackId(null);}}>Précédent</button><span>{page} / {count}</span><button type="button" disabled={page>=count} onClick={()=>{setRequestedPage(page+1);setPlaylistMenuTrackId(null);}}>Suivant</button></div></nav>}
        </div>

        {/* Right Floating Glass Side Panel (Matches Planche 03 Solstice) */}
        {activeTab==="youtube" && <div className="tm-library-import flex flex-col gap-4 min-w-0">
          {/* YouTube Playlist URL Importer Card */}
          <div className="glass-g2 glass-refraction rounded-2xl p-4">
            <h2 className="text-[13.5px] font-medium text-[#F4F5F7]">
              Importer depuis YouTube
            </h2>
            <form onSubmit={handleYouTubeSubmit} className="mt-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ytUrl}
                  onChange={(e) => {
                    setYtUrl(e.target.value);
                    if (ytFeedback) setYtFeedback(null);
                  }}
                  placeholder="https://www.youtube.com/playlist?list=..."
                  aria-label="URL de la playlist YouTube"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/25 border border-white/[0.11] text-[12.5px] text-[#F4F5F7] placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit" disabled={!authorized||submitting||!ytUrl.trim()}
                  className="disabled:opacity-40 glass-button h-9 px-3.5 rounded-xl text-[12.5px] font-medium text-white shrink-0 cursor-pointer"
                >
                  {submitting?"En cours…":"Importer"}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-white/65 mr-2">Format audio</span>
                {(['mp3','wav'] as const).map(f=><button type="button" key={f} disabled={submitting} aria-pressed={format===f} onClick={()=>setFormat(f)} className={`px-4 py-2 rounded-xl text-xs ${format===f?'glass-nav-active text-white':'bg-white/5 text-white/65'}`}>{f==='mp3'?'MP3 · Recommandé':'WAV · Plus volumineux'}</button>)}
              </div>
              <label className="flex items-start gap-2 text-xs text-white/70"><input type="checkbox" checked={authorized} disabled={submitting} onChange={e=>setAuthorized(e.target.checked)} className="mt-0.5"/>Je suis autorisé à télécharger ces contenus.</label>
              {ytFeedback && (
                <p
                  className={`text-[11.5px] leading-snug ${
                    ytFeedback.type === 'ok' ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {ytFeedback.text}
                </p>
              )}
              <p className="text-[11.5px] text-[#8E98A6] leading-relaxed">
                Collez le lien d’une vidéo ou playlist. Les titres importés seront ajoutés à votre bibliothèque.
              </p>
            </form>
          </div>

          {/* Import Queue Card */}
          <div className="glass-g2 glass-refraction rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-[14px] font-medium text-[#F4F5F7] tabular-nums">
                Importations ({importJobs.filter(j=>!j.isDemo).length})
              </h2>
              <button
                type="button"
                onClick={onPauseAllJobs}
                className="text-[12px] text-[#8E98A6] hover:text-white transition-colors cursor-pointer"
              >
                Arrêter après le titre en cours
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {importJobs.filter(job=>!job.isDemo).map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-2.5 flex items-center gap-3"
                >
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10 bg-[#1B2027]">
                    <Image
                      src={job.coverUrl}
                      alt={job.title}
                      fill
                      sizes="40px"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-medium text-[#F4F5F7] truncate">
                        {job.title}
                      </p>
                      <span className="text-[11.5px] tabular-nums text-[#B9C0CA] shrink-0">
                        {job.progress}%
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8E98A6] truncate">
                      {job.trackCount} {job.trackCount > 1 ? 'titres' : 'titre'}
                      {job.isDemo ? ' · Démo' : job.source!=='local'?' · YouTube':' · Local'}
                    </p>
                    {job.message && <p className="text-xs text-white/70 break-words">{job.message}</p>}
                    {job.items && <details className="mt-2 text-xs text-white/80"><summary className="cursor-pointer">Voir les titres ({job.items.length})</summary><ul className="max-h-48 overflow-y-auto mt-2 space-y-2">{job.items.map((item,i)=><li key={`${item.id}-${i}`}><a className="hover:underline" href={`https://www.youtube.com/watch?v=${item.id}`} target="_blank" rel="noreferrer">{item.title}</a></li>)}</ul></details>}
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${job.progress}%`,
                          background:
                            job.status === 'completed'
                              ? '#34D399'
                              : 'rgb(var(--accent-r), var(--accent-g), var(--accent-b))',
                        }}
                      />
                    </div>
                  </div>

                  {job.source==="youtube_audio"&&job.status==="importing"&&<button
                    type="button"
                    onClick={() => onToggleJobPause(job.id)}
                    
                    aria-label="Arrêter après le titre en cours"
                    className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-[#D5DBE3] shrink-0 transition-colors cursor-pointer"
                  >
                    <span aria-hidden="true" className="w-2.5 h-2.5 rounded-[2px] bg-current" />
                  </button>}
                </div>
              ))}
            </div>
          </div>
        </div>}
      </div>
    </div>
  );
}

export default React.memo(LibraryView);
