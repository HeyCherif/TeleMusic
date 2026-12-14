'use client';
import {tr,useUILanguage} from '@/lib/ui-locale';
import ImportHistory from './ImportHistory';
import {isMobileShell} from '@/lib/platform';
import {getUILanguage} from '@/lib/ui-locale';

import React, { useMemo, useRef, useState, useEffect, useDeferredValue } from 'react';
import {pageWindow} from '@/lib/pagination';
import {detectVisualizerProfile} from '@/lib/visualizer-profile';
import Image from 'next/image';
import {
  AudioLines,
  Pencil,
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
import RecognitionDialog from './RecognitionDialog';
import {TrackEditor,DuplicateStudio} from './LibraryStudio';
import type {LibraryEdit} from '@/lib/library-studio';

interface LibraryViewProps {
  onExplore?:import('@/lib/collection-groups').Explore;
  tracks: Track[];
  lyricsStates?: Record<string,LyricsState>;
  onRetryMissingLyrics?:()=>void;
  metadataSearching?:string|null;
  onRetryMetadata?:()=>void;
  recognitionOnline?:boolean;
  acousticAuto?:boolean;
  acousticProgress?:string|null;
  onAcousticAuto:(enabled:boolean)=>void;
  onEditTrack:(track:Track,edit:LibraryEdit,restore?:boolean)=>Promise<void>;
  onConfirmRecognition:(track:Track,match:{title:string;artist:string;provider:string})=>Promise<void>;
  playlists: Playlist[];
  importJobs: ImportJob[];
  currentTrackId: string | null;
  isPlaying: boolean;
  initialTab?: 'local' | 'youtube';
  onNavigateImport:()=>void;
  onNavigateLibrary:()=>void;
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
  tracks,onExplore,
  lyricsStates={},
  onRetryMissingLyrics,metadataSearching,onRetryMetadata,recognitionOnline=false,onConfirmRecognition,onEditTrack,acousticAuto=false,acousticProgress,onAcousticAuto,
  playlists,
  importJobs,
  currentTrackId,
  isPlaying,
  initialTab = 'local',
  onNavigateImport,onNavigateLibrary,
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
 useUILanguage();
  const activeTab=initialTab;
  const [query, setQuery] = useState('');
  const [recognitionTrack,setRecognitionTrack]=useState<Track|null>(null);
  const [editing,setEditing]=useState<Track|null>(null),[duplicates,setDuplicates]=useState(false);
  const deferredQuery=useDeferredValue(query);
  const [requestedPage,setRequestedPage]=useState(1);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'local' | 'demo' | 'favorites' | 'anime'>('all');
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
    () => filterAndSortTracks(sourceFilter==="anime"?tracks.filter(t=>detectVisualizerProfile(t)==="anime"):tracks, deferredQuery, sourceFilter==="anime"?"all":sourceFilter, sortField, sortDir),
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
        aria-label={tr("Sélectionner des fichiers audio locaux")}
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
            <p className="text-lg font-semibold text-white">{tr("Déposez vos fichiers audio ici ")}</p>
            <p className="text-sm text-[#B9C0CA] mt-1.5">{tr("MP3, WAV, FLAC, M4A, OGG — enregistrés localement dans IndexedDB. ")}</p>
          </div>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={tr("Ouvrir la navigation")}
            className="lg:hidden mt-1 w-10 h-10 rounded-xl glass-g1 flex items-center justify-center text-[#F4F5F7] shrink-0"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>
          <div>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#F4F5F7] leading-tight">
              {activeTab==="youtube"?tr("Importations"):tr("Bibliothèque")}
            </h1>
            <p className="text-[13px] text-[#8E98A6] mt-1 tabular-nums">
              {activeTab==="youtube"?tr("Ajouter de la musique et suivre les importations."):<>{stats.total}{tr(" titres · ")}{stats.albums}{tr(" albums · ")}{stats.artists}{tr(" artistes ")}{stats.localCount > 0 ? ` · ${stats.localCount} locaux` : tr(' · Catalogue démo + import local')}</>}
            </p>
          </div>
        </div>

        {activeTab==="local"&&<div className="relative w-full md:w-[310px]">
          <Search className="w-4 h-4 text-[#8E98A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("Rechercher dans ma bibliothèque...")}
            className="w-full h-10 pl-10 pr-16 rounded-xl glass-g1 text-[13.5px] text-[#F4F5F7] placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono text-[#8E98A6] bg-white/[0.06] border border-white/[0.08] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
            Ctrl+F
          </kbd>
        </div>}
      </div>

      <div className="tm-import-actions">
        {activeTab==="local"?<><div className="tm-library-filters">          <div className="flex items-center rounded-xl glass-g1-subtle p-0.5 text-[12px]">
            {(
              [
                ['all', 'Tous'],
                ['local', 'Locaux'],
                ['favorites', 'Favoris'],
                ['anime', 'Anime OP / ED'],
                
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
                {tr(label)}
              </button>
            ))}
          </div></div><div className="tm-import-buttons"><button type="button" onClick={onNavigateImport} className="glass-button h-9 px-3.5 rounded-xl text-[13px]">{tr("Importations")}</button><button type="button" onClick={()=>fileInputRef.current?.click()} className="glass-button h-9 px-3.5 rounded-xl text-[13px] flex items-center gap-2"><FolderPlus size={16}/>{tr(" Ajouter des fichiers")}</button></div></>:<><div className="tm-import-file-intro"><FolderPlus size={21}/><div><strong>{tr("Fichiers locaux")}</strong><p>{tr("Glisser-déposer ou sélectionner des fichiers audio.")}</p></div></div><div className="tm-import-buttons"><button type="button" onClick={onNavigateLibrary} className="glass-button h-9 px-3.5 rounded-xl text-[13px]">{tr("Ma bibliothèque")}</button><button type="button" onClick={()=>fileInputRef.current?.click()} className="glass-button h-9 px-3.5 rounded-xl text-[13px] flex items-center gap-2"><FolderPlus size={16}/>{tr(" Ajouter des fichiers")}</button></div></>}
      </div>
      <div className="tm-library-summary tm-acoustic-auto"><label><input type="checkbox" aria-label={tr("Enrichissement acoustique automatique")} checked={acousticAuto} onChange={e=>onAcousticAuto(e.target.checked)}/><span><strong>{tr("Enrichissement acoustique automatique")}</strong><small>{tr("Imports et titres incomplets. Envoi d’une empreinte acoustique à Shazam, une analyse à la fois.")}</small></span></label>{acousticAuto&&<span role="status">{!recognitionOnline?tr("En pause : hors ligne"):acousticProgress?tr("Analyse : ")+acousticProgress:tr("En attente de titres incomplets")}</span>}</div>
      {activeTab==="local" && stats.localCount>0 && <div className="tm-library-summary"><span>{Object.values(lyricsStates).filter(x=>x==="synced"||x==="plain").length}{tr(" titres avec paroles · ")}{Object.values(lyricsStates).filter(x=>x==="searching"||x==="queued").length}{tr(" en cours")}</span><button type="button" onClick={onRetryMissingLyrics} className="glass-button px-3 py-1.5 rounded-lg text-xs">{tr("Relancer les paroles manquantes")}</button></div>}
      {editing&&<TrackEditor track={editing} onSave={onEditTrack} onClose={()=>setEditing(null)}/>}
      {duplicates&&<DuplicateStudio tracks={tracks} onClose={()=>setDuplicates(false)}/>}
      {recognitionTrack&&<RecognitionDialog track={recognitionTrack} online={recognitionOnline} lyricsState={lyricsStates[recognitionTrack.id]} onConfirm={onConfirmRecognition} onClose={()=>setRecognitionTrack(null)}/>}
      {playlistMenuTrackId && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4" onClick={()=>setPlaylistMenuTrackId(null)}>
        <div role="dialog" aria-modal="true" aria-label={tr("Ajouter à une playlist")} className="glass-g3 w-full max-w-sm rounded-2xl p-5 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="flex justify-between items-center gap-3 mb-3"><h2 className="font-semibold text-white">{tr("Ajouter à une playlist")}</h2><button type="button" className="glass-button rounded-lg px-3 py-1.5 text-xs" onClick={()=>setPlaylistMenuTrackId(null)}>{tr("Fermer")}</button></div>
          <div className="max-h-64 overflow-y-auto glass-scroll space-y-1">{playlists.length?playlists.map(pl=><button key={pl.id} type="button" className="w-full rounded-xl px-3 py-3 text-left hover:bg-white/10 truncate" onClick={()=>{onAddTrackToPlaylist(playlistMenuTrackId,pl.id);setPlaylistMenuTrackId(null);}}>{pl.name}</button>):<p className="text-sm text-white/65">{tr("Créez d'abord une playlist dans la section Playlists.")}</p>}</div>
        </div></div>}
      {activeTab==="local"&&stats.localCount>0&&<div className="tm-library-summary tm-intelligence-summary"><span><strong>{tr("Organisation de la bibliothèque")}</strong> · {tracks.filter(t=>t.metadataStatus==="verified").length}/{stats.localCount}{tr(" identifiés")}{metadataSearching?tr(" · Analyse en cours"):""} · {tracks.filter(t=>t.metadataStatus==="review"||t.metadataStatus==="unmatched").length}{tr(" à vérifier")}</span><button type="button" onClick={onRetryMetadata} disabled={Boolean(metadataSearching)} className="glass-button px-3 py-1.5 rounded-lg text-xs disabled:opacity-40">{tr("Actualiser les informations")}</button><button type="button" className="glass-button px-3 py-1.5 rounded-lg text-xs" onClick={()=>setDuplicates(true)}>{tr("Doublons")}</button></div>}
      {/* Main 2-Column Split (Planche 03 Solstice Bottom Layout) */}
      <div className={`tm-library-layout ${activeTab==="youtube"?"tm-import-layout":""}`}>
        {/* Left: Track Table */}
        {activeTab==="local"&&<div className="tm-library-table-card glass-g1 rounded-2xl min-w-0">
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
                      <span>{tr("Titre")}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[15%]">
                    <button
                      type="button"
                      onClick={() => handleSort('artist')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>{tr("Artiste")}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[16%]">
                    <button
                      type="button"
                      onClick={() => handleSort('album')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>{tr("Album")}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 w-[11%] whitespace-nowrap">{tr("Source")}</th>
                  <th className="py-3 px-3 w-[14%] whitespace-nowrap">{tr("Statut")}</th>
                  <th className="py-3 pl-3 pr-4 text-right w-[13%] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('durationSec')}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>{tr("Durée")}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTracks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-6 text-center">
                      <p className="text-[14px] text-[#B9C0CA]">{tr("Aucun titre ne correspond à votre filtre. ")}</p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-3 glass-button px-4 py-2 rounded-xl text-[13px] text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{tr("Importer un fichier audio local")}</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  pageTracks.map((track) => {
                    const isActive = currentTrackId === track.id;

                    return (
                      <tr
                        key={track.id}
                        data-tm-track-id={track.id}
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
                                  ? (tr("Mettre en pause ")+String(track.title)+tr(""))
                                  : (tr("Lire ")+String(track.title)+tr(""))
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
                              <span className="tm-library-inline-artist text-[12px] text-white/65 truncate" title={track.artist}>{onExplore?<><button className="tm-record-link" onClick={e=>onExplore('artists',track,e.currentTarget)}>{track.artist}</button> · <button className="tm-record-link" onClick={e=>onExplore('albums',track,e.currentTarget)}>{track.album}</button></>:track.artist}</span>
                              <span className="text-[11.5px] text-[#8E98A6] block truncate">
                                {track.source === 'local'
                                  ? `${formatFileSize(track.fileSizeBytes)} · ${lyricsLabels[lyricsStates[track.id]||"queued"]}`
                                  : tr('Piste de démonstration')}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Artiste */}
                        <td className="py-2.5 px-3 text-[13.5px] text-[#B9C0CA] truncate max-w-[160px]">
                          {onExplore?<button type="button" className="tm-record-link" onClick={e=>onExplore('artists',track,e.currentTarget)}>{track.artist}</button>:track.artist}
                        </td>

                        {/* Album */}
                        <td className="py-2.5 px-3 text-[13.5px] text-[#8E98A6] truncate max-w-[150px]">
                          {onExplore?<button type="button" className="tm-record-link" onClick={e=>onExplore('albums',track,e.currentTarget)}>{track.album}</button>:track.album}
                        </td>

                        {/* Source */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#B9C0CA]">
                            {track.source === 'local' ? (
                              <>
                                <HardDrive className="w-3.5 h-3.5 text-[#D5DBE3] shrink-0" />
                                <span>{tr("Local")}</span>
                              </>
                            ) : (
                              <>
                                <Disc3 className="w-3.5 h-3.5 text-[#8E98A6] shrink-0" />
                                <span>{tr("Démo")}</span>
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
                                <span className="text-[#D5DBE3]">{tr("Hors ligne")}</span>
                              </>
                            ) : (
                              <>
                                <Cloud className="w-3.5 h-3.5 text-[#8E98A6] shrink-0" />
                                <span className="text-[#8E98A6]">{tr("Aperçu")}</span>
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
                                  ? (tr("Retirer ")+String(track.title)+tr(" des favoris"))
                                  : (tr("Ajouter ")+String(track.title)+tr(" aux favoris"))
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
                              aria-label={(tr("Ajouter ")+String(track.title)+tr(" à une playlist"))}
                              className="p-1.5 rounded-lg text-[#8E98A6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>

                            {track.source === 'local' && !track.isDemo&&<button type="button" title={tr("Modifier les informations")} aria-label={tr('Modifier ')+track.title} className="p-1.5 rounded-lg text-[#8E98A6] hover:text-white hover:bg-white/10" onClick={()=>setEditing(track)}><Pencil className="w-3.5 h-3.5"/></button>}
                            {track.source === 'local' && !track.isDemo&&<button type="button" title={tr("Identifier par le son")} aria-label={tr('Identifier par le son ')+track.title} className="p-1.5 rounded-lg text-[#8E98A6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer" onClick={()=>setRecognitionTrack(track)}><AudioLines className="w-3.5 h-3.5"/></button>}
                            {track.source === 'local' && (
                              <button
                                type="button"
                                onClick={() => onDeleteLocalTrack(track.id)}
                                aria-label={(tr("Supprimer le fichier local ")+String(track.title)+tr(""))}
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
          {visibleTracks.length>0&&<nav aria-label={tr("Pages de la bibliothèque")} className="tm-library-pages"><span>{start+1}–{end}{tr(" sur ")}{visibleTracks.length}{tr(" titres")}</span><div><button type="button" disabled={page<=1} onClick={()=>{setRequestedPage(page-1);setPlaylistMenuTrackId(null);}}>{tr("Précédent")}</button><span>{page} / {count}</span><button type="button" disabled={page>=count} onClick={()=>{setRequestedPage(page+1);setPlaylistMenuTrackId(null);}}>{tr("Suivant")}</button></div></nav>}
        </div>}

        {/* Right Floating Glass Side Panel (Matches Planche 03 Solstice) */}
        {activeTab==="youtube" && <div className="tm-library-import flex flex-col gap-4 min-w-0">
          {isMobileShell()&&<p className="glass-g1 rounded-xl p-3 text-xs text-white/70">{getUILanguage()==="en"?"Mobile preview: local audio and lyric files are supported. Online imports will use a dedicated mobile service.":getUILanguage()==="es"?"Vista previa móvil: archivos de audio y letras locales. Las importaciones en línea requieren un servicio móvil.":"Préversion mobile : fichiers audio et paroles locaux. Les importations en ligne nécessitent un service adapté au mobile."}</p>}
          {/* YouTube Playlist URL Importer Card */}
          <div className="tm-import-form glass-g1 rounded-2xl p-4">
            <h2 className="text-[13.5px] font-medium text-[#F4F5F7]">{tr("Importer depuis YouTube ")}</h2>
            <form onSubmit={handleYouTubeSubmit} className="mt-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ytUrl}
                  onChange={(e) => {
                    setYtUrl(e.target.value);
                    if (ytFeedback) setYtFeedback(null);
                  }}
                  placeholder={tr("Lien d’une vidéo ou d’une playlist YouTube")}
                  aria-label={tr("Lien YouTube")}
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/25 border border-white/[0.11] text-[12.5px] text-[#F4F5F7] placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit" disabled={!authorized||submitting||!ytUrl.trim()}
                  className="disabled:opacity-40 glass-button h-9 px-3.5 rounded-xl text-[12.5px] font-medium text-white shrink-0 cursor-pointer"
                >
                  {submitting?tr("En cours…"):tr("Importer")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-white/65 mr-2">{tr("Format audio")}</span>
                {(['mp3','wav'] as const).map(f=><button type="button" key={f} disabled={submitting} aria-pressed={format===f} onClick={()=>setFormat(f)} className={`px-4 py-2 rounded-xl text-xs ${format===f?'glass-nav-active text-white':'bg-white/5 text-white/65'}`}>{f==='mp3'?tr('MP3 · Recommandé'):tr('WAV · Plus volumineux')}</button>)}
              </div>
              <label className="flex items-start gap-2 text-xs text-white/70"><input type="checkbox" checked={authorized} disabled={submitting} onChange={e=>setAuthorized(e.target.checked)} className="mt-0.5"/>{tr("Je suis autorisé à télécharger ces contenus.")}</label>
              {ytFeedback && (
                <p
                  className={`text-[11.5px] leading-snug ${
                    ytFeedback.type === 'ok' ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {ytFeedback.text}
                </p>
              )}
              <p className="text-[11.5px] text-[#8E98A6] leading-relaxed">{tr("Collez le lien d’une vidéo ou playlist. Les titres importés seront ajoutés à votre bibliothèque. ")}</p>
            </form>
          </div>

          <ImportHistory jobs={importJobs} onStop={onToggleJobPause} onStopAll={onPauseAllJobs}/>
        </div>}
      </div>
    </div>
  );
}

export default React.memo(LibraryView);
