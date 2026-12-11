import { fetchLyrics } from './music-client';
import { parseYouTubePlaylistUrl } from '../library-utils';
import type { ImportJob, LyricsDocument, Track } from '../types';

/**
 * Extensible architecture layer prepared for:
 * 1. Official YouTube Data API v3 playlist metadata import
 * 2. LRCLIB & AMLL synchronized lyrics adapters
 * 3. Authorized offline downloads queue
 * 4. Tauri 2 + Rust + SQLite Windows desktop bridge
 */

export interface PlaylistImportService {
  readonly providerName: string;
  validateUrl(url: string): { valid: boolean; reason?: string; playlistId?: string | null };
  createPreviewJob(url: string): ImportJob;
}

export interface ExternalLyricsProvider {
  readonly id: 'lrclib' | 'amll';
  readonly label: string;
  readonly configured: boolean;
  fetchSyncedLyrics(track: Pick<Track, 'title' | 'artist' | 'album' | 'durationSec'>): Promise<LyricsDocument | null>;
}

export interface DesktopStorageBridge {
  readonly runtime: 'web-indexeddb' | 'tauri-sqlite';
  readonly supportsNativeFolderWatch: boolean;
  readonly supportsNativeAudioDecoder: boolean;
}

export const youtubeImportAdapter: PlaylistImportService = {
  providerName: 'YouTube Data API v3',

  validateUrl(url: string) {
    const parsed = parseYouTubePlaylistUrl(url);
    if (!parsed.valid) {
      return {
        valid: false,
        reason: 'Saisissez une URL YouTube ou YouTube Music valide (ex. ?list=PL...).',
      };
    }
    return {
      valid: true,
      playlistId: parsed.playlistId ?? parsed.videoId,
    };
  },

  createPreviewJob(url: string): ImportJob {
    const parsed = parseYouTubePlaylistUrl(url);
    const shortCode = (parsed.playlistId ?? parsed.videoId ?? 'DEMO').slice(0, 10);
    return {
      id: `yt-preview-${Date.now()}`,
      title: parsed.kind === 'playlist' ? `Playlist YouTube (${shortCode})` : `Piste YouTube (${shortCode})`,
      source: 'youtube_preview',
      url: url.trim(),
      coverUrl: '/covers/reflets.jpg',
      trackCount: parsed.kind === 'playlist' ? 18 : 1,
      progress: 0,
      status: 'queued',
      message: 'Aperçu métadonnées · Connecteur YouTube Data API requis pour l’import réel',
      isDemo: true,
    };
  },
};

export const externalLyricsProviders: ExternalLyricsProvider[] = [
  {
    id: 'lrclib',
    label: 'LRCLIB (LRC synchronisé)',
    configured: true,
    async fetchSyncedLyrics(track) {
      return fetchLyrics({...track, id:'external'} as Track);
    },
  },
  {
    id: 'amll',
    label: 'AMLL (TTML syllabe par syllabe)',
    configured: false,
    async fetchSyncedLyrics() {
      // Ready to connect to AMLL TTML repository & feed parseTtml()
      return null;
    },
  },
];

export function detectDesktopBridge(): DesktopStorageBridge {
  const isTauri =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);

  return {
    runtime: isTauri ? 'tauri-sqlite' : 'web-indexeddb',
    supportsNativeFolderWatch: isTauri,
    supportsNativeAudioDecoder: isTauri,
  };
}
