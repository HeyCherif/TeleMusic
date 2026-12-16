'use client';
import {useEffect,useState} from 'react';
import type {Track} from '@/lib/types';
import {nativeBridge} from './use-native-media';

export interface DesktopIslandExtras {
  lyric?: string;
  favorite?: boolean;
  volume?: number;
}

function readThemePaletteHex(): [string, string] {
  if (typeof document === 'undefined') return ['ec8e6a', '7a64d8'];
  const cs = getComputedStyle(document.documentElement);
  const toHex = (prefix: string, fallback: [number, number, number]) =>
    ['r', 'g', 'b']
      .map((ch, idx) => {
        const raw = Number(cs.getPropertyValue(prefix + ch).trim());
        const v = Number.isFinite(raw) && raw > 0 ? Math.max(0, Math.min(255, Math.round(raw))) : fallback[idx];
        return v.toString(16).padStart(2, '0');
      })
      .join('');
  return [toHex('--accent-', [236, 142, 106]), toHex('--accent-cool-', [122, 100, 216])];
}

export function useDesktopIsland(
  track: Track | null,
  playing: boolean,
  position: number,
  duration: number,
  readSpectrum: (bins: Uint8Array<ArrayBuffer>) => number,
  extras?: DesktopIslandExtras
) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || !playing) return;
    const host = nativeBridge();
    if (!host) return;
    const bins = new Uint8Array(1024);
    const edges = [40, 150, 380, 950, 2800, 8800];
    const timer = window.setInterval(() => {
      const hz = readSpectrum(bins);
      const levels = edges.slice(0, 5).map((f, i) => {
        if (!hz) return 0;
        let sum = 0;
        let count = 0;
        for (let j = Math.max(1, Math.floor(f / hz)); j < Math.min(bins.length, Math.ceil(edges[i + 1] / hz)); j++) {
          sum += bins[j];
          count++;
        }
        return count ? Math.round(sum / count) : 0;
      });
      host.postMessage('island:spectrum:' + levels.join(','));
    }, 45);
    return () => clearInterval(timer);
  }, [open, playing, readSpectrum]);

  useEffect(() => {
    const host = nativeBridge();
    if (!host) return;
    const receive = (e: MessageEvent) => {
      if (e.data === 'island:on') setOpen(true);
      if (e.data === 'island:off') setOpen(false);
    };
    host.addEventListener('message', receive);
    host.postMessage('island:state');
    return () => host.removeEventListener('message', receive);
  }, []);

  const lyric = extras?.lyric ?? '';
  const favorite = Boolean(extras?.favorite);
  const volume = typeof extras?.volume === 'number' ? Math.round(extras.volume * 100) : 78;

  useEffect(() => {
    if (!open) return;
    const [primaryHex, coolHex] = readThemePaletteHex();
    nativeBridge()?.postMessage(
      'island:update:' +
        JSON.stringify({
          title: track?.title || '',
          artist: track?.artist || '',
          album: track?.album || '',
          lyric,
          favorite,
          volume,
          reduced: document.documentElement.dataset.tmMotion !== 'full' || document.documentElement.dataset.ecoMode === 'true',
          primaryHex,
          coolHex,
          playing,
          position,
          duration,
          waveform: track?.waveform?.slice(0, 64) || [],
        })
    );
  }, [
    open,
    track?.id,
    track?.title,
    track?.artist,
    track?.album,
    lyric,
    favorite,
    volume,
    playing,
    Math.floor(position),
    duration,
  ]);

  useEffect(() => {
    if (!open) return;
    const host = nativeBridge();
    const url = track?.coverUrl;
    if (!url) { host?.postMessage('island:art:'); return; }
    let cancelled = false;

    const clear = () => { if (!cancelled) host?.postMessage('island:art:'); };
    const sendFromImage = (img: HTMLImageElement) => {
      if (cancelled || !img.naturalWidth || !img.naturalHeight) return;
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 160;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const side = Math.min(img.naturalWidth, img.naturalHeight);
          ctx.drawImage(
            img,
            (img.naturalWidth - side) / 2,
            (img.naturalHeight - side) / 2,
            side,
            side,
            0,
            0,
            160,
            160
          );
          if (!cancelled) host?.postMessage('island:art:' + c.toDataURL('image/png'));
        }
      } catch { clear(); }
    };

    const existing = [...document.images].find(
      (i) => i.complete && i.naturalWidth > 0 && (i.getAttribute('src') === url || i.src === url)
    );
    if (existing) {
      sendFromImage(existing);
    } else {
      const loader = new window.Image();
      loader.crossOrigin = 'anonymous';
      loader.onload = () => sendFromImage(loader);
      loader.onerror = clear;
      loader.src = url;
    }

    return () => {
      cancelled = true;
    };
  }, [open, track?.id, track?.coverUrl]);
}
