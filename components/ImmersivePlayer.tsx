'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import {isMobileShell} from '@/lib/platform';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
const AmllBackdrop=dynamic(()=>import('./AmllBackdrop'),{ssr:false});
const AmllStage=dynamic(()=>import('./AmllStage'),{ssr:false,loading:()=> <div className="m-auto text-sm text-white/60">{tr("Chargement du moteur de paroles…")}</div>});
import {
  ChevronLeft,
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  FileText,
  Heart,
  Languages,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  SlidersHorizontal,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {useWindowVisible} from '@/hooks/use-window-visible';
import {detectVisualizerProfile} from '@/lib/visualizer-profile';
import {profileSignature} from '@/lib/services/profile-catalog';
const FunkReactor=dynamic(()=>import('./FunkReactor'),{ssr:false});
const FunkVisualizer=dynamic(()=>import('./FunkVisualizer').then(m=>m.FunkVisualizer),{ssr:false});
import {useRomaji} from '@/hooks/use-romaji';
import AnimeCinema from './AnimeCinema';
import {useSceneHandoff} from '@/hooks/use-scene-handoff';
import './anime-glass.css';
import {formatDuration} from '@/lib/library-utils';
import { getActiveLyricIndex } from '@/lib/lyrics';
import type { LyricsDocument, Track } from '@/lib/types';

interface ImmersivePlayerProps {
  active:boolean;
  networkAllowed:boolean;
  lyricsEntryToken?:number;
  track: Track;
  reduceVisuals?:boolean;
  onOpenSound:()=>void;
  onClassifyTrack:(id:string,profile:Track["visualizerProfile"])=>void;
  onToggleAnimeOutro:()=>void;
  visualizerPlaylists:readonly string[];
  lyrics: LyricsDocument | null;
  lyricsStatus: string;
  onRetryLyrics: () => void;
  onRetryAmll:()=>void; amllStatus:string;
  currentTimeSec: number;
  readAudioTime:()=>number; readSpectrum:(bins:Uint8Array<ArrayBuffer>,transient?:boolean,rhythm?:Float32Array)=>number; ecoMode:boolean;
  durationSec:number; isPlaying:boolean; volume:number; muted:boolean;
  onTogglePlay:()=>void; onPrev:()=>void; onNext:()=>void; onVolumeChange:(v:number)=>void; onToggleMute:()=>void;
  showTranslation: boolean;
  lyricsOffsetMs: number;
  onClose: () => void;
  onSeek: (timeSec: number) => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleTranslation: () => void;
  onChangeOffsetMs: (deltaMs: number) => void;
  onImportLyricsFile: (trackId: string, file: File) => void;
}

export default function ImmersivePlayer({
  track,active,networkAllowed,lyricsEntryToken=0,onOpenSound,onClassifyTrack,onToggleAnimeOutro,visualizerPlaylists,reduceVisuals=false,
  lyrics,
  lyricsStatus,
  onRetryLyrics,onRetryAmll,amllStatus,
  readAudioTime,readSpectrum,ecoMode,currentTimeSec, durationSec, isPlaying, volume, muted, onTogglePlay, onPrev, onNext, onVolumeChange, onToggleMute,
  showTranslation,
  lyricsOffsetMs,
  onClose,
  onSeek,
  onToggleFavorite,
  onToggleTranslation,
  onChangeOffsetMs,
  onImportLyricsFile,
}: ImmersivePlayerProps) {
 useUILanguage();
  const reducedMotion=useReducedMotion();
  const windowVisible=useWindowVisible();
  const [effectsReady,setEffectsReady]=useState(false);
  useEffect(()=>{let t=0;const settle=()=>{if(active&&document.documentElement.dataset.tmPlayerTransition){t=window.setTimeout(settle,60);return;}setEffectsReady(active);};t=window.setTimeout(settle,active?620:460);return()=>clearTimeout(t);},[active]);
  const visible=windowVisible&&(active||effectsReady);
  const profile=useMemo(()=>detectVisualizerProfile(track,visualizerPlaylists),[track.title,track.artist,track.album,track.genre,track.embeddedGenre,track.fileName,track.originalTags,track.visualizerProfile,track.catalogProfile,track.catalogProfileKey,track.animeIdentity,track.youtubeSourceTitle,track.durationSec,visualizerPlaylists]);
  const [viewOverride,setViewOverride]=useState<{id:string;reactor:boolean;token:number}|null>(null);
  const [funk808,setFunk808]=useState(true);
  const reactor=profile!=='standard'&&profile!=='anime'&&(viewOverride?.id===track.id&&viewOverride.token===lyricsEntryToken?viewOverride.reactor:true);
  const toggleReactor=()=>setViewOverride({id:track.id,reactor:!reactor,token:lyricsEntryToken});
  const animeScene=profile==="anime";
  const animeFocus=false;
  const showLyrics=!reactor&&!animeFocus;
  const [romajiEnabled,setRomajiEnabled]=useState(true);
  const romanized=useRomaji(lyrics,animeScene&&romajiEnabled&&visible&&showLyrics);
  const displayLyrics=romanized.document;
  const animeInfo=profile==="anime"&&track.catalogProfile?.profile==="anime"&&track.catalogProfileKey===profileSignature(track)?track.catalogProfile:null;
  useEffect(()=>{setViewOverride(null);setOptionsOpen(false);},[track.id]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [classic,setClassic]=useState(false);
  const [cinemaEnabled,setCinemaEnabled]=useState(true);
  const [fluid,setFluid]=useState(true);
  const amllActive=Boolean(lyrics?.synced&&!classic&&!ecoMode);

  const stageRef = useRef<HTMLDivElement>(null);
  const scene = [track.id, profile, reactor, animeFocus, reactor && funk808 && effectsReady].join(':');
  useSceneHandoff(stageRef, track.id, track.coverUrl, scene,
    ecoMode || reduceVisuals || Boolean(reducedMotion) || !active || !visible);
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]); const lastLyricsView=useRef<HTMLElement|null>(null);
  const lrcInputRef = useRef<HTMLInputElement>(null);

  const effectiveOffset = (lyrics?.offsetMs ?? 0) + lyricsOffsetMs;
  const activeIndex = useMemo(() => {
    if (!visible || !lyrics?.synced || !lyrics.lines.length) return -1;
    return getActiveLyricIndex(
      lyrics.lines,
      Math.round(currentTimeSec * 1000),
      effectiveOffset
    );
  }, [lyrics, currentTimeSec, effectiveOffset,visible]);

  // Snap the initial lyric position before first paint; animate later lines only.
  useLayoutEffect(() => {
    const container = lyricsContainerRef.current;
    const activeEl = activeIndex >= 0 ? lineRefs.current[activeIndex] : null;
    if (!visible || !container || !activeEl) return;

    const targetTop=container.scrollTop + activeEl.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientHeight*.40 + activeEl.clientHeight*.5;
    const initial=lastLyricsView.current!==container;lastLyricsView.current=container;container.scrollTo({top:Math.max(0,targetTop),behavior:(initial||reducedMotion||reduceVisuals||ecoMode)?'instant':'smooth'});
  }, [activeIndex, track.id, reducedMotion, lyrics?.synced,visible,showLyrics,reduceVisuals,ecoMode]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  return (
    <motion.div
      ref={stageRef}
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      data-testid="immersive-player"
      className={"tm-immersive flex flex-col h-full min-h-0 overflow-hidden select-none"+(reactor?" tm-funk-scene":"")+(animeScene?" tm-anime-glass":"")+(animeFocus?" tm-anime-focus":"")}
    >
      <div aria-hidden="true" className="tm-immersive-art" style={{backgroundImage:"url("+JSON.stringify(track.coverUrl)+")"}} />
      {animeScene&&active&&track.source==="local"&&!track.isDemo&&<AnimeCinema key={track.id+":"+Boolean(track.animeVideoAvailable)} trackId={track.id} track={track} online={networkAllowed} active={active&&visible&&effectsReady&&!ecoMode&&!reduceVisuals&&!reducedMotion} enabled={cinemaEnabled} onToggle={()=>setCinemaEnabled(v=>!v)} playing={isPlaying} readTime={readAudioTime} durationSec={durationSec}/>}
      {reactor&&!funk808&&visible&&effectsReady&&<FunkReactor key={"reactor-"+track.id} profile={profile} playing={isPlaying} staticMode={ecoMode||reduceVisuals||Boolean(reducedMotion)} readSpectrum={readSpectrum}/>}
      {visible&&effectsReady&&!reactor&&!animeScene&&fluid&&!ecoMode&&!reduceVisuals&&!reducedMotion&&<div className="tm-fluid-backdrop" aria-hidden="true"><AmllBackdrop album={track.coverUrl} playing={isPlaying}/></div>}
      <input
        ref={lrcInputRef}
        type="file"
        accept=".lrc,.ttml,.xml,.txt"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImportLyricsFile(track.id, file);
            e.target.value = '';
          }
        }}
      />

      {/* Top Controls Row (Matching Planche 03 Solstice Top-Right Panel) */}
      <div className="tm-immersive-header relative z-10 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Revenir à la vue précédente")}
            className="w-10 h-10 rounded-full glass-g1 flex items-center justify-center text-[#F4F5F7] hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="hidden sm:flex flex-col">
            <span className="text-[12px] uppercase tracking-[0.12em] text-white/60 font-medium">{tr("Lecteur immersif ")}</span>
            <span className="text-[12.5px] text-[#B9C0CA]">
              {animeScene?'Anime Cinema':reactor?tr('Visualisation musicale'):lyrics?.synced?tr('Paroles synchronisées'):lyrics?tr('Paroles'):tr('Lecteur musical')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          {animeScene&&!animeFocus&&<button type="button" onClick={()=>setRomajiEnabled(v=>!v)} aria-pressed={romajiEnabled} className={"glass-button px-3 py-2 rounded-xl text-xs whitespace-nowrap"+(romajiEnabled?" glass-nav-active":"")}>Romaji</button>}
          {profile!=='standard'&&!animeScene&&<button type="button" onClick={toggleReactor} aria-pressed={reactor} className="glass-button px-3 py-2 rounded-xl text-xs whitespace-nowrap">{reactor?tr('Paroles'):tr('Visualiseur')}</button>}
          {/* Offset quick tuner */}
          <div className={!showLyrics||!lyrics?.synced?"hidden":"hidden md:flex items-center gap-1 rounded-xl glass-g1-subtle px-2 py-1 text-[11.5px] text-[#B9C0CA]"}>
            <SlidersHorizontal className="w-3.5 h-3.5 mr-1 text-[#8E98A6]" />
            <button
              type="button"
              onClick={() => onChangeOffsetMs(-500)}
              aria-label={tr("Reculer les paroles de 0,5 seconde")}
              className="px-1.5 py-0.5 rounded hover:bg-white/10 text-white cursor-pointer"
            >
              -0.5s
            </button>
            <span className="tabular-nums min-w-[44px] text-center text-white/90">
              {lyricsOffsetMs >= 0 ? `+${(lyricsOffsetMs / 1000).toFixed(1)}s` : `${(lyricsOffsetMs / 1000).toFixed(1)}s`}
            </span>
            <button
              type="button"
              onClick={() => onChangeOffsetMs(500)}
              aria-label={tr("Avancer les paroles de 0,5 seconde")}
              className="px-1.5 py-0.5 rounded hover:bg-white/10 text-white cursor-pointer"
            >
              +0.5s
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-label={tr("Options des paroles")}
            aria-expanded={optionsOpen}
            className="w-10 h-10 rounded-full glass-g1 flex items-center justify-center text-[#F4F5F7] hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" />
          </button>

          {!isMobileShell()&&<button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? tr('Quitter le plein écran') : tr('Plein écran')}
            className="w-10 h-10 rounded-full glass-g1 flex items-center justify-center text-[#F4F5F7] hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>}

          {optionsOpen && (
            <div className="absolute right-0 top-12 z-30 w-64 rounded-2xl glass-g3 p-1.5 text-[13px] shadow-2xl">
              {animeScene&&lyrics?.recordingDurationSec&&<button type="button" onClick={()=>{onToggleAnimeOutro();setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{track.animeOutroSkip===false?tr("Ignorer la fin ajout?e"):tr("Lire le fichier complet")}</button>}
              {animeScene&&<button type="button" onClick={()=>{window.dispatchEvent(new CustomEvent("tm-anime-video-options",{detail:track.id}));setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{tr("Vidéo du générique")}</button>}
              {profile!=='standard'&&!animeScene&&<button type="button" onClick={()=>{toggleReactor();setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{reactor?tr("Paroles seules"):tr("Activer le visualiseur")}</button>}
              {reactor&&!animeScene&&<button type="button" onClick={()=>{setFunk808(v=>!v);setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{funk808?tr("Style Liquid Bass"):tr("Style Funk 808 Or")}</button>}
              <button type="button" onClick={()=>{setOptionsOpen(false);onOpenSound();}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{tr("Réglages audio")}</button>
              <div className="px-3 pt-2 text-xs text-white/50">{tr("Type de morceau")}</div>
              {([['undefined','Automatique'],['standard','Lecteur normal'],['phonk','Phonk'],['brazilian-funk','Funk brésilien'],['anime','Opening d’anime']] as const).map(([value,label])=><button key={value} type="button" onClick={()=>{onClassifyTrack(track.id,value==='undefined'?undefined:value);setViewOverride(null);setOptionsOpen(false);}} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-white/10">{tr(label)}{(track.visualizerProfile??'undefined')===value?' ✓':''}</button>)}
              <button type="button" onClick={()=>{onRetryAmll();setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{tr("Chercher des paroles mot par mot")}</button>
              <button
                type="button"
                onClick={() => {
                  setOptionsOpen(false);
                  lrcInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#F4F5F7] hover:bg-white/10 text-left cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#B9C0CA]" />
                <span>{tr("Importer un fichier .lrc / .ttml")}</span>
              </button>
              <button type="button" onClick={()=>{setClassic(v=>!v);setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{classic?tr("Paroles animées"):tr("Affichage classique")}</button>
              <button type="button" onClick={()=>{setFluid(v=>!v);setOptionsOpen(false);}} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10">{fluid?tr("Fond statique"):tr("Fond fluide animé")}</button>
              <button
                type="button"
                onClick={() => {
                  onToggleTranslation();
                  setOptionsOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#F4F5F7] hover:bg-white/10 text-left cursor-pointer"
              >
                <Languages className="w-4 h-4 text-[#B9C0CA]" />
                <span>
                  {showTranslation
                    ? tr('Masquer la traduction')
                    : tr('Afficher la traduction')}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Centered Two-Column Immersive Stage */}
      <div className={"tm-immersive-stage relative z-0 flex-1 min-h-0"+(reactor?" tm-funk-stage":"")}>
        {reactor&&funk808&&visible&&effectsReady ? (
          <div className="w-full h-full flex items-center justify-center p-2 sm:p-4">
            <FunkVisualizer
              embedded
              track={track}
              isPlaying={isPlaying}
              currentTimeSec={currentTimeSec}
              readAudioTime={readAudioTime}
              readSpectrum={readSpectrum}
              reduceMotion={Boolean(reducedMotion)||reduceVisuals||ecoMode}
              onTogglePlay={onTogglePlay}
              onPrev={onPrev}
              onNext={onNext}
            />
          </div>
        ) : (
        /* Left Column: Large Album Cover + Metadata */
        <div className="tm-immersive-left flex flex-col items-start min-w-0">
          <div key={reactor?"funk-stage-"+track.id:"cover-stage-"+track.id} className={reactor?"tm-funk-artwork-stage":animeScene?"tm-anime-optics":"contents"}>
          
          <div key={"artwork-"+track.id} data-tm-shared-cover data-anime-poster={track.artworkSource==="Jikan / MyAnimeList"}
            className="tm-immersive-cover tm-track-art-enter relative aspect-square rounded-[24px] overflow-hidden border border-white/[0.18] bg-[#1B2027]"
            style={{
              boxShadow:
                '0 34px 76px -18px rgba(0, 0, 0, 0.72), 0 0 64px -18px rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.38)',
            }}
          >
            <Image
              key={track.coverUrl}
              src={track.coverUrl}
              alt={(tr("Pochette de ")+String(track.title)+tr(""))}
              fill
              priority
              sizes="(max-width: 1024px) 320px, 370px"
              referrerPolicy="no-referrer"
              className="object-cover tm-cover-in"
            />
            {reactor&&track.coverUrl==="/covers/unknown.svg"&&<div className="tm-funk-fallback"><span>{track.title.split(/\s+-\s+/)[0]}</span><small>{track.artist}</small></div>}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />
          </div>
          </div>

        </div>
        )}

        {/* Right Column: Apple Music-Style Synced Lyrics + Translation Bar */}
        <div className={"tm-lyrics-column flex flex-col min-h-0 h-full"+(!showLyrics?" hidden":"")}>
          {animeScene&&romanized.status==="loading"&&<span className="tm-anime-roman-status">{tr("Préparation du romaji…")}</span>}
          {animeScene&&romanized.status==="error"&&<span className="tm-anime-roman-status">{tr("Romaji indisponible")}</span>}
          {showLyrics&&lyrics?.resolvedTitle&&<div className="tm-anime-resolved"><span>{lyrics.resolvedTitle} · {lyrics.resolvedArtist}</span>{lyrics.versionNote&&<small>{lyrics.versionNote}</small>}</div>}
          {!visible||!showLyrics ? null : lyrics && lyrics.lines.length > 0 ? (amllActive ? (effectsReady?<AmllStage key={track.id} lyrics={displayLyrics!} durationSec={durationSec} showTranslation={showTranslation} offsetMs={effectiveOffset} playing={isPlaying} pausedTime={isPlaying?0:currentTimeSec} readTime={readAudioTime} onSeek={onSeek} reducedMotion={Boolean(reducedMotion)||reduceVisuals||ecoMode}/>:<div className="tm-lyric-warmup" aria-hidden="true"/>) : (
            <>
              <div
                key={track.id}
                ref={lyricsContainerRef}
                className="tm-lyrics-scroll relative flex-1 min-h-0 overflow-y-auto"
                style={{
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)',
                }}
              >
                {(displayLyrics??lyrics).lines.map((line, idx) => {
                  const isActive = idx === activeIndex;
                  const distance = Math.abs(idx - activeIndex);
                  const opacity= !lyrics.synced || activeIndex<0 ? .94 : isActive ? 1 : distance===1?.68:distance===2?.48:.32;
                  return (
                    <button
                      key={`${line.timeMs}-${idx}`}
                      ref={(el) => {
                        lineRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => { if (lyrics.synced) onSeek(Math.max(0, (line.timeMs - effectiveOffset) / 1000)); }}
                      disabled={!lyrics.synced}
                      aria-current={isActive ? 'true' : undefined}
                      className={`tm-lyric-line ${isActive?"tm-line-active":""}`} style={{opacity}}
                    >
                      <span className="tm-lyric-text">
                        {isActive && line.words?.length ? line.words.map((word, wi) => {
                          const now = currentTimeSec * 1000 + effectiveOffset;
                          const pct = Math.max(0,Math.min(100,(now-word.startMs)/(word.endMs-word.startMs)*100));
                          return <React.Fragment key={wi}><span style={{backgroundImage:`linear-gradient(90deg, #fff ${pct}%, rgba(255,255,255,.42) ${pct}%)`,backgroundClip:'text',color:'transparent'}}>{word.text}</span>{/[\u3040-\u30ff\u3400-\u9fff]$/.test(word.text)?'':' '}</React.Fragment>;
                        }) : line.text}
                      </span>
                      {line.romanization&&<span className="tm-anime-romaji">{line.romanization}</span>}
                      {showTranslation && line.translation && <span className="tm-lyric-translation">{line.translation}</span>}
                    </button>
                  );
                })}
              </div>

            </>
          )) : (
            <div className="tm-lyrics-empty">
              <span className="tm-empty-caption">{animeScene?"Anime \u00b7 Opening":tr("En cours de lecture")}</span><p className="text-[24px] font-semibold text-white/85 tracking-tight">{tr("Paroles indisponibles ")}</p>
              <p className="text-[14px] text-[#B9C0CA] max-w-md leading-relaxed">{tr("Les paroles de ce titre ne sont pas encore disponibles. ")}{lyricsStatus || tr('Vous pouvez aussi lancer une recherche.')}
              </p>
              <button type="button" onClick={onRetryLyrics} className="glass-button px-4 py-2.5 rounded-xl text-sm text-white">{tr("Rechercher les paroles")}</button>
              <button
                type="button"
                onClick={() => lrcInputRef.current?.click()}
                className="glass-button px-4 py-2.5 rounded-xl text-[13.5px] font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{tr("Ajouter un fichier de paroles")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <footer className="tm-player-footer">
          <div className="tm-funk-meta w-full mt-4 flex items-center justify-between gap-3" aria-live="polite">
            <div key={"meta-"+track.id} className="min-w-0 tm-track-meta-enter">
              <h1 className="tm-immersive-title font-semibold text-[#F4F5F7] break-words" title={track.title}>
                {track.title}
              </h1>
              <p className="text-[14px] text-white/70 truncate mt-1" title={track.artist+" · "+track.album}>
                {track.artist}{track.album&&!/^(Mix -|Importation locale)/i.test(track.album)?" \u00b7 "+track.album:""}
              </p>
              {animeInfo?.anime&&<p className="tm-anime-credit" title={animeInfo.anime}>{animeInfo.anime}{animeInfo.theme?" · "+animeInfo.theme:""}</p>}
              {track.artworkAnimeId&&<a className="text-xs text-white/60 hover:underline" href={`https://myanimelist.net/anime/${track.artworkAnimeId}`} target="_blank" rel="noreferrer">{track.artworkAnime||"Anime"} · MyAnimeList</a>}{track.artworkReleaseId && <a className="text-xs text-white/60 hover:underline" href={`https://musicbrainz.org/release/${track.artworkReleaseId}`} target="_blank" rel="noreferrer">{tr("Crédit de la pochette")}</a>}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(track.id)}
                aria-label={
                  track.favorite ? tr('Retirer des favoris') : tr('Ajouter aux favoris')
                }
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  track.favorite
                    ? 'text-[rgb(var(--accent-r),var(--accent-g),var(--accent-b))] bg-white/[0.08]'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Heart
                  key={String(track.favorite)}
                  className={`tm-favorite-feedback w-5 h-5 ${track.favorite ? 'fill-current' : ''}`}
                />
              </button>
            </div>
          </div>
          <div className="tm-immersive-controls w-full">
            <input className="glass-range w-full" type="range"
              style={{'--tm-position': Math.min(100, Math.max(0, currentTimeSec / Math.max(1,durationSec) * 100))+'%'} as React.CSSProperties}
              aria-valuetext={formatDuration(currentTimeSec)+' / '+formatDuration(durationSec)}
              min={0} max={Math.max(1,durationSec)} step={0.1} value={Math.min(currentTimeSec,Math.max(1,durationSec))} onChange={e=>onSeek(Number(e.target.value))} aria-label={tr("Position de lecture")}/>
            <div className="flex justify-between text-[12px] tabular-nums text-white/65"><span>{formatDuration(currentTimeSec)}</span><span>{formatDuration(durationSec)}</span></div>
            <div className="tm-transport">
              <button type="button" onClick={onPrev} aria-label={tr("Piste précédente")}><SkipBack size={22} fill="currentColor"/></button>
              <button type="button" className="tm-play" onClick={onTogglePlay} aria-label={isPlaying?tr('Pause'):tr('Lire')}><span key={String(isPlaying)} className="tm-play-icon">{isPlaying?<Pause size={24} fill="currentColor"/>:<Play size={24} fill="currentColor"/>}</span></button>
              <button type="button" onClick={onNext} aria-label={tr("Piste suivante")}><SkipForward size={22} fill="currentColor"/></button>
            </div>
            <div className="flex items-center gap-3 mx-auto max-w-[220px]"><button type="button" className="text-white/65 hover:text-white" onClick={onToggleMute} aria-label={muted?tr('Réactiver le son'):tr('Couper le son')}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button><input type="range" min={0} max={1} step={.01} value={muted?0:volume} onChange={e=>onVolumeChange(Number(e.target.value))} className="glass-range flex-1" aria-label={tr("Volume")}/></div>
          </div>
      </footer>
    </motion.div>
  );
}
