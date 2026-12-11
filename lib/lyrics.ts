import type { LyricLine, LyricsDocument } from './types';

const LRC_TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function parseTimestampMs(minutes: string, seconds: string, fraction?: string): number {
  const min = Number.parseInt(minutes, 10);
  const sec = Number.parseInt(seconds, 10);
  let ms = 0;
  if (fraction) {
    if (fraction.length === 1) ms = Number.parseInt(fraction, 10) * 100;
    else if (fraction.length === 2) ms = Number.parseInt(fraction, 10) * 10;
    else ms = Number.parseInt(fraction.slice(0, 3), 10);
  }
  return (min * 60 + sec) * 1000 + ms;
}

/**
 * Parses standard & enhanced LRC text into sorted timed lyric lines.
 * Supports multiple timestamps per line (e.g. [00:12.50][01:04.20]Refrain)
 * and bilingual translation pairing when two lines share the exact same timestamp.
 */
export function parseLrc(raw: string): { lines: LyricLine[]; offsetMs: number; synced: boolean } {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { lines: [], offsetMs: 0, synced: false };
  }

  let offsetMs = 0;
  const timedEntries: Array<{ timeMs: number; text: string }> = [];
  const plainLines: string[] = [];

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const offsetMatch = line.match(/^\[offset:\s*([+-]?\d+)\s*\]$/i);
    if (offsetMatch) {
      offsetMs = Number.parseInt(offsetMatch[1], 10) || 0;
      continue;
    }

    // Ignore metadata tags like [ar:...], [ti:...], [al:...]
    if (/^\[(?:ar|ti|al|by|length|re|ve):.*\]$/i.test(line)) {
      continue;
    }

    LRC_TIMESTAMP_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = LRC_TIMESTAMP_RE.exec(line)) !== null) {
      timestamps.push(parseTimestampMs(match[1], match[2], match[3]));
    }

    const text = line.replace(LRC_TIMESTAMP_RE, '').trim();
    if (timestamps.length > 0) {
      if (text) {
        for (const timeMs of timestamps) {
          timedEntries.push({ timeMs, text });
        }
      }
    } else if (text) {
      plainLines.push(text);
    }
  }

  if (timedEntries.length === 0) {
    return {
      lines: plainLines.map((text, idx) => ({
        timeMs: idx * 4000,
        text,
      })),
      offsetMs,
      synced: false,
    };
  }

  timedEntries.sort((a, b) => a.timeMs - b.timeMs);

  // Merge exact duplicate timestamps into primary text + translation (standard bilingual LRC convention)
  const merged: LyricLine[] = [];
  for (const entry of timedEntries) {
    const prev = merged[merged.length - 1];
    if (prev && prev.timeMs === entry.timeMs && !prev.translation) {
      prev.translation = entry.text;
    } else {
      merged.push({ timeMs: entry.timeMs, text: entry.text });
    }
  }

  // Compute endTimeMs for smooth phrase timing
  for (let i = 0; i < merged.length; i++) {
    const next = merged[i + 1];
    if (next) {
      merged[i].endTimeMs = next.timeMs;
    }
  }

  return { lines: merged, offsetMs, synced: true };
}

export function parseTtmlClock(clock: string): number | null {
  const trimmed = clock.trim();
  const hms = trimmed.match(/^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (hms) {
    const h = Number.parseInt(hms[1], 10);
    const m = Number.parseInt(hms[2], 10);
    const s = Number.parseInt(hms[3], 10);
    const ms = hms[4] ? Number.parseInt(hms[4].padEnd(3, '0').slice(0, 3), 10) : 0;
    return ((h * 60 + m) * 60 + s) * 1000 + ms;
  }
  const msFormat = trimmed.match(/^(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (msFormat) {
    return parseTimestampMs(msFormat[1], msFormat[2], msFormat[3]);
  }
  const secOnly = trimmed.match(/^(\d+(?:\.\d+)?)s$/);
  if (secOnly) {
    return Math.round(Number.parseFloat(secOnly[1]) * 1000);
  }
  return null;
}

/**
 * Parses Apple Music / AMLL style TTML XML paragraphs (<p begin="..." end="...">...</p>)
 */
export function parseTtml(xml: string): { lines: LyricLine[]; synced: boolean } {
  const pTagRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  const lines: LyricLine[] = [];
  let match: RegExpExecArray | null;

  while ((match = pTagRe.exec(xml)) !== null) {
    const attrs = match[1];
    const decode = (v:string) => v.replace(/&(?:amp|lt|gt|quot|apos|#39);/g, entity => (({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"}) as Record<string,string>)[entity] || entity);
    // Preserve native auxiliary lyrics rather than mixing them into the sung text.
    let romanization:string|undefined,translation:string|undefined;
    const primary=match[2].replace(/<span\b([^>]*)>([^<]*)<\/span>/gi,(full,attrs,body)=>{
      const role=attrs.match(/\bttm:role=["']([^"']+)["']/i)?.[1];
      if(role==='x-roman'){romanization=decode(body).trim();return '';}
      if(role==='x-translation'){translation=decode(body).trim();return '';}
      return full;
    });
    const inner = decode(primary.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    const words: NonNullable<LyricLine['words']> = [];
    for (const span of primary.matchAll(/<span\b([^>]*)>([^<]*)<\/span>/gi)) {
      const start=span[1].match(/\bbegin="([^"]+)"/i);
      const end=span[1].match(/\bend="([^"]+)"/i);
      const startMs=start?parseTtmlClock(start[1]):null;
      const endMs=end?parseTtmlClock(end[1]):null;
      if(startMs!==null && endMs!==null && endMs>startMs && span[2].trim())
        words.push({text:decode(span[2]),startMs,endMs});
    }
    if (!inner) continue;

    const beginMatch = attrs.match(/\bbegin="([^"]+)"/i);
    const endMatch = attrs.match(/\bend="([^"]+)"/i);
    const beginMs = beginMatch ? parseTtmlClock(beginMatch[1]) : null;
    const endMs = endMatch ? parseTtmlClock(endMatch[1]) : null;

    if (beginMs !== null) {
      lines.push({
        timeMs: beginMs,
        endTimeMs: endMs ?? undefined,
        text: inner,
        romanization,translation,
        words: words.length ? words : undefined,
      });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return { lines, synced: lines.length > 0 };
}

/**
 * Resolves the active lyric index for a given playback time in ms,
 * honoring user/track offsetMs (positive offset shifts lyrics earlier).
 */
export function getActiveLyricIndex(
  lines: LyricLine[],
  currentTimeMs: number,
  offsetMs = 0
): number {
  if (!lines.length) return -1;

  const adjustedTime = currentTimeMs + offsetMs;
  if (adjustedTime < lines[0].timeMs) {
    return 0;
  }

  let low = 0;
  let high = lines.length - 1;
  let active = 0;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].timeMs <= adjustedTime) {
      active = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return active;
}

export function buildLyricsDocument(
  trackId: string,
  rawContent: string,
  source: LyricsDocument['source'] = 'local_lrc'
): LyricsDocument {
  const isXml = rawContent.trimStart().startsWith('<');
  if (isXml) {
    const parsed = parseTtml(rawContent);
    return {
      trackId,
      source: source==='amll'?'amll':'local_ttml',
      synced: parsed.synced,
      offsetMs: 0,
      language: 'fr',
      lines: parsed.lines,
    };
  }
  const parsed = parseLrc(rawContent);
  return {
    trackId,
    source,
    synced: parsed.synced,
    offsetMs: parsed.offsetMs,
    language: 'fr',
    translationLanguage: parsed.lines.some((l) => Boolean(l.translation)) ? 'EN' : undefined,
    lines: parsed.lines,
  };
}
