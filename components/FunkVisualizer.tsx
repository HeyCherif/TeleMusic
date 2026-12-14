'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Crown,
  Disc3,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { Track } from '@/lib/types';

interface FunkVisualizerProps {
  embedded?: boolean;
  track: Track;
  isPlaying: boolean;
  currentTimeSec: number;
  readAudioTime: () => number;
  readSpectrum: (bins: Uint8Array<ArrayBuffer>, transient?: boolean, rhythm?: Float32Array) => number;
  reduceMotion?: boolean;
  onTogglePlay?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

function readThemePalette(): { primary: string; secondary: string; ambient: string; hex: string } {
  if (typeof document === 'undefined') {
    return { primary: '246 185 59', secondary: '225 45 57', ambient: '86 52 12', hex: '#F6B93B' };
  }
  const cs = getComputedStyle(document.documentElement);
  const channel = (prefix: string, fallback: string) =>
    ['r', 'g', 'b']
      .map((c, idx) => cs.getPropertyValue(prefix + c).trim() || fallback.split(' ')[idx])
      .join(' ');
  return {
    primary: channel('--accent-', '246 185 59'),
    secondary: channel('--accent-cool-', '225 45 57'),
    ambient: channel('--accent-deep-', '86 52 12'),
    hex: cs.getPropertyValue('--accent-hex').trim() || '#F6B93B',
  };
}

function sampleDetailedSpectrum(
  readSpectrum: FunkVisualizerProps['readSpectrum'],
  rawFft: Uint8Array<ArrayBuffer>,
  bandCount = 128
): number[] {
  const out = new Array<number>(bandCount).fill(0);
  const hzPerBin = readSpectrum(rawFft);
  if (!hzPerBin) return out;
  const maxHz = 14000;
  for (let i = 0; i < bandCount; i++) {
    const t0 = i / bandCount;
    const t1 = (i + 1) / bandCount;
    const f0 = 28 * Math.pow(maxHz / 28, t0);
    const f1 = 28 * Math.pow(maxHz / 28, t1);
    const b0 = Math.max(1, Math.floor(f0 / hzPerBin));
    const b1 = Math.min(rawFft.length - 1, Math.max(b0, Math.ceil(f1 / hzPerBin)));
    let sum = 0;
    for (let b = b0; b <= b1; b++) sum += rawFft[b] / 255;
    out[i] = Math.min(1, sum / (b1 - b0 + 1));
  }
  return out;
}

import {
  INITIAL_FUNK_STATE,
  analyzeFunkAudioFrame,
  buildMirroredCircularSpectrum,
  createEmberParticles,
  formatFunkTimer,
  stepEmberParticles,
  type EmberParticle,
  type FunkCenterMode,
  type FunkReactiveState,
  type FunkSensitivity,
  type FunkThemeMode,
} from '@/lib/funk-visualizer-utils';

function traceSmoothClosedRing(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>
) {
  const n = pts.length;
  if (n < 3) return;
  const firstMidX = (pts[n - 1].x + pts[0].x) * 0.5;
  const firstMidY = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(firstMidX, firstMidY);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

function drawGoldEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  primaryRgb: [number, number, number],
  goldMode: boolean,
  punch: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  const grad = ctx.createLinearGradient(0, -radius * 0.7, 0, radius * 0.7);
  if (goldMode) {
    grad.addColorStop(0, '#FFF5C2');
    grad.addColorStop(0.28, '#F8C646');
    grad.addColorStop(0.62, '#C88412');
    grad.addColorStop(1, '#7D4B06');
  } else {
    const [r, g, b] = primaryRgb;
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.32, `rgb(${Math.min(255, r + 35)}, ${Math.min(255, g + 35)}, ${Math.min(255, b + 35)})`);
    grad.addColorStop(0.72, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(1, `rgb(${Math.floor(r * 0.45)}, ${Math.floor(g * 0.45)}, ${Math.floor(b * 0.45)})`);
  }

  ctx.shadowColor = goldMode
    ? `rgba(246, 185, 59, ${0.42 + punch * 0.45})`
    : `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${0.42 + punch * 0.45})`;
  ctx.shadowBlur = 12 + punch * 18;

  const cw = radius * 0.62;
  const ch = radius * 0.3;
  const crownBaseY = -radius * 0.24;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-cw * 0.56, crownBaseY);
  ctx.lineTo(-cw * 0.72, crownBaseY - ch * 0.92);
  ctx.lineTo(-cw * 0.28, crownBaseY - ch * 0.42);
  ctx.lineTo(0, crownBaseY - ch * 1.18);
  ctx.lineTo(cw * 0.28, crownBaseY - ch * 0.42);
  ctx.lineTo(cw * 0.72, crownBaseY - ch * 0.92);
  ctx.lineTo(cw * 0.56, crownBaseY);
  ctx.closePath();
  ctx.fill();

  const dotR = Math.max(1.8, radius * 0.042);
  const tips = [
    { x: -cw * 0.72, y: crownBaseY - ch * 1.04 },
    { x: 0, y: crownBaseY - ch * 1.32 },
    { x: cw * 0.72, y: crownBaseY - ch * 1.04 },
  ];
  for (const pt of tips) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  const sw = radius * 0.68;
  const sh = radius * 0.72;
  const topY = -radius * 0.14;
  ctx.beginPath();
  ctx.moveTo(-sw * 0.85, topY);
  ctx.lineTo(sw * 0.85, topY);
  ctx.lineTo(sw * 0.68, topY + sh * 0.58);
  ctx.lineTo(0, topY + sh * 1.02);
  ctx.lineTo(-sw * 0.68, topY + sh * 0.58);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 8, 12, 0.88)';
  ctx.fill();
  ctx.lineWidth = Math.max(2, radius * 0.055);
  ctx.strokeStyle = grad;
  ctx.stroke();

  ctx.fillStyle = grad;
  ctx.font = `900 ${Math.round(radius * 0.52)}px "Manrope", "Inter", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TM', 0, topY + sh * 0.44);

  ctx.restore();
}

function drawPlasmaSmokeRibbons(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase: number,
  bass: number,
  punch: number,
  primaryRgb: [number, number, number],
  goldMode: boolean
) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const [r, g, b] = goldMode ? [246, 182, 46] : primaryRgb;
  const [rHot, gHot, bHot] = goldMode
    ? [255, 224, 122]
    : [Math.min(255, r + 40), Math.min(255, g + 40), Math.min(255, b + 40)];

  const energy = 0.55 + bass * 0.72 + punch * 0.65;
  const minDim = Math.min(w, h);

  const cubicPoint = (
    t: number,
    p0: { x: number; y: number },
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    p3: { x: number; y: number }
  ) => {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
  };

  const trails = [
    [
      { x: w * 0.24 + Math.sin(phase * 0.55) * minDim * 0.08, y: -h * 0.02 },
      {
        x: w * 0.44 + Math.cos(phase * 0.75) * minDim * (0.09 + bass * 0.05),
        y: h * 0.16 + Math.sin(phase * 0.8) * minDim * 0.05,
      },
      {
        x: w * 0.22 + Math.sin(phase * 0.95) * minDim * (0.1 + punch * 0.05),
        y: h * 0.36 + Math.cos(phase * 0.7) * minDim * 0.05,
      },
      {
        x: w * 0.43 + Math.cos(phase * 1.1) * minDim * 0.07,
        y: h * 0.5 + Math.sin(phase * 0.9) * minDim * 0.04,
      },
    ],
    [
      { x: w * 0.74 + Math.cos(phase * 0.6) * minDim * 0.08, y: h * 1.02 },
      {
        x: w * 0.56 + Math.sin(phase * 0.8) * minDim * (0.09 + bass * 0.05),
        y: h * 0.84 + Math.cos(phase * 0.75) * minDim * 0.05,
      },
      {
        x: w * 0.72 + Math.cos(phase * 1.0) * minDim * (0.09 + punch * 0.05),
        y: h * 0.66 + Math.sin(phase * 0.85) * minDim * 0.04,
      },
      {
        x: w * 0.55 + Math.sin(phase * 1.15) * minDim * 0.07,
        y: h * 0.53 + Math.cos(phase * 0.95) * minDim * 0.04,
      },
    ],
  ];

  const steps = 22;
  for (const [p0, p1, p2, p3] of trails) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pt = cubicPoint(t, p0, p1, p2, p3);
      const wave = 0.72 + 0.34 * Math.sin(t * Math.PI * 2.5 - phase * 1.8);
      const puffR = minDim * (0.075 + bass * 0.032 + punch * 0.022) * wave;
      const taper = Math.sin(t * Math.PI * 0.92 + 0.12);
      const a = Math.min(0.24, 0.115 * energy * taper);

      const grad = ctx.createRadialGradient(pt.x, pt.y, puffR * 0.06, pt.x, pt.y, puffR);
      grad.addColorStop(0, `rgba(${rHot}, ${gHot}, ${bHot}, ${a * 1.25})`);
      grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, ${a * 0.78})`);
      grad.addColorStop(0.75, `rgba(${Math.floor(r * 0.52)}, ${Math.floor(g * 0.36)}, 4, ${a * 0.25})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, puffR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawGoldDigitalClock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  fontSize: number,
  timeText: string,
  primaryRgb: [number, number, number],
  goldMode: boolean,
  punch: number
) {
  ctx.save();
  ctx.font = `900 ${Math.round(fontSize)}px "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const grad = ctx.createLinearGradient(cx, y - fontSize * 0.52, cx, y + fontSize * 0.52);
  if (goldMode) {
    grad.addColorStop(0, '#FFF8D4');
    grad.addColorStop(0.3, '#F8CA4D');
    grad.addColorStop(0.66, '#BD790E');
    grad.addColorStop(1, '#683D04');
  } else {
    const [r, g, b] = primaryRgb;
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.4, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(1, `rgb(${Math.floor(r * 0.48)}, ${Math.floor(g * 0.48)}, ${Math.floor(b * 0.48)})`);
  }

  ctx.shadowColor = goldMode
    ? `rgba(246, 185, 59, ${0.48 + punch * 0.5})`
    : `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${0.48 + punch * 0.5})`;
  ctx.shadowBlur = 12 + punch * 20;

  ctx.lineWidth = Math.max(3, fontSize * 0.11);
  ctx.strokeStyle = 'rgba(16, 10, 2, 0.92)';
  ctx.strokeText(timeText, cx, y);

  ctx.fillStyle = grad;
  ctx.fillText(timeText, cx, y);

  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
  ctx.strokeStyle = goldMode ? 'rgba(255, 248, 210, 0.72)' : 'rgba(255, 255, 255, 0.65)';
  ctx.strokeText(timeText, cx, y - 0.6);
  ctx.restore();
}

export function FunkVisualizer({
  embedded = false,
  track,
  isPlaying,
  currentTimeSec,
  readAudioTime,
  readSpectrum,
  reduceMotion = false,
  onTogglePlay,
  onPrev,
  onNext,
}: FunkVisualizerProps) {
  const [sensitivity, setSensitivity] = useState<FunkSensitivity>('high');
  const [themeMode, setThemeMode] = useState<FunkThemeMode>('gold');
  const [centerMode, setCenterMode] = useState<FunkCenterMode>('emblem');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverImageRef = useRef<HTMLImageElement | null>(null);

  const propsRef = useRef({
    isPlaying,
    currentTime: currentTimeSec,
    reduceMotion,
    sensitivity,
    themeMode,
    centerMode,
    readAudioTime,
    readSpectrum,
    palette: readThemePalette(),
    bpm: 122,
    isFunkCharacter: track?.visualizerProfile === 'brazilian-funk' || track?.visualizerProfile === 'phonk',
  });

  useEffect(() => {
    propsRef.current = {
      isPlaying,
      currentTime: currentTimeSec,
      reduceMotion,
      sensitivity,
      themeMode,
      centerMode,
      readAudioTime,
      readSpectrum,
      palette: readThemePalette(),
      bpm: 122,
      isFunkCharacter: track?.visualizerProfile === 'brazilian-funk' || track?.visualizerProfile === 'phonk',
    };
  }, [isPlaying, currentTimeSec, reduceMotion, sensitivity, themeMode, centerMode, track, readAudioTime, readSpectrum]);

  useEffect(() => {
    if (!track?.coverUrl) {
      coverImageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      coverImageRef.current = img;
    };
    img.onerror = () => {
      coverImageRef.current = null;
    };
    img.src = track.coverUrl;
  }, [track?.coverUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let active = true;
    let lastTs = performance.now();
    let reactiveState: FunkReactiveState = { ...INITIAL_FUNK_STATE };
    let prevRing: number[] = new Array(72).fill(0);
    let particles: EmberParticle[] = createEmberParticles(76, 8082026);
    const rawFft = new Uint8Array(1024);

    const draw = (nowTs: number) => {
      if (!active) return;
      const dt = Math.max(0.004, Math.min(0.05, (nowTs - lastTs) / 1000));
      lastTs = nowTs;

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(240, rect.width);
        const h = Math.max(240, rect.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const {
            isPlaying: playing,
            currentTime: curTime,
            reduceMotion: reduced,
            sensitivity: sens,
            themeMode: tMode,
            centerMode: cMode,
            palette,
            bpm,
            isFunkCharacter,
          } = propsRef.current;

          const goldMode = tMode === 'gold';
          const parsedRgb = palette.primary.split(' ').map(Number);
          const primaryRgb: [number, number, number] = [
            parsedRgb[0] || 246,
            parsedRgb[1] || 185,
            parsedRgb[2] || 59,
          ];

          const rawBins = sampleDetailedSpectrum(propsRef.current.readSpectrum, rawFft, 128);
          let sumEnergy = 0;
          for (let i = 0; i < rawBins.length; i++) sumEnergy += rawBins[i];

          if (playing && sumEnergy < 0.05) {
            const beatSec = 60 / Math.max(70, bpm);
            const stepPos = (nowTs / 1000) / (beatSec / 4);
            const stepIdx = Math.floor(stepPos) % 16;
            const stepFrac = stepPos - Math.floor(stepPos);
            const kickPattern = isFunkCharacter
              ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0]
              : [1, 0, 0, 0, 0.4, 0, 0, 0, 0.85, 0, 0, 0, 0.45, 0, 0.3, 0];
            const kickEnv = kickPattern[stepIdx] * Math.exp(-stepFrac * 5.2);
            const midEnv = (stepIdx % 2 === 0 ? 0.52 : 0.25) * Math.exp(-stepFrac * 4.5);
            const highEnv = (stepIdx % 4 === 2 ? 0.65 : 0.22) * Math.exp(-stepFrac * 7.0);

            for (let i = 0; i < 128; i++) {
              const t = i / 127;
              if (t < 0.22) {
                rawBins[i] = Math.min(1, kickEnv * (0.95 - t * 1.4));
              } else if (t < 0.6) {
                rawBins[i] = Math.min(1, midEnv * (0.65 + 0.35 * Math.sin(nowTs * 0.012 + i * 0.45)));
              } else {
                rawBins[i] = Math.min(1, highEnv * (0.55 + 0.45 * Math.cos(nowTs * 0.019 + i * 0.7)));
              }
            }
          }

          reactiveState = analyzeFunkAudioFrame(rawBins, reactiveState, sens, dt, playing);
          const ring = buildMirroredCircularSpectrum(
            rawBins,
            72,
            sens,
            reactiveState.beatPunch,
            prevRing
          );
          prevRing = ring;

          if (!reduced) {
            particles = stepEmberParticles(
              particles,
              dt,
              reactiveState.bass,
              reactiveState.beatPunch
            );
          }

          ctx.fillStyle = '#030304';
          ctx.fillRect(0, 0, w, h);

          const cx = w * 0.5;
          const cy = h * (embedded ? 0.5 : 0.51);
          const minDim = Math.min(w, h);
          const baseRadius = Math.max(
            38,
            Math.min(minDim * (embedded ? 0.165 : 0.15), 90)
          );

          const [ar, ag, ab] = goldMode ? [246, 185, 59] : primaryRgb;
          const coreGlow = ctx.createRadialGradient(
            cx,
            cy,
            baseRadius * 0.3,
            cx,
            cy,
            minDim * 0.68
          );
          coreGlow.addColorStop(
            0,
            `rgba(${ar}, ${ag}, ${ab}, ${0.09 + reactiveState.subBass * 0.16 + reactiveState.beatPunch * 0.12})`
          );
          coreGlow.addColorStop(0.5, `rgba(${Math.floor(ar * 0.4)}, ${Math.floor(ag * 0.3)}, 8, 0.05)`);
          coreGlow.addColorStop(1, 'rgba(3, 3, 4, 0)');
          ctx.fillStyle = coreGlow;
          ctx.fillRect(0, 0, w, h);

          drawPlasmaSmokeRibbons(
            ctx,
            w,
            h,
            reactiveState.phase,
            reactiveState.bass,
            reactiveState.beatPunch,
            primaryRgb,
            goldMode
          );

          const angleRad = -1.01;
          const cosA = Math.cos(angleRad);
          const sinA = Math.sin(angleRad);
          const streakScale = playing
            ? 0.65 + reactiveState.bass * 2.1 + reactiveState.beatPunch * 2.4
            : 0.35;

          ctx.save();
          ctx.lineCap = 'round';
          for (const p of particles) {
            const px = p.x * w;
            const py = p.y * h;
            const len = p.length * p.depth * streakScale;
            const x2 = px - cosA * len;
            const y2 = py - sinA * len;

            const emberAlpha = Math.min(1, p.alpha * (0.55 + reactiveState.beatPunch * 0.65));
            const color =
              p.colorKind === 'red'
                ? `rgba(232, 38, 52, ${emberAlpha})`
                : p.colorKind === 'white'
                  ? `rgba(255, 255, 255, ${emberAlpha * 0.92})`
                  : goldMode
                    ? `rgba(248, 202, 74, ${emberAlpha})`
                    : `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${emberAlpha})`;

            ctx.strokeStyle = color;
            ctx.lineWidth = p.thickness * (0.8 + reactiveState.beatPunch * 0.45);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.restore();

          const shakeX = reduced ? 0 : reactiveState.shakeX;
          const shakeY = reduced ? 0 : reactiveState.shakeY;
          const tilt = reduced ? 0 : reactiveState.tiltRad;
          const punchedRadius = baseRadius * (reduced ? 1 : reactiveState.medallionScale);
          const availableTopHeadroom = Math.max(28, cy - 62 - punchedRadius);
          const maxSpoke = playing
            ? Math.min(baseRadius * 0.98, availableTopHeadroom / 1.55)
            : baseRadius * 0.16;

          const outerPts: Array<{ x: number; y: number }> = [];
          const innerPts: Array<{ x: number; y: number }> = [];
          const count = ring.length;

          for (let i = 0; i < count; i++) {
            const theta = -Math.PI * 0.5 + (i / count) * Math.PI * 2;
            const idleRipple = playing
              ? 0
              : 0.035 + 0.025 * Math.sin(reactiveState.phase * 2.2 + i * 0.35);
            const mag = ring[i] + idleRipple;
            const outerR = punchedRadius + 4 + mag * maxSpoke;
            const hollowGap = 4.5 + Math.min(10.5, mag * 8.2);
            const innerR = Math.max(punchedRadius + 1.5, outerR - hollowGap);

            outerPts.push({
              x: Math.cos(theta) * outerR,
              y: Math.sin(theta) * outerR,
            });
            innerPts.push({
              x: Math.cos(theta) * innerR,
              y: Math.sin(theta) * innerR,
            });
          }

          if (w > h * 1.12) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(2.55, 2.55);
            ctx.globalAlpha = 0.08 + reactiveState.beatPunch * 0.07;
            traceSmoothClosedRing(ctx, outerPts);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(cx + shakeX, cy + shakeY);
          ctx.rotate(tilt);

          if (!reduced && reactiveState.beatPunch > 0.52) {
            const splitOffset = (reactiveState.beatPunch - 0.52) * 8.5;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.translate(-splitOffset, 0);
            traceSmoothClosedRing(ctx, outerPts);
            ctx.strokeStyle = 'rgba(236, 40, 56, 0.55)';
            ctx.lineWidth = 3.2;
            ctx.stroke();

            ctx.translate(splitOffset * 2, 0);
            traceSmoothClosedRing(ctx, outerPts);
            ctx.strokeStyle = goldMode
              ? 'rgba(248, 200, 72, 0.55)'
              : `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, 0.55)`;
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.restore();
          }

          traceSmoothClosedRing(ctx, outerPts);
          ctx.fillStyle = 'rgba(4, 4, 6, 0.92)';
          ctx.fill();

          ctx.save();
          traceSmoothClosedRing(ctx, outerPts);
          ctx.shadowColor = `rgba(255, 255, 255, ${0.55 + reactiveState.beatPunch * 0.45})`;
          ctx.shadowBlur = 14 + reactiveState.beatPunch * 22;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6 + reactiveState.subBass * 3.8 + reactiveState.beatPunch * 2.2;
          ctx.stroke();
          ctx.restore();

          ctx.save();
          traceSmoothClosedRing(ctx, innerPts);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.lineWidth = 1.6 + reactiveState.bass * 2.2;
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, punchedRadius, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();

          ctx.fillStyle = '#050507';
          ctx.fillRect(-punchedRadius, -punchedRadius, punchedRadius * 2, punchedRadius * 2);

          if (cMode === 'cover' && coverImageRef.current) {
            const img = coverImageRef.current;
            const imgScale = Math.max(
              (punchedRadius * 2) / Math.max(1, img.naturalWidth),
              (punchedRadius * 2) / Math.max(1, img.naturalHeight)
            );
            const dw = img.naturalWidth * imgScale;
            const dh = img.naturalHeight * imgScale;
            ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
            const vig = ctx.createRadialGradient(0, 0, punchedRadius * 0.25, 0, 0, punchedRadius);
            vig.addColorStop(0, 'rgba(0, 0, 0, 0.05)');
            vig.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
            ctx.fillStyle = vig;
            ctx.fillRect(-punchedRadius, -punchedRadius, punchedRadius * 2, punchedRadius * 2);
          } else {
            const sheenX = Math.sin(reactiveState.phase * 1.15) * punchedRadius * 0.55;
            const sheenY = Math.cos(reactiveState.phase * 0.85) * punchedRadius * 0.45;
            const sheen = ctx.createRadialGradient(
              sheenX - punchedRadius * 0.28,
              sheenY,
              punchedRadius * 0.08,
              sheenX,
              sheenY,
              punchedRadius * 0.92
            );
            sheen.addColorStop(
              0,
              `rgba(${ar}, ${ag}, ${ab}, ${0.34 + reactiveState.beatPunch * 0.34})`
            );
            sheen.addColorStop(0.45, `rgba(${ar}, ${ag}, ${ab}, 0.08)`);
            sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(-punchedRadius, -punchedRadius, punchedRadius * 2, punchedRadius * 2);

            drawGoldEmblem(
              ctx,
              0,
              0,
              punchedRadius * 0.72,
              primaryRgb,
              goldMode,
              reactiveState.beatPunch
            );
          }

          const spec = ctx.createLinearGradient(0, -punchedRadius, 0, -punchedRadius * 0.15);
          spec.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
          spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = spec;
          ctx.beginPath();
          ctx.ellipse(0, -punchedRadius * 0.56, punchedRadius * 0.78, punchedRadius * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(0, 0, punchedRadius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.restore();

          const liveClock = propsRef.current.readAudioTime() || curTime;
          const timerY = Math.min(h - (embedded ? 56 : 70), cy + punchedRadius + Math.max(44, baseRadius * 0.58));
          const clockFontSize = Math.max(28, Math.min(42, baseRadius * 0.46));
          drawGoldDigitalClock(
            ctx,
            cx + shakeX * 0.35,
            timerY + shakeY * 0.35,
            clockFontSize,
            formatFunkTimer(liveClock),
            primaryRgb,
            goldMode,
            reactiveState.beatPunch
          );
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [embedded]);

  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside embedded iframes
    }
  };

  return (
    <section
      ref={stageRef}
      aria-label="Visualiseur Funk réactif"
      data-testid="funk-visualizer-stage"
      data-playing={isPlaying ? 'true' : 'false'}
      data-sensitivity={sensitivity}
      data-theme-mode={themeMode}
      data-center-mode={centerMode}
      className={`relative w-full overflow-hidden select-none bg-[#030304] text-white ${
        embedded
          ? 'h-full min-h-[340px] rounded-[28px] border border-white/12 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.85)]'
          : 'h-[calc(100dvh-268px)] sm:h-[calc(100dvh-228px)] lg:h-[calc(100dvh-180px)] min-h-[380px] rounded-[28px] border border-white/12 shadow-[0_32px_84px_-18px_rgba(0,0,0,0.85)]'
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid="funk-visualizer-canvas"
        onClick={() => onTogglePlay?.()}
        className="block w-full h-full cursor-pointer"
      />

      {/* Top Floating Dark Liquid Glass Bar */}
      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 sm:top-4 sm:inset-x-4 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 z-10">
        <div className="pointer-events-auto flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] max-w-[min(54vw,280px)]">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              isPlaying ? 'bg-amber-400 animate-pulse' : 'bg-white/35'
            }`}
          />
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-semibold text-white truncate leading-tight">
              {track?.title ?? 'TeleMusic'}
            </p>
            <p className="text-[10px] text-white/60 truncate leading-tight hidden sm:block">
              {track?.artist ?? 'Sound in Glass'} · FFT 1024
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            className="hidden sm:flex w-8 h-8 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Bottom Floating Dark Liquid Glass Control Bar */}
      <div className="pointer-events-none absolute bottom-2.5 inset-x-2 sm:bottom-4 sm:inset-x-4 flex items-center justify-center sm:justify-between gap-2 z-10">
        <div
          className={`pointer-events-auto items-center gap-1 p-1 rounded-full bg-black/60 backdrop-blur-xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] ${
            embedded ? 'flex' : 'hidden sm:flex'
          }`}
        >
          <button
            type="button"
            onClick={() => onPrev?.()}
            aria-label="Morceau précédent"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>
          <motion.button
            type="button"
            whileTap={reduceMotion ? undefined : { scale: 0.9 }}
            onClick={() => onTogglePlay?.()}
            aria-label={isPlaying ? 'Mettre en pause' : 'Lancer la lecture'}
            className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-md"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current translate-x-[1px]" />
            )}
          </motion.button>
          <button
            type="button"
            onClick={() => onNext?.()}
            aria-label="Morceau suivant"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 max-w-full overflow-x-auto no-scrollbar py-0.5">
          <div className="flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-xl border border-white/14 shrink-0">
            <button
              type="button"
              onClick={() => setCenterMode('emblem')}
              aria-pressed={centerMode === 'emblem'}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                centerMode === 'emblem' ? 'bg-white/18 text-amber-200' : 'text-white/65 hover:text-white'
              }`}
            >
              <Crown className="w-3 h-3" />
              <span>Emblème</span>
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('cover')}
              aria-pressed={centerMode === 'cover'}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                centerMode === 'cover' ? 'bg-white/18 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              <Disc3 className="w-3 h-3" />
              <span>Pochette</span>
            </button>
          </div>

          <div className="flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-xl border border-white/14 shrink-0">
            <button
              type="button"
              onClick={() => setThemeMode('gold')}
              aria-pressed={themeMode === 'gold'}
              className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                themeMode === 'gold' ? 'bg-amber-400/25 text-amber-200' : 'text-white/65 hover:text-white'
              }`}
            >
              Or Funk
            </button>
            <button
              type="button"
              onClick={() => setThemeMode('adaptive')}
              aria-pressed={themeMode === 'adaptive'}
              className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                themeMode === 'adaptive' ? 'bg-white/18 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              Adaptatif
            </button>
          </div>

          <div className="flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-xl border border-white/14 shrink-0">
            {(
              [
                { id: 'normal', label: 'Normal' },
                { id: 'high', label: 'Fort' },
                { id: 'ultra', label: 'Ultra' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSensitivity(opt.id)}
                aria-pressed={sensitivity === opt.id}
                className={`px-1.5 sm:px-2 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  sensitivity === opt.id
                    ? 'bg-white/20 text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
