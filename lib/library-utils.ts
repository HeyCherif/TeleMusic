import type { Track } from './types';

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalListeningTime(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours} h ${rem} min` : `${hours} h`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export type SortField = 'title' | 'artist' | 'album' | 'durationSec' | 'addedAt';
export type SortDirection = 'asc' | 'desc';

export function filterAndSortTracks(
  tracks: Track[],
  query: string,
  sourceFilter: 'all' | 'local' | 'demo' | 'favorites' = 'all',
  sortField: SortField = 'addedAt',
  sortDirection: SortDirection = 'asc'
): Track[] {
  const q = query.trim().toLowerCase();

  const filtered = tracks.filter((track) => {
    if (sourceFilter === 'local' && track.source !== 'local') return false;
    if (sourceFilter === 'demo' && !track.isDemo) return false;
    if (sourceFilter === 'favorites' && !track.favorite) return false;

    if (!q) return true;
    return (
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.album.toLowerCase().includes(q)
    );
  });

  const factor = sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    switch (sortField) {
      case 'title':
        return a.title.localeCompare(b.title, 'fr') * factor;
      case 'artist':
        return a.artist.localeCompare(b.artist, 'fr') * factor;
      case 'album':
        return a.album.localeCompare(b.album, 'fr') * factor;
      case 'durationSec':
        return (a.durationSec - b.durationSec) * factor;
      case 'addedAt':
      default:
        return (a.addedAt - b.addedAt) * factor;
    }
  });
}

/**
 * Generates a normalized duplicate key from track metadata & optional file size.
 */
export function getTrackFingerprint(
  title: string,
  artist: string,
  fileSizeBytes?: number
): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const base = `${norm(artist)}::${norm(title)}`;
  return fileSizeBytes ? `${base}::${fileSizeBytes}` : base;
}

export function isDuplicateTrack(
  existing: Track[],
  candidate: { title: string; artist: string; fileSizeBytes?: number }
): boolean {
  const candidateKey = getTrackFingerprint(
    candidate.title,
    candidate.artist,
    candidate.fileSizeBytes
  );
  const candidateMetaKey = getTrackFingerprint(candidate.title, candidate.artist);

  return existing.some((item) => {
    if (
      candidate.fileSizeBytes &&
      item.fileSizeBytes &&
      getTrackFingerprint(item.title, item.artist, item.fileSizeBytes) === candidateKey
    ) {
      return true;
    }
    return (
      item.source === 'local' &&
      getTrackFingerprint(item.title, item.artist) === candidateMetaKey
    );
  });
}

/**
 * Parses common local audio filename patterns like "01 - Artist - Title.mp3" or "Title.flac"
 */
export function parseAudioFileName(fileName: string): {
  title: string;
  artist: string;
  album: string;
} {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const cleaned = withoutExt.replace(/^\d{1,3}[\s._-]+/, '').trim();
  const parts = cleaned.split(/\s+[-–—]\s+/);

  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || 'Artiste local',
      title: parts.slice(1).join(' — ').trim() || cleaned,
      album: 'Importation locale',
    };
  }

  return {
    artist: 'Artiste local',
    title: cleaned || 'Piste locale',
    album: 'Importation locale',
  };
}

export interface ParsedYouTubeUrl {
  valid: boolean;
  playlistId: string | null;
  videoId: string | null;
  kind: 'playlist' | 'video' | 'invalid';
}

/**
 * Validates and extracts playlist / video IDs from YouTube & YouTube Music URLs
 * for the extensible PlaylistImportService.
 */
export function parseYouTubePlaylistUrl(input: string): ParsedYouTubeUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, playlistId: null, videoId: null, kind: 'invalid' };
  }

  let url: URL;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return { valid: false, playlistId: null, videoId: null, kind: 'invalid' };
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const allowedHosts = new Set([
    'youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
  ]);
  if (!allowedHosts.has(host)) {
    return { valid: false, playlistId: null, videoId: null, kind: 'invalid' };
  }

  const playlistId = url.searchParams.get('list');
  const videoId =
    host === 'youtu.be'
      ? url.pathname.replace(/^\//, '').split('/')[0] || null
      : url.searchParams.get('v');

  if (playlistId && (playlistId === 'RDMM' || /^[A-Za-z0-9_-]{8,}$/.test(playlistId))) {
    return { valid: true, playlistId, videoId, kind: 'playlist' };
  }

  if (videoId && /^[A-Za-z0-9_-]{6,}$/.test(videoId)) {
    return { valid: true, playlistId: null, videoId, kind: 'video' };
  }

  return { valid: false, playlistId: null, videoId: null, kind: 'invalid' };
}

/**
 * Generates deterministic, musical-looking SoundGlass waveform peaks (0.12..1.0)
 * when decoding real audio isn't available yet (e.g. demo catalog tracks).
 */
export function generateDeterministicWaveform(seed: number, bars = 68): number[] {
  const peaks: number[] = [];
  let state = (seed * 1664525 + 1013904223) >>> 0;

  for (let i = 0; i < bars; i++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const rand = (state & 0xffff) / 0xffff;
    const pos = i / (bars - 1);
    // Natural song energy envelope (intro -> verse -> chorus swell -> bridge -> outro)
    const envelope =
      0.34 +
      0.32 * Math.sin(pos * Math.PI) +
      0.18 * Math.sin(pos * Math.PI * 3.2 + seed * 0.4) +
      0.1 * Math.cos(pos * Math.PI * 7.5);
    const val = Math.max(0.14, Math.min(1, envelope * (0.55 + rand * 0.65)));
    peaks.push(Number(val.toFixed(3)));
  }

  return peaks;
}

/**
 * Normalizes arbitrary raw PCM amplitude buckets into 0.12..1.0 waveform bars.
 */
export function normalizeWaveformPeaks(rawSamples: number[], targetBars = 68): number[] {
  if (!rawSamples.length) {
    return generateDeterministicWaveform(42, targetBars);
  }

  const bucketSize = Math.max(1, Math.floor(rawSamples.length / targetBars));
  const rawBars: number[] = [];
  let maxPeak = 0.0001;

  for (let i = 0; i < targetBars; i++) {
    const start = i * bucketSize;
    const end = Math.min(rawSamples.length, start + bucketSize);
    let sum = 0;
    for (let j = start; j < end; j++) {
      sum += Math.abs(rawSamples[j]);
    }
    const avg = end > start ? sum / (end - start) : 0;
    rawBars.push(avg);
    if (avg > maxPeak) maxPeak = avg;
  }

  return rawBars.map((bar) =>
    Number(Math.max(0.12, Math.min(1, bar / maxPeak)).toFixed(3))
  );
}
