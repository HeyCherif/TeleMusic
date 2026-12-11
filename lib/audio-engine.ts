import { generateDeterministicWaveform, normalizeWaveformPeaks } from './library-utils';
import type { Track } from './types';
import {SoundGraph} from './sound-graph';
import {measureTrackLevel,type TrackLevel} from './loudness';
import {DEFAULT_SOUND,sanitizeSound,type SoundSettings} from './sound-settings';

export interface PlaybackCallbacks {
  onTimeUpdate: (currentTimeSec: number, durationSec: number) => void;
  onEnded: () => void;
  onError: (message: string) => void;
}

/**
 * Decodes a real local audio File/Blob via Web Audio API to extract its exact
 * duration and SoundGlass waveform peaks (68 normalized bars).
 */
export async function analyzeLocalAudioFile(
  file: Blob,
  fallbackSeed = 17
): Promise<{ durationSec: number; waveform: number[];audioLevel?:TrackLevel }> {
  const defaultFallback = {
    durationSec: 0,
    waveform: generateDeterministicWaveform(fallbackSeed, 68),
  };

  if (typeof window === 'undefined') return defaultFallback;

  // Try Web Audio decodeAudioData first for accurate waveform + duration
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        const buffer = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buffer.slice(0));
        const channel = decoded.getChannelData(0);
        // Subsample down to ~2048 points for fast peak bucketing
        const stride = Math.max(1, Math.floor(channel.length / 2048));
        const samples: number[] = [];
        for (let i = 0; i < channel.length; i += stride) {
          samples.push(channel[i]);
        }
        return {
          durationSec: Math.max(1, decoded.duration),
          waveform: normalizeWaveformPeaks(samples, 68),
          audioLevel:decoded.duration<=360?measureTrackLevel(Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i)),decoded.sampleRate)??undefined:undefined,
        };
      } finally {
        await ctx.close().catch(() => undefined);
      }
    }
  } catch {
    // Fallback to HTMLAudioElement metadata duration
  }

  try {
    const url = URL.createObjectURL(file);
    const duration = await new Promise<number>((resolve) => {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        URL.revokeObjectURL(url);
        resolve(d);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      audio.src = url;
      window.setTimeout(() => { URL.revokeObjectURL(url); resolve(0); }, 12000);
    });
    return {
      durationSec: duration,
      waveform: generateDeterministicWaveform(fallbackSeed, 68),
    };
  } catch {
    return defaultFallback;
  }
}

/**
 * Dual-mode playback engine:
 * 1. Real HTMLAudioElement playback for imported local audio Blobs (MP3, WAV, FLAC, OGG, M4A).
 * 2. Gentle ambient Web Audio harmonic synthesizer for clearly-labeled Demo tracks so
 *    users immediately hear warm music and see live SoundGlass & lyric sync out of the box.
 */
export class TeleMusicAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private spectrumCtx: AudioContext|null=null;
  private spectrumNode: AnalyserNode|null=null;
  private reactorDb:Float32Array<ArrayBuffer>|null=null;
  private rhythmNode:AudioWorkletNode|null=null;
  private rhythmLoading:Promise<void>|null=null;
  private rhythmFailed=false;
  private rhythmModuleReady=false;
  private rhythmData:number[]|null=null;
  private rhythmStamp=0;
  private rhythmUsed=0;
  private rhythmTimer:ReturnType<typeof setTimeout>|null=null;
  private disconnectRhythm(){if(this.rhythmTimer!==null)clearTimeout(this.rhythmTimer);this.rhythmTimer=null;if(this.rhythmNode){try{this.mediaNode?.disconnect(this.rhythmNode);}catch{}this.rhythmNode.port.onmessage=null;this.rhythmNode.disconnect();this.rhythmNode.port.close();this.rhythmNode=null;}this.rhythmData=null;}
  private ensureRhythm(){
   const ctx=this.spectrumCtx,source=this.mediaNode;if(!ctx||!source||!ctx.audioWorklet||this.rhythmFailed||this.destroyed)return;
   this.rhythmUsed=performance.now();
   if(this.rhythmNode)return;
   if(this.rhythmLoading)return;
   this.rhythmLoading=(async()=>{try{
     if(!this.rhythmModuleReady){await ctx.audioWorklet.addModule("/reactor-worklet.js");this.rhythmModuleReady=true;}
     if(this.destroyed||this.spectrumCtx!==ctx||performance.now()-this.rhythmUsed>800)return;
     const node=new AudioWorkletNode(ctx,"tm-liquid-rhythm",{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
     node.port.onmessage=e=>{if(Array.isArray(e.data)&&e.data.length===9){this.rhythmData=e.data;this.rhythmStamp=performance.now();}};
     node.onprocessorerror=()=>{this.rhythmFailed=true;this.disconnectRhythm();};
     this.rhythmNode=node;source.connect(node);node.connect(ctx.destination);
     const expire=()=>{if(performance.now()-this.rhythmUsed>750)this.disconnectRhythm();else this.rhythmTimer=setTimeout(expire,500);};this.rhythmTimer=setTimeout(expire,500);
   }catch{this.rhythmFailed=true;this.disconnectRhythm();}finally{this.rhythmLoading=null;}})();
  }
  private mediaNode: MediaElementAudioSourceNode|null=null;
  private destroyed=false;
  private soundSettings=DEFAULT_SOUND;
  private soundGraph:SoundGraph|null=null;
  private levelNode:GainNode|null=null;
  private trackGainDb=0;
  private fadeNode:GainNode|null=null;
  private fadeValue=1;
  private syncMediaVolume(){if(this.audioEl)this.audioEl.volume=this.muted?0:this.volume*(this.fadeNode?1:this.fadeValue);}
  setFadeImmediate(value:number){this.fadeValue=Math.max(0,Math.min(1,value));const p=this.fadeNode?.gain,t=this.spectrumCtx?.currentTime;if(p&&t!==undefined){p.cancelScheduledValues(t);p.setValueAtTime(this.fadeValue,t);}this.syncMediaVolume();}
  fadeTo(value:number,seconds:number){const p=this.fadeNode?.gain,t=this.spectrumCtx?.currentTime;if(!p||t===undefined){this.setFadeImmediate(value);return;}p.cancelScheduledValues(t);p.setValueAtTime(this.fadeValue,t);this.fadeValue=value;p.linearRampToValueAtTime(value,t+seconds);}
  canFade(){return !!this.fadeNode&&this.spectrumCtx?.state==="running"&&!!this.audioEl&&!this.audioEl.paused&&!this.audioEl.ended;}
  isReady(){return !!this.audioEl&&this.audioEl.readyState>=3;}
  isEnded(){return this.trimEnded||!!this.audioEl?.ended;}
  remaining(){return this.audioEl&&Number.isFinite(this.audioEl.duration)?Math.max(0,this.localDuration()-this.audioEl.currentTime):0;}
  setTrackGainDb(db:number){this.trackGainDb=Number.isFinite(db)?Math.max(-30,Math.min(4,db)):0;const p=this.levelNode?.gain,t=this.spectrumCtx?.currentTime;if(p&&t!==undefined){p.cancelScheduledValues(t);p.setTargetAtTime(Math.pow(10,this.trackGainDb/20),t,.12);}}
  private applySound(){
    if(!this.spectrumCtx||!this.mediaNode||!this.spectrumNode||!this.levelNode)return;
    if(!this.soundGraph&&this.soundSettings.enabled){
      let graph:SoundGraph|null=null;
      try{
        graph=new SoundGraph(this.spectrumCtx,this.levelNode,this.spectrumNode);
        graph.apply(this.soundSettings,true);
        this.levelNode.disconnect(this.spectrumNode);
        this.soundGraph=graph;
      }catch{graph?.dispose();return;}
    }
    this.soundGraph?.apply(this.soundSettings);
  }
  setSoundSettings(value?:SoundSettings){
    this.soundSettings=sanitizeSound(value);
    this.applySound();
  }
  private prepareSpectrum(){
    if(!this.audioEl||this.destroyed)return;
    try{
      const ctx=this.spectrumCtx??new AudioContext();
      this.spectrumCtx=ctx;
      const attach=()=>{
        if(this.destroyed||ctx.state!=='running'||!this.audioEl)return;
        if(this.mediaNode){this.applySound();return;}
        try{
          const analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.12;
          const source=ctx.createMediaElementSource(this.audioEl);
          this.mediaNode=source;
          try{const level=ctx.createGain();level.gain.value=Math.pow(10,this.trackGainDb/20);this.levelNode=level;source.connect(level);level.connect(analyser);const fade=ctx.createGain();fade.gain.value=this.fadeValue;analyser.connect(fade);fade.connect(ctx.destination);this.fadeNode=fade;this.syncMediaVolume();this.spectrumNode=analyser;this.applySound();}
          catch{source.disconnect();this.levelNode?.disconnect();this.levelNode=null;this.fadeNode?.disconnect();this.fadeNode=null;this.syncMediaVolume();source.connect(ctx.destination);this.spectrumNode=null;}
        }catch{/* Native playback fallback before graph attachment. */}
      };
      if(ctx.state==='running')attach();else void ctx.resume().then(attach).catch(()=>undefined);
    }catch{}
  }
  readSpectrum(bins:Uint8Array<ArrayBuffer>,transient=false,rhythm?:Float32Array):number{
    if(rhythm)rhythm.fill(0);
    if(this.mode!=='local'||!this.isPlaying||!this.spectrumNode||this.spectrumCtx?.state!=='running'){bins.fill(0);return 0;}
    if(transient){
      if(rhythm){this.ensureRhythm();if(this.rhythmData&&performance.now()-this.rhythmStamp<150){rhythm.set(this.rhythmData.slice(0,6));rhythm[6]=1;}}
      if(!this.reactorDb||this.reactorDb.length!==this.spectrumNode.frequencyBinCount)this.reactorDb=new Float32Array(this.spectrumNode.frequencyBinCount);
      this.spectrumNode.getFloatFrequencyData(this.reactorDb);
      for(let i=0;i<bins.length;i++)bins[i]=Math.round(255*Math.max(0,Math.min(1,((this.reactorDb[i]??-Infinity)+80)/76)));
    }else this.spectrumNode.getByteFrequencyData(bins);
    return this.spectrumCtx.sampleRate/this.spectrumNode.fftSize;
  }
  private mode: 'local' | 'demo' = 'demo';

  // Demo synth + clock state
  private demoCtx: AudioContext | null = null;
  private demoMasterGain: GainNode | null = null;
  private demoChordTimer: number | null = null;
  private rafId: number | null = null;

  private isPlaying = false;
  private demoDurationSec = 236;
  private playbackEnd:number|null=null;
  private trimEnded=false;
  private endTimer:ReturnType<typeof setInterval>|null=null;
  private stopEndTimer(){if(this.endTimer!==null)clearInterval(this.endTimer);this.endTimer=null;}
  private localDuration(){const d=this.audioEl?.duration;const full=Number.isFinite(d)&&d!>0?d!:this.demoDurationSec;return this.playbackEnd===null?full:Math.min(full,this.playbackEnd);}
  setPlaybackEnd(end:number|null){this.playbackEnd=end!==null&&Number.isFinite(end)&&end>1&&end<this.demoDurationSec?end:null;if(this.mode==="local"&&this.audioEl){this.callbacks.onTimeUpdate(Math.min(this.audioEl.currentTime,this.localDuration()),this.localDuration());this.checkPlaybackEnd();}}
  private checkPlaybackEnd(){if(!this.isPlaying||this.playbackEnd===null||!this.audioEl||this.audioEl.currentTime<this.playbackEnd-.035)return;this.trimEnded=true;this.isPlaying=false;this.stopEndTimer();this.audioEl.pause();this.audioEl.currentTime=this.playbackEnd;this.callbacks.onTimeUpdate(this.playbackEnd,this.localDuration());this.callbacks.onEnded();}
  private demoCurrentTimeSec = 0;
  private demoLastFrameTs = 0;
  private demoSeed = 1;
  private demoChordStep = 0;

  private volume = 0.78;
  private muted = false;
  private callbacks: PlaybackCallbacks;

  constructor(callbacks: PlaybackCallbacks) {
    this.callbacks = callbacks;
    if (typeof window !== 'undefined') {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.volume = this.volume;

      this.audioEl.addEventListener('timeupdate', () => {
        if (this.mode !== 'local' || !this.audioEl) return;
        this.checkPlaybackEnd();
        if(this.trimEnded)return;
        this.callbacks.onTimeUpdate(Math.min(this.audioEl.currentTime,this.localDuration()),this.localDuration());
      });

      this.audioEl.addEventListener('ended', () => {
        if (this.mode !== 'local'||this.trimEnded) return;
        this.stopEndTimer();
        this.isPlaying = false;
        this.callbacks.onEnded();
      });

      this.audioEl.addEventListener('error', () => {
        if (this.mode !== 'local') return;
        this.isPlaying = false;
        this.callbacks.onError('Impossible de lire ce fichier audio dans ce navigateur.');
      });
    }
  }

  loadTrack(track: Track, localBlob?: Blob | null, startAtSec = 0): void {
    this.stopAllEngines();
    this.demoDurationSec = Math.max(1, track.durationSec);this.playbackEnd=null;this.trimEnded=false;
    this.demoSeed = track.demoSynthSeed ?? 1;
    this.demoChordStep = 0;

    if (track.source === 'local' && localBlob && this.audioEl) {
      this.mode = 'local';
      if (this.currentObjectUrl) {
        URL.revokeObjectURL(this.currentObjectUrl);
      }
      this.currentObjectUrl = URL.createObjectURL(localBlob);
      this.audioEl.src = this.currentObjectUrl;
      this.audioEl.currentTime = Math.min(startAtSec, this.demoDurationSec);
      this.syncMediaVolume();
      this.callbacks.onTimeUpdate(startAtSec, this.demoDurationSec);
      return;
    }

    // Release the previous local source when leaving local playback.
    if(this.currentObjectUrl&&this.audioEl){
      this.audioEl.removeAttribute('src');this.audioEl.load();
      URL.revokeObjectURL(this.currentObjectUrl);this.currentObjectUrl=null;
    }
    this.mode = 'demo';
    this.demoCurrentTimeSec = Math.min(startAtSec, this.demoDurationSec);
    this.callbacks.onTimeUpdate(this.demoCurrentTimeSec, this.demoDurationSec);
  }

  async play(): Promise<boolean> {
    if(this.destroyed)return false;
    this.isPlaying = true;

    if (this.mode === 'local' && this.audioEl) {
      try {
        this.syncMediaVolume();
        this.prepareSpectrum();
        if(this.trimEnded||this.audioEl.currentTime>=this.localDuration()-.05){this.audioEl.currentTime=0;this.trimEnded=false;}
        await this.audioEl.play();this.stopEndTimer();this.endTimer=setInterval(()=>this.checkPlaybackEnd(),80);
        return !this.destroyed;
      } catch {
        this.isPlaying = false;
        if(!this.destroyed)this.callbacks.onError('Cliquez sur Lecture pour autoriser la sortie audio.');
      }
      return false;
    }

    // Demo ambient mode
    this.startDemoClock();
    this.startDemoSynth();
    return true;
  }

  pause(): void {
    this.stopEndTimer();this.isPlaying = false;
    if (this.mode === 'local' && this.audioEl) {
      this.audioEl.pause();
    }
    this.stopDemoClock();
    this.stopDemoSynth();
  }

  getCurrentTime():number {return this.mode==="local"&&this.audioEl?this.audioEl.currentTime:this.demoCurrentTimeSec;}

  seek(timeSec: number): void {
    const clamped = Math.max(0, Math.min(timeSec, this.mode==="local"?this.localDuration():this.demoDurationSec));
    this.trimEnded=false;
    if (this.mode === 'local' && this.audioEl) {
      this.audioEl.currentTime = clamped;
      this.callbacks.onTimeUpdate(clamped, this.localDuration());
    } else {
      this.demoCurrentTimeSec = clamped;
      this.callbacks.onTimeUpdate(clamped, this.demoDurationSec);
    }
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    const effective = muted ? 0 : this.volume;

    if (this.audioEl) {
      this.syncMediaVolume();
    }
    if (this.demoMasterGain && this.demoCtx) {
      this.demoMasterGain.gain.setTargetAtTime(
        effective * 0.14,
        this.demoCtx.currentTime,
        0.04
      );
    }
  }

  destroy(): void {
    this.destroyed=true;
    this.disconnectRhythm();
    this.stopAllEngines();
    this.soundGraph?.dispose();this.soundGraph=null;
    this.mediaNode?.disconnect();this.spectrumNode?.disconnect();this.fadeNode?.disconnect();this.fadeNode=null;
    this.mediaNode=null;this.spectrumNode=null;this.levelNode?.disconnect();this.levelNode=null;
    if(this.spectrumCtx){void this.spectrumCtx.close().catch(()=>undefined);this.spectrumCtx=null;}
    if(this.audioEl){this.audioEl.removeAttribute("src");this.audioEl.load();}
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    if (this.demoCtx) {
      this.demoCtx.close().catch(() => undefined);
      this.demoCtx = null;
    }
  }

  private stopAllEngines(): void {
    this.stopEndTimer();this.isPlaying = false;
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.stopDemoClock();
    this.stopDemoSynth();
  }

  private startDemoClock(): void {
    this.stopDemoClock();
    this.demoLastFrameTs = performance.now();

    const tick = (now: number) => {
      if (!this.isPlaying || this.mode !== 'demo') return;
      const dt = Math.min(0.25, (now - this.demoLastFrameTs) / 1000);
      this.demoLastFrameTs = now;
      this.demoCurrentTimeSec += dt;

      if (this.demoCurrentTimeSec >= this.demoDurationSec) {
        this.demoCurrentTimeSec = this.demoDurationSec;
        this.callbacks.onTimeUpdate(this.demoDurationSec, this.demoDurationSec);
        this.isPlaying = false;
        this.stopDemoSynth();
        this.callbacks.onEnded();
        return;
      }

      this.callbacks.onTimeUpdate(this.demoCurrentTimeSec, this.demoDurationSec);
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopDemoClock(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private startDemoSynth(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.demoCtx) {
        this.demoCtx = new AudioCtx();
        this.demoMasterGain = this.demoCtx.createGain();
        this.demoMasterGain.gain.value = (this.muted ? 0 : this.volume) * 0.14;
        this.demoMasterGain.connect(this.demoCtx.destination);
      }

      if (this.demoCtx.state === 'suspended') {
        this.demoCtx.resume().catch(() => undefined);
      }

      this.triggerAmbientChord();
      this.demoChordTimer = window.setInterval(() => {
        if (this.isPlaying && this.mode === 'demo') {
          this.triggerAmbientChord();
        }
      }, 3600);
    } catch {
      // Clock still runs cleanly even if audio hardware is unavailable
    }
  }

  private triggerAmbientChord(): void {
    if (!this.demoCtx || !this.demoMasterGain) return;
    const ctx = this.demoCtx;
    const now = ctx.currentTime;

    // Warm mellow major-7th / add9 chord progressions shifted by demoSeed
    const progressions: number[][][] = [
      [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G6
        [164.81, 246.94, 293.66, 329.63], // Em7
      ],
      [
        [196.0, 246.94, 293.66, 369.99], // Gmaj7
        [164.81, 196.0, 246.94, 329.63], // Em7
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [146.83, 220.0, 261.63, 329.63], // D9sus
      ],
      [
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [196.0, 246.94, 293.66, 349.23], // G7
        [130.81, 196.0, 246.94, 293.66], // Cmaj9
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
      ],
    ];

    const prog = progressions[this.demoSeed % progressions.length];
    const chord = prog[this.demoChordStep % prog.length];
    this.demoChordStep += 1;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 3.4);
    filter.connect(this.demoMasterGain);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.28 : 0.14, now + 0.45);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now);
      osc.stop(now + 3.6);
    });
  }

  private stopDemoSynth(): void {
    if (this.demoChordTimer !== null) {
      window.clearInterval(this.demoChordTimer);
      this.demoChordTimer = null;
    }
  }
}
