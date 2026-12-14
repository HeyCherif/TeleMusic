export type DynamicIslandStyle = 'island' | 'notch' | 'off';

export interface IslandLyricLine {
  time: number;
  text: string;
}

export interface IslandTrackLike {
  title: string;
  artist: string;
  durationSec?: number;
  duration?: number;
  lyrics?: IslandLyricLine[];
}

function findActiveLyricIndex(lines: IslandLyricLine[], currentTimeSec: number): number {
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentTimeSec + 0.15) active = i;
    else break;
  }
  return active;
}

export interface IslandActivitySummary {
  mode: 'toast' | 'lyric' | 'track';
  primaryText: string;
  secondaryText: string;
  progressRatio: number;
  remainingSeconds: number;
}

/**
 * Pure helper computing what the Liquid Glass Dynamic Island should highlight
 * based on active playback, synced lyrics, and transient notifications.
 */
export function buildIslandActivity(input: {
  track: IslandTrackLike | undefined;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  latestToast?: { message: string; tone: 'info' | 'success' | 'error' } | null;
}): IslandActivitySummary {
  const { track, isPlaying, currentTime, duration, latestToast } = input;
  const safeDuration = Math.max(0, duration || track?.durationSec || track?.duration || 0);
  const clampedTime = Math.max(0, Math.min(safeDuration || currentTime, currentTime));
  const progressRatio = safeDuration > 0 ? Math.max(0, Math.min(1, clampedTime / safeDuration)) : 0;
  const remainingSeconds = Math.max(0, Math.ceil(safeDuration - clampedTime));

  if (latestToast) {
    return {
      mode: 'toast',
      primaryText: latestToast.message,
      secondaryText: track ? `${track.title} · ${track.artist}` : 'TeleMusic',
      progressRatio,
      remainingSeconds,
    };
  }

  if (!track) {
    return {
      mode: 'track',
      primaryText: 'TeleMusic',
      secondaryText: 'Sound in Glass',
      progressRatio: 0,
      remainingSeconds: 0,
    };
  }

  if (isPlaying && track.lyrics && track.lyrics.length > 0) {
    const idx = findActiveLyricIndex(track.lyrics, clampedTime);
    if (idx >= 0 && track.lyrics[idx]?.text) {
      return {
        mode: 'lyric',
        primaryText: track.lyrics[idx].text,
        secondaryText: `${track.title} · ${track.artist}`,
        progressRatio,
        remainingSeconds,
      };
    }
  }

  return {
    mode: 'track',
    primaryText: track.title,
    secondaryText: track.artist,
    progressRatio,
    remainingSeconds,
  };
}

export function nextIslandStyle(current: DynamicIslandStyle): DynamicIslandStyle {
  if (current === 'island') return 'notch';
  if (current === 'notch') return 'island';
  return 'island';
}
