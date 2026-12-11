export type TrackSource = 'local' | 'demo' | 'youtube_preview';

export type TrackStatus = 'offline' | 'demo' | 'online';

export type NavSection =
  | 'home'
  | 'library'
  | 'playlists'
  | 'artists'
  | 'albums'
  | 'tracks'
  | 'import'
  | 'downloads'
  | 'stats'
  | 'settings';

export type RepeatMode = 'off' | 'all' | 'one';

export interface LyricLine {
  timeMs: number;
  endTimeMs?: number;
  text: string;
  translation?: string;
  romanization?:string;
  words?: {text:string;startMs:number;endMs:number}[];
}

export interface LyricsDocument {
  trackId: string;
  source: 'demo' | 'local_lrc' | 'local_ttml' | 'lrclib' | 'amll';
  synced: boolean;
  offsetMs: number;
  language: string;
  translationLanguage?: string;
  contributors?:string[];
  resolvedTitle?:string;
  resolvedArtist?:string;
  versionNote?:string;
  recordingDurationSec?:number;
  lines: LyricLine[];
}

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface AdaptivePalette {
  accent: RGBColor;
  deep: RGBColor;
  cool: RGBColor;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  coverUrl: string;
  artworkSource?: string;
  artworkReleaseId?: string;
  artworkAnime?:string;
  artworkAnimeId?:number;
  animeIdentity?:{anime:string;theme:string;version:"tv"|"full"|"unknown";source:"AnisongDB"};
  originalTags?: {title:string;artist:string;album:string};
  metadataStatus?: "verified"|"unmatched"|"review"|"error"|"manual";
  metadataSource?:string;
  metadataVersion?:number;
  recognitionRevision?:number;
  acousticAutoCheckedAt?:number;
  animeOutroSkip?:boolean;
  youtubeVideoId?:string;
  youtubeSourceTitle?:string;
  animeVideoAvailable?:boolean;
  genre?:string;
  embeddedGenre?:string;
  genreScanned?:boolean;
  audioLevel?:import("./loudness").TrackLevel;
  audioLevelScanned?:boolean;
  catalogProfile?: {profile:"anime"|"phonk"|"brazilian-funk";source:"AnisongDB"|"MusicBrainz";anime?:string;theme?:string};
  catalogProfileKey?:string;
  catalogProfileCheckedAt?:number;
  visualizerProfile?: "standard"|"phonk"|"brazilian-funk"|"anime";
  releaseDate?:string;
  catalogId?:number;
  source: TrackSource;
  status: TrackStatus;
  favorite: boolean;
  addedAt: number;
  playCount: number;
  fileSizeBytes?: number;
  contentHash?:string;
  mimeType?: string;
  fileName?: string;
  waveform: number[]; // Normalized 0.08..1.0 peaks (64 bars)
  /** Demo harmonic synth preset for real playable demonstration audio */
  demoSynthSeed?: number;
  /** Optional raw LRC content stored alongside local tracks */
  customLrc?: string;
  /** Clearly flag fictional demonstration catalog items */
  isDemo: boolean;
  palette?: AdaptivePalette;
}

export interface Playlist {
  id: string;
  name: string;
  subtitle: string;
  coverUrl: string;
  trackIds: string[];
  createdAt: number;
  isDemo: boolean;
  accentGradient?: string;
}

export interface ImportJob {
  id: string;
  title: string;
  source: 'local' | 'youtube_preview' | 'youtube_audio';
  url?: string;
  coverUrl: string;
  trackCount: number;
  progress: number; // 0..100
  status: 'queued' | 'importing' | 'paused' | 'completed' | 'error';
  message?: string;
  items?: {id:string;title:string;artist:string}[];
  isDemo: boolean;
}

export interface AppSettings {
  appearance?:import("./appearance").Appearance;
  sound?:import("./sound-settings").SoundSettings;
  offlineMode?:boolean;
  acousticAuto?:boolean;
  discordPresence?:boolean;
  discordAppId?:string;
  ecoMode: boolean;
  showTranslation: boolean;
  defaultVolume: number;
  lyricsOffsetMs: number;
  preferredLyricsProvider: 'local' | 'lrclib' | 'amll';
}

export interface PlaybackState {
  currentTrackId: string | null;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  queueIds: string[];
}

/**
 * Extensible persistence contract designed so IndexedDB (Web) can be swapped
 * cleanly for Tauri 2 + Rust + SQLite on Windows without rewriting UI state.
 */
export interface LibraryRepository {
  getAllLocalTracks(): Promise<Track[]>;
  saveLocalTrack(track: Track, audioBlob?: Blob): Promise<void>;
  getTrackAudioBlob(trackId: string): Promise<Blob | null>;
  deleteLocalTrack(trackId: string): Promise<void>;
  getPlaylists(): Promise<Playlist[]>;
  savePlaylist(playlist: Playlist): Promise<void>;
  deletePlaylist(playlistId: string): Promise<void>;
  getFavorites(): Promise<string[]>;
  saveFavorites(trackIds: string[]): Promise<void>;
  getPlayCounts(): Promise<Record<string, number>>;
  savePlayCounts(counts: Record<string, number>): Promise<void>;
  getSettings(): Promise<AppSettings | null>;
  saveSettings(settings: AppSettings): Promise<void>;
  getCustomLyrics(trackId: string): Promise<string | null>;
  saveCustomLyrics(trackId: string, rawLrc: string): Promise<void>;
}
