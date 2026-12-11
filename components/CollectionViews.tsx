'use client';
import SoundSettingsPanel from './SoundSettingsPanel';
import AppearancePanel from './AppearancePanel';
import type {ListeningHistory} from '@/lib/smart-library';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  Cpu,
  Disc3,
  Download,
  FolderPlus,
  HardDrive,
  Heart,
  Keyboard,
  ListMusic,
  Menu,
  Play,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { formatDuration, formatTotalListeningTime } from '@/lib/library-utils';
import type {
  AppSettings,
  ImportJob,
  NavSection,
  Playlist,
  Track,
} from '@/lib/types';

interface CollectionViewsProps {
  listeningHistory:ListeningHistory;
  section: Exclude<NavSection, 'home' | 'library' | 'import'>;
  tracks: Track[];
  playlists: Playlist[];
  importJobs: ImportJob[];
  settings: AppSettings;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onTogglePlay: () => void;
  onToggleFavorite: (trackId: string) => void;
  onCreatePlaylist: (name: string, subtitle: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onTriggerImport: () => void;
  onOpenMobileMenu: () => void;
}

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  onOpenMobileMenu: () => void;
  right?: React.ReactNode;
}

function SectionHeader({
  title,
  subtitle,
  onOpenMobileMenu,
  right,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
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
          <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#F4F5F7]">
            {title}
          </h1>
          <p className="text-[13px] text-[#8E98A6] mt-1">{subtitle}</p>
        </div>
      </div>
      {right}
    </div>
  );
}

function CollectionViews({
  listeningHistory,
  section,
  tracks,
  playlists,
  importJobs,
  settings,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onTogglePlay,
  onToggleFavorite,
  onCreatePlaylist,
  onDeletePlaylist,
  onUpdateSettings,
  onExportBackup,
  onTriggerImport,
  onOpenMobileMenu,
}: CollectionViewsProps) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlName, setNewPlName] = useState('');
  const [newPlSub, setNewPlSub] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      { name: string; artist: string; coverUrl: string; tracks: Track[] }
    >();
    for (const t of tracks) {
      const existing = map.get(t.album);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(t.album, {
          name: t.album,
          artist: t.artist,
          coverUrl: t.coverUrl,
          tracks: [t],
        });
      }
    }
    return Array.from(map.values());
  }, [tracks]);

  const artists = useMemo(() => {
    const map = new Map<
      string,
      { name: string; coverUrl: string; tracks: Track[]; albums: Set<string> }
    >();
    for (const t of tracks) {
      const existing = map.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
        existing.albums.add(t.album);
      } else {
        map.set(t.artist, {
          name: t.artist,
          coverUrl: t.coverUrl,
          tracks: [t],
          albums: new Set([t.album]),
        });
      }
    }
    return Array.from(map.values());
  }, [tracks]);



  if (section === 'playlists') {
    const activePl = playlists.find((p) => p.id === selectedPlaylistId) ?? null;
    const activePlTracks = activePl
      ? activePl.trackIds
          .map((id) => tracks.find((t) => t.id === id))
          .filter((t): t is Track => Boolean(t))
      : [];

    return (
      <div className="pb-32">
        <SectionHeader
          title="Playlists"
          subtitle={`${playlists.length} playlists`}
          onOpenMobileMenu={onOpenMobileMenu}
        />

        {/* Create new playlist inline glass bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newPlName.trim()) return;
            onCreatePlaylist(
              newPlName.trim(),
              newPlSub.trim() || 'Playlist personnelle'
            );
            setNewPlName('');
            setNewPlSub('');
          }}
          className="glass-g1 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={newPlName}
            onChange={(e) => setNewPlName(e.target.value)}
            placeholder="Nom de la nouvelle playlist..."
            className="flex-1 h-10 px-3.5 rounded-xl bg-black/20 border border-white/[0.1] text-[13.5px] text-white placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
          />
          <input
            type="text"
            value={newPlSub}
            onChange={(e) => setNewPlSub(e.target.value)}
            placeholder="Description courte (optionnel)"
            className="flex-1 h-10 px-3.5 rounded-xl bg-black/20 border border-white/[0.1] text-[13.5px] text-white placeholder:text-[#8E98A6] focus:outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="glass-button h-10 px-4 rounded-xl text-[13px] font-medium text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Créer</span>
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {playlists.map((pl) => {
            const selected = pl.id === selectedPlaylistId;
            return (
              <div
                key={pl.id}
                className={`glass-g1 rounded-2xl p-4 flex flex-col gap-3 transition-all ${
                  selected ? 'border-white/30 bg-white/[0.09]' : 'hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-white/12">
                    <Image
                      src={pl.coverUrl}
                      alt={pl.name}
                      fill
                      sizes="64px"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlaylistId(selected ? null : pl.id)
                      }
                      className="text-[15.5px] font-semibold text-[#F4F5F7] truncate block text-left max-w-full hover:underline cursor-pointer"
                    >
                      {pl.name}
                    </button>
                    <p className="text-[12.5px] text-[#8E98A6] truncate mt-0.5">
                      {pl.subtitle}
                    </p>
                    <p className="text-[11.5px] text-[#8E98A6] tabular-nums mt-1">
                      {pl.trackIds.length} titres{pl.isDemo ? ' · Démo' : ' · Locale'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => {
                      if (pl.trackIds[0]) {
                        onPlayTrack(pl.trackIds[0], pl.trackIds);
                      }
                      setSelectedPlaylistId(pl.id);
                    }}
                    className="glass-button h-8 px-3 rounded-lg text-[12.5px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Lire</span>
                  </button>
                  {!pl.isDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePlaylist(pl.id);
                        if (selected) setSelectedPlaylistId(null);
                      }}
                      aria-label={`Supprimer ${pl.name}`}
                      className="p-1.5 rounded-lg text-[#8E98A6] hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {activePl && (
          <div className="glass-g1 rounded-2xl p-4">
            <h2 className="text-[16px] font-semibold text-white mb-3 flex items-center gap-2">
              <ListMusic className="w-4 h-4 text-[#B9C0CA]" />
              <span>{activePl.name}</span>
            </h2>
            {activePlTracks.length === 0 ? (
              <p className="text-[13px] text-[#8E98A6] py-4">
                Ajoutez des titres à cette playlist depuis la Bibliothèque via le bouton « + ».
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-white/[0.06]">
                {activePlTracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onPlayTrack(t.id, activePl.trackIds)}
                    className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-white/[0.05] rounded-xl text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0">
                        <Image
                          src={t.coverUrl}
                          alt={t.title}
                          fill
                          sizes="36px"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-[#F4F5F7] truncate">
                          {t.title}
                        </p>
                        <p className="text-[12px] text-[#8E98A6] truncate">
                          {t.artist}
                        </p>
                      </div>
                    </div>
                    <span className="text-[12px] tabular-nums text-[#8E98A6]">
                      {formatDuration(t.durationSec)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (section === 'albums') {
    const activeAlbumObj = albums.find((a) => a.name === selectedAlbum) ?? null;
    return (
      <div className="pb-32">
        <SectionHeader
          title="Albums"
          subtitle={`${albums.length} albums disponibles`}
          onOpenMobileMenu={onOpenMobileMenu}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
          {albums.map((album) => {
            const isSelected = album.name === selectedAlbum;
            return (
              <button
                key={album.name}
                type="button"
                onClick={() => setSelectedAlbum(isSelected ? null : album.name)}
                className={`group flex flex-col text-left p-2.5 rounded-2xl transition-all cursor-pointer ${
                  isSelected
                    ? 'glass-nav-active'
                    : 'glass-g1-subtle hover:bg-white/[0.07]'
                }`}
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-white/10">
                  <Image
                    src={album.coverUrl}
                    alt={album.name}
                    fill
                    sizes="(max-width: 768px) 45vw, 220px"
                    referrerPolicy="no-referrer"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="mt-2.5 text-[14px] font-medium text-[#F4F5F7] truncate">
                  {album.name}
                </span>
                <span className="text-[12px] text-[#8E98A6] truncate">
                  {album.artist} · {album.tracks.length} titre{album.tracks.length > 1 ? 's' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {activeAlbumObj && (
          <div className="glass-g1 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-[17px] font-semibold text-white">
                  {activeAlbumObj.name}
                </h2>
                <p className="text-[12.5px] text-[#8E98A6]">
                  {activeAlbumObj.artist}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPlayTrack(
                    activeAlbumObj.tracks[0].id,
                    activeAlbumObj.tracks.map((t) => t.id)
                  )
                }
                className="glass-button h-9 px-4 rounded-xl text-[13px] font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Écouter l&apos;album</span>
              </button>
            </div>
            <div className="flex flex-col divide-y divide-white/[0.06]">
              {activeAlbumObj.tracks.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    onPlayTrack(
                      t.id,
                      activeAlbumObj.tracks.map((x) => x.id)
                    )
                  }
                  className="py-2.5 px-2 flex items-center justify-between hover:bg-white/[0.05] rounded-xl text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="text-[12px] tabular-nums text-[#8E98A6] w-5">
                      {idx + 1}
                    </span>
                    <span className="text-[14px] font-medium text-[#F4F5F7] truncate">
                      {t.title}
                    </span>
                  </span>
                  <span className="text-[12.5px] tabular-nums text-[#8E98A6]">
                    {formatDuration(t.durationSec)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'artists') {
    const activeArtistObj =
      artists.find((a) => a.name === selectedArtist) ?? null;
    return (
      <div className="pb-32">
        <SectionHeader
          title="Artistes"
          subtitle={`${artists.length} artistes dans votre bibliothèque`}
          onOpenMobileMenu={onOpenMobileMenu}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
          {artists.map((artist) => {
            const isSelected = artist.name === selectedArtist;
            return (
              <button
                key={artist.name}
                type="button"
                onClick={() =>
                  setSelectedArtist(isSelected ? null : artist.name)
                }
                className={`group glass-g1 rounded-2xl p-4 flex flex-col items-center text-center transition-all cursor-pointer ${
                  isSelected ? 'border-white/30 bg-white/[0.09]' : 'hover:bg-white/[0.07]'
                }`}
              >
                <div className="relative w-24 h-24 rounded-full overflow-hidden border border-white/15 shadow-lg">
                  <Image
                    src={artist.coverUrl}
                    alt={artist.name}
                    fill
                    sizes="96px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <span className="mt-3 text-[14.5px] font-semibold text-[#F4F5F7] truncate max-w-full">
                  {artist.name}
                </span>
                <span className="text-[12px] text-[#8E98A6] mt-0.5 tabular-nums">
                  {artist.tracks.length} titre{artist.tracks.length > 1 ? 's' : ''} · {artist.albums.size} album{artist.albums.size > 1 ? 's' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {activeArtistObj && (
          <div className="glass-g1 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[17px] font-semibold text-white flex items-center gap-2">
                <User className="w-4 h-4 text-[#B9C0CA]" />
                <span>{activeArtistObj.name}</span>
              </h2>
              <button
                type="button"
                onClick={() =>
                  onPlayTrack(
                    activeArtistObj.tracks[0].id,
                    activeArtistObj.tracks.map((t) => t.id)
                  )
                }
                className="glass-button h-9 px-4 rounded-xl text-[13px] font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Tout lire</span>
              </button>
            </div>
            <div className="flex flex-col divide-y divide-white/[0.06]">
              {activeArtistObj.tracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    onPlayTrack(
                      t.id,
                      activeArtistObj.tracks.map((x) => x.id)
                    )
                  }
                  className="py-2.5 px-2 flex items-center justify-between hover:bg-white/[0.05] rounded-xl text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#F4F5F7] truncate">
                      {t.title}
                    </p>
                    <p className="text-[12px] text-[#8E98A6]">{t.album}</p>
                  </div>
                  <span className="text-[12.5px] tabular-nums text-[#8E98A6]">
                    {formatDuration(t.durationSec)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'tracks') {
    const favorites = tracks.filter((t) => t.favorite);
    return (
      <div className="pb-32">
        <SectionHeader
          title="Titres"
          subtitle={`${tracks.length} titres · ${favorites.length} favoris`}
          onOpenMobileMenu={onOpenMobileMenu}
          right={
            <button
              type="button"
              onClick={() => {
                if (tracks[0]) {
                  onPlayTrack(
                    tracks[0].id,
                    tracks.map((t) => t.id)
                  );
                }
              }}
              className="glass-button h-10 px-4 rounded-xl text-[13px] font-medium text-white inline-flex items-center gap-2 self-start cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tout écouter</span>
            </button>
          }
        />

        <div className="glass-g1 rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
          {tracks.map((track) => {
            const active = currentTrackId === track.id;
            return (
              <div
                key={track.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                  active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    active
                      ? onTogglePlay()
                      : onPlayTrack(
                          track.id,
                          tracks.map((t) => t.id)
                        )
                  }
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                >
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
                    <p
                      className={`text-[14px] font-medium truncate ${
                        active
                          ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                          : 'text-[#F4F5F7]'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-[12px] text-[#8E98A6] truncate">
                      {track.artist} · {track.album}
                      {track.source === 'local' ? ' · Local' : ' · Démo'}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track.id)}
                    aria-label="Favori"
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      track.favorite
                        ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]'
                        : 'text-[#8E98A6] hover:text-white'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${track.favorite ? 'fill-current' : ''}`}
                    />
                  </button>
                  <span className="text-[12.5px] tabular-nums text-[#B9C0CA] min-w-[38px] text-right">
                    {formatDuration(track.durationSec)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'downloads') {
    const offlineTracks = tracks.filter((t) => t.status === 'offline');
    return (
      <div className="pb-32">
        <SectionHeader
          title="Téléchargements & Hors ligne"
          subtitle={`${offlineTracks.length} pistes prêtes hors ligne · ${importJobs.length} tâches en file`}
          onOpenMobileMenu={onOpenMobileMenu}
          right={
            <button
              type="button"
              onClick={onTriggerImport}
              className="glass-button h-10 px-4 rounded-xl text-[13px] font-medium text-white inline-flex items-center gap-2 self-start cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Ajouter des fichiers locaux</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-g1 rounded-2xl p-5">
            <h2 className="text-[15.5px] font-semibold text-[#F4F5F7] mb-3.5 flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-emerald-400" />
              <span>Disponibles hors ligne ({offlineTracks.length})</span>
            </h2>
            <div className="flex flex-col gap-2">
              {offlineTracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onPlayTrack(t.id)}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-[#F4F5F7] truncate">
                      {t.title}
                    </p>
                    <p className="text-[12px] text-[#8E98A6] truncate">
                      {t.artist} · {t.source === 'local' ? 'Disponible hors ligne' : 'Démo'}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="glass-g1 rounded-2xl p-5">
            <h2 className="text-[15.5px] font-semibold text-[#F4F5F7] mb-3.5 flex items-center gap-2">
              <Download className="w-4 h-4 text-[#B9C0CA]" />
              <span>Importations</span>
            </h2>
            <div className="flex flex-col gap-3">
              {importJobs.filter(job=>!job.isDemo).map((job) => (
                <div
                  key={job.id}
                  className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-[#F4F5F7]">
                      {job.title}
                    </span>
                    <span className="text-[12px] tabular-nums text-[#B9C0CA]">
                      {job.progress}%
                    </span>
                  </div>
                  <p className="text-[12px] text-[#8E98A6] mt-0.5">
                    {job.message ?? `${job.trackCount} titres`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'stats') {
    const totalPlays = tracks.reduce((acc, t) => acc + t.playCount, 0);
    const totalListeningSec = tracks.reduce(
      (acc, t) => acc + (listeningHistory[t.id]?.seconds??0),
      0
    );
    const localCount = tracks.filter((t) => t.source === 'local').length;
    const artistTotals=new Map<string,number>();
    for(const t of tracks){const sec=listeningHistory[t.id]?.seconds??0;if(sec>0)artistTotals.set(t.artist,(artistTotals.get(t.artist)??0)+sec);}
    const topArtists=[...artistTotals].sort((a,b)=>b[1]-a[1]).slice(0,5);
    const topTracks = [...tracks].filter(t=>!t.isDemo&&t.playCount>0)
      .sort((a, b) => b.playCount - a.playCount)
      .slice(0, 5);

    return (
      <div className="pb-32">
        <SectionHeader
          title="Statistiques"
          subtitle="Activité d'écoute calculée localement à partir de votre bibliothèque"
          onOpenMobileMenu={onOpenMobileMenu}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="glass-g1 rounded-2xl p-5">
            <p className="text-[12px] text-[#8E98A6]">Temps d&apos;écoute mesuré</p>
            <p className="text-[28px] font-semibold text-[#F4F5F7] mt-1 tabular-nums">
              {formatTotalListeningTime(totalListeningSec)}
            </p>
            <p className="text-[12px] text-[#8E98A6] mt-1 tabular-nums">
              {totalPlays} lancements historiques
            </p>
          </div>
          <div className="glass-g1 rounded-2xl p-5">
            <p className="text-[12px] text-[#8E98A6]">Bibliothèque</p>
            <p className="text-[28px] font-semibold text-[#F4F5F7] mt-1 tabular-nums">
              {tracks.length} titres
            </p>
            <p className="text-[12px] text-[#8E98A6] mt-1 tabular-nums">
              {localCount} locaux · {tracks.length - localCount} démo
            </p>
          </div>
          <div className="glass-g1 rounded-2xl p-5">
            <p className="text-[12px] text-[#8E98A6]">Favoris & Playlists</p>
            <p className="text-[28px] font-semibold text-[#F4F5F7] mt-1 tabular-nums">
              {tracks.filter((t) => t.favorite).length} favoris
            </p>
            <p className="text-[12px] text-[#8E98A6] mt-1 tabular-nums">
              {playlists.length} playlists actives
            </p>
          </div>
        </div>

        <p className="text-xs text-white/50 mb-5">Le temps réel est mesuré depuis cette mise à jour. Les anciennes lectures ne sont pas estimées rétroactivement.</p>
        {topArtists.length>0&&<div className="glass-g1 rounded-2xl p-5 mb-5"><h2 className="font-semibold mb-4">Vos artistes les plus écoutés</h2>{topArtists.map(([artist,seconds],i)=><div key={artist} className="tm-stat-artist"><span>{i+1}</span><div><div className="flex justify-between gap-3 text-sm"><strong className="truncate">{artist}</strong><small className="shrink-0 text-white/65">{formatTotalListeningTime(seconds)}</small></div><div className="tm-stat-bar"><i style={{width:(seconds/topArtists[0][1]*100)+'%'}}/></div></div></div>)}</div>}
        <div className="glass-g1 rounded-2xl p-5">
          <h2 className="text-[16px] font-semibold text-[#F4F5F7] mb-3.5">
            Titres les plus écoutés
          </h2>
          <div className="flex flex-col gap-2.5">
            {!topTracks.length&&<p className="text-sm text-white/55">Vos prochaines lectures apparaîtront ici.</p>}
            {topTracks.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onPlayTrack(t.id)}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[13px] tabular-nums text-[#8E98A6] w-5">
                    {idx + 1}
                  </span>
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0">
                    <Image
                      src={t.coverUrl}
                      alt={t.title}
                      fill
                      sizes="40px"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#F4F5F7] truncate">
                      {t.title}
                    </p>
                    <p className="text-[12px] text-[#8E98A6] truncate">
                      {t.artist}
                    </p>
                  </div>
                </div>
                <span className="text-[12.5px] tabular-nums text-[#B9C0CA] shrink-0">
                  {t.playCount} lancements
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Settings View
  return (
    <div className="pb-32">
      <SectionHeader
        title="Paramètres"
        subtitle="Personnalisez votre expérience musicale"
        onOpenMobileMenu={onOpenMobileMenu}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <AppearancePanel value={settings.appearance} onChange={appearance=>onUpdateSettings({appearance})}/>
          <SoundSettingsPanel value={settings.sound} onChange={sound=>onUpdateSettings({sound})}/>
          {/* Offline preferences */}
        <div className="glass-g1 rounded-2xl p-5 flex flex-col gap-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-[15.5px] font-semibold text-white">Mode hors connexion</h2><p className="text-[12.5px] text-white/65 mt-1">Musiques, pochettes et paroles déjà enregistrées restent disponibles. Les recherches automatiques en ligne sont suspendues.</p></div>
            <input type="checkbox" aria-label="Mode hors connexion" checked={Boolean(settings.offlineMode)} onChange={e=>onUpdateSettings({offlineMode:e.target.checked})} className="w-5 h-5 shrink-0 accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))]"/>
          </div>
          <p className="text-[12px] text-white/55">Les paroles et leurs timings sont conservés automatiquement, sans téléchargement supplémentaire à chaque écoute.</p>
        </div>
                {/* Liquid Glass & Playback Preferences */}
        <div className="glass-g1 rounded-2xl p-5 flex flex-col gap-5">
          <h2 className="text-[15.5px] font-semibold text-[#F4F5F7] flex items-center gap-2">
            <Disc3 className="w-4 h-4 text-[#B9C0CA]" />
            <span>Apparence et lecture</span>
          </h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[14px] font-medium text-[#F4F5F7]">
                Mode économie de ressources
              </p>
              <p className="text-[12px] text-[#8E98A6]">
                Réduit les effets visuels pour préserver les performances.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.ecoMode}
              onChange={(e) => onUpdateSettings({ ecoMode: e.target.checked })}
              className="w-5 h-5 accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-[14px] font-medium text-[#F4F5F7]">
                Afficher la traduction des paroles
              </p>
              <p className="text-[12px] text-[#8E98A6]">
                Affiche la traduction lorsqu’elle est disponible.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.showTranslation}
              onChange={(e) =>
                onUpdateSettings({ showTranslation: e.target.checked })
              }
              className="w-5 h-5 accent-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] cursor-pointer"
            />
          </label>

          <div>
            <p className="text-[14px] font-medium text-[#F4F5F7] mb-2">
              Source de paroles prioritaire
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['local', 'Paroles locales uniquement'],
                  ['lrclib', 'Recherche automatique'],
                  ['amll', 'Paroles détaillées'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ preferredLyricsProvider: id })
                  }
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] transition-colors cursor-pointer ${
                    settings.preferredLyricsProvider === id
                      ? 'glass-nav-active text-white font-medium'
                      : 'bg-white/[0.04] text-[#B9C0CA] hover:bg-white/[0.08]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-medium text-[#F4F5F7]">
                Sauvegarder mes données
              </p>
              <p className="text-[12px] text-[#8E98A6]">
                Exporte vos playlists, favoris et réglages hors ligne.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportBackup}
              className="glass-button h-9 px-3.5 rounded-xl text-[12.5px] font-medium text-white shrink-0 cursor-pointer"
            >
              Exporter
            </button>
          </div>
        </div>

        {/* Architecture Extensibility & Keyboard Shortcuts */}
        <div className="flex flex-col gap-5">
          <div className="glass-g1 rounded-2xl p-5">
            <h2 className="text-[15.5px] font-semibold text-[#F4F5F7] mb-3 flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[#B9C0CA]" />
              <span>Raccourcis clavier</span>
            </h2>
            <div className="grid grid-cols-2 gap-2 text-[12.5px] text-[#B9C0CA]">
              {[
                ['Espace', 'Lecture / Pause'],
                ['Ctrl + K', 'Recherche globale'],
                ['Ctrl + F', 'Filtrer la bibliothèque'],
                ['L', 'Ouvrir les paroles'],
                ['← / →', 'Reculer / Avancer 5s'],
                ['M', 'Couper / Activer le son'],
              ].map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03]"
                >
                  <span>{label}</span>
                  <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/[0.08] text-white">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(CollectionViews);
