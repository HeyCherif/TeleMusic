'use client';

import {tr,useUILanguage} from '@/lib/ui-locale';
import {isMobileShell} from '@/lib/platform';
import MobileNav from './MobileNav';
import './mobile-shell.css';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {transitionPlayer} from '@/lib/player-motion';
import DesktopTitlebar from './DesktopTitlebar';
import {useMobileSwipes} from '@/hooks/use-mobile-swipes';
import {useDesktopIsland} from '@/hooks/use-desktop-island';
import {useUpdateCheck,UpdateNotice} from './UpdatePanel';
import LivingGlass from './LivingGlass';
import {sanitizeAppearance,fixedThemePalette} from '@/lib/appearance';
import './appearance.css';
import './fluid-experience.css';
import './desktop-motion.css';
import {alignDesktopNav,changeDesktopPage} from '@/lib/desktop-motion';
import './player-stage-v100.css';
import './motion-mini-v130.css';
import MiniPlayer from './MiniPlayer';
import {useNativeMedia,nativeBridge} from '@/hooks/use-native-media';
import {useWindowVisible} from '@/hooks/use-window-visible';
import {restoreSession,SESSION_KEY,type SavedSession} from '@/lib/session-state';
import {useMusicIntelligence} from '@/hooks/use-music-intelligence';
import {useLibraryLyrics,lyricsLabels} from '@/hooks/use-library-lyrics';
import {useAcousticEnrichment} from '@/hooks/use-acoustic-enrichment';
import CommandSearch from './CommandSearch';
import CollectionViews from './CollectionViews';
import RecordDetail from './RecordDetail';
import {useCollectionJourney} from '@/hooks/use-collection-journey';
import CollectionStudio from './CollectionStudio';
import HomeView from './HomeView';
import ImmersivePlayer from './ImmersivePlayer';
import type {Destination} from './Editorial';
import LibraryView from './LibraryView';
import Sidebar from './Sidebar';
import {isActiveImport} from '@/lib/import-status';
import SoundGlassDock from './SoundGlassDock';
import QuickSoundDialog from './QuickSoundDialog';
import {effectiveSound} from '@/lib/auto-sound';
import {SeamlessEngine} from '@/lib/seamless-engine';
import {nextLocalTrack} from '@/lib/seamless-policy';
import {sanitizeSound} from '@/lib/sound-settings';
import {analyzeTrackLevel,normalizationDb} from '@/lib/loudness';
import { analyzeLocalAudioFile, TeleMusicAudioEngine } from '@/lib/audio-engine';
import {
  applyPaletteToRoot,
  extractPaletteFromImage,
  FALLBACK_PALETTE,
} from '@/lib/color-extract';
import {
  DEFAULT_SETTINGS,
  DEMO_IMPORT_JOBS,
  DEMO_PLAYLISTS,
  DEMO_TRACKS,
  getDemoLyricsForTrack,
} from '@/lib/demo-data';
import { libraryRepo } from '@/lib/indexeddb';
import { parseAudioFileName } from '@/lib/library-utils';
import {buildSmartMixes,hashAudio,contentHashMatch} from '@/lib/smart-library';
import {useListeningHistory} from '@/hooks/use-listening-history';
import { buildLyricsDocument, getActiveLyricIndex } from '@/lib/lyrics';
import {detectVisualizerProfile} from '@/lib/visualizer-profile';
import {profileSignature,type CatalogProfile} from '@/lib/services/profile-catalog';
import { fetchCover, readAudioTags, UNKNOWN_COVER, fetchAmll, readEmbeddedGenre } from '@/lib/services/music-client';
import { youtubeImportAdapter } from '@/lib/services/extensible-adapters';
import type {
  AppSettings,
  ImportJob,
  LyricsDocument,
  NavSection,
  Playlist,
  RepeatMode,
  Track,
} from '@/lib/types';

const FALLBACK_COVERS = [
  '/covers/solstice.jpg',
  '/covers/horizon.jpg',
  '/covers/nuit-claire.jpg',
  '/covers/reflets.jpg',
  '/covers/sillage.jpg',
  '/covers/ephemere.jpg',
];

export default function TeleMusicApp() {
 useUILanguage();
  // Navigation & overlay state
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [immersiveOpen, setImmersiveOpen] = useState(false); const [librarySuspended,setLibrarySuspended]=useState(false);
  useEffect(()=>{if(!immersiveOpen){setLibrarySuspended(false);return;}let timer=0;const suspend=()=>{const layer=document.querySelector(".tm-player-layer[data-open=true]");if(document.documentElement.dataset.tmPlayerTransition||!layer||Number(getComputedStyle(layer).opacity)<.999){timer=window.setTimeout(suspend,80);return;}setLibrarySuspended(true);};timer=window.setTimeout(suspend,900);return()=>clearTimeout(timer);},[immersiveOpen]); const [lyricsEntry,setLyricsEntry]=useState<{id:string;token:number}|null>(null); const lyricsToken=useRef(0); const [immersiveRetained,setImmersiveRetained]=useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [soundOpen,setSoundOpen]=useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Library, playlists, lyrics, jobs, settings
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [libraryHydrated,setLibraryHydrated]=useState(false);
  const startupSent=useRef(false);
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    DEMO_TRACKS.filter((t) => t.favorite).map((t) => t.id)
  );
  const [playCounts, setPlayCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(DEMO_TRACKS.map((t) => [t.id, t.playCount]))
  );
  const coverAttempts = useRef(new Set<string>());
  const [customLyricsMap, setCustomLyricsMap] = useState<Record<string, string>>({});
  const [importJobs, setImportJobs] = useState<ImportJob[]>(DEMO_IMPORT_JOBS);
  const [jobsHydrated, setJobsHydrated] = useState(false);
  const activeOnlineImport=useRef<string|null>(null);
  const stopOnlineImport=useRef(false);
  useEffect(() => {try {const saved=JSON.parse(localStorage.getItem("telemusic.youtube.jobs")||"[]") as ImportJob[]; if(Array.isArray(saved))setImportJobs(prev=>[...saved,...prev]);}catch{}setJobsHydrated(true);},[]);
  useEffect(()=>{if(jobsHydrated)try{localStorage.setItem("telemusic.youtube.jobs", JSON.stringify(importJobs.filter(j=>(j.source==="youtube_preview"||j.source==="youtube_audio")&&!j.isDemo&&(j.status==="completed"||j.status==="error"))));}catch{}},[importJobs,jobsHydrated]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  // Keep the desktop demo and its saved splash palette in step across launches.
  const [initialDemo]=useState(()=>{
    if(typeof window!=='undefined'&&nativeBridge()){
      try{
        const id=localStorage.getItem('tm.desktop.demo');
        return DEMO_TRACKS.find(track=>track.id===id)??DEMO_TRACKS[0];
      }catch{ /* A read-only profile can still use the demo. */ }
    }
    return DEMO_TRACKS[0];
  });
  const [currentTrackId, setCurrentTrackId] = useState<string>(initialDemo.id);
  useEffect(()=>{
    if(typeof window==='undefined'||!libraryHydrated||localTracks.length||!nativeBridge())return;
    if(DEMO_TRACKS.some(t=>t.id===currentTrackId)){
      try{localStorage.setItem('tm.desktop.demo',currentTrackId);}catch{}
    }
  },[libraryHydrated,localTracks.length,currentTrackId]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(initialDemo===DEMO_TRACKS[0]?84:0);
  const [durationSec, setDurationSec] = useState(initialDemo.durationSec);
  const [volume, setVolume] = useState(DEFAULT_SETTINGS.defaultVolume);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [queueIds, setQueueIds] = useState<string[]>(() =>
    DEMO_TRACKS.map((t) => t.id)
  );

  const [connected,setConnected]=useState(true);
  useEffect(()=>{const update=()=>setConnected(navigator.onLine);update();window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  const networkAllowed=libraryHydrated&&connected&&!settings.offlineMode&&!isMobileShell();
  useUpdateCheck(libraryHydrated&&connected&&!settings.offlineMode);
  const {documents:onlineLyricsMap,states:libraryLyricsStates,retry:retryLibraryLyrics,retryMissing:retryMissingLyrics}=useLibraryLyrics(localTracks,currentTrackId,networkAllowed?settings.preferredLyricsProvider:"local");
  const onMetadataUpdate=useCallback((id:string,patch:Partial<Track>)=>{setLocalTracks(prev=>prev.map(t=>t.id===id?{...t,...patch}:t));},[]);
  const {searching:metadataSearching,retry:retryMetadata}=useMusicIntelligence(localTracks,currentTrackId,onMetadataUpdate,networkAllowed);
  const lyricsStatus=lyricsLabels[libraryLyricsStates[currentTrackId]||'queued'];
  const playbackRequest = useRef(0);
  const engineRef = useRef<SeamlessEngine | null>(null);
  useEffect(()=>{engineRef.current?.setVolume(volume,muted);},[volume,muted]);
  const readAudioTime=useCallback(()=>engineRef.current?.getCurrentTime()??0,[]);
  const readSpectrum=useCallback((bins:Uint8Array<ArrayBuffer>,transient=false,rhythm?:Float32Array)=>engineRef.current?.readSpectrum(bins,transient,rhythm)??0,[]);
  const hiddenGlobalFileInputRef = useRef<HTMLInputElement>(null);
  const librarySearchRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Merge local IndexedDB tracks + clearly marked demo catalog
  const allTracks = useMemo<Track[]>(() => {
    const favSet = new Set(favoriteIds);
    const merged = localTracks.length ? localTracks : DEMO_TRACKS;
    return merged.map((t) => ({
      ...t,
      favorite: favSet.has(t.id),
      playCount: playCounts[t.id] ?? t.playCount,
    }));
  }, [localTracks, favoriteIds, playCounts]);

  const allPlaylists = useMemo<Playlist[]>(() => {
    // User playlists saved in IndexedDB override or extend demo playlists
    const customMap = new Map(userPlaylists.map((p) => [p.id, p]));
    const demoResolved = DEMO_PLAYLISTS.map((p) => customMap.get(p.id) ?? p);
    const extraUser = userPlaylists.filter(
      (p) => !DEMO_PLAYLISTS.some((d) => d.id === p.id)
    );
    return localTracks.length ? userPlaylists : [...extraUser, ...demoResolved];
  }, [userPlaylists, localTracks.length]);

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) ?? allTracks[0] ?? null,
    [allTracks, currentTrackId]
  );

  const listeningHistory=useListeningHistory(currentTrackId,isPlaying,currentTrack?.source==="local",readAudioTime);
  const smartMixes=useMemo(()=>buildSmartMixes(allTracks,userPlaylists,listeningHistory),[allTracks,userPlaylists,listeningHistory]);
  const visualizerPlaylists=useMemo(()=>currentTrack?userPlaylists.filter(p=>!p.isDemo&&p.trackIds.includes(currentTrack.id)).map(p=>p.name):[],[userPlaylists,currentTrack?.id]);
  const liveSound=useMemo(()=>effectiveSound(settings.sound,currentTrack,visualizerPlaylists),[settings.sound,currentTrack,visualizerPlaylists]);
  useEffect(()=>{engineRef.current?.setSoundSettings(liveSound);engineRef.current?.setTrackGainDb(liveSound.normalizeVolume?normalizationDb(currentTrack?.audioLevel):0);},[liveSound,currentTrack?.audioLevel]);
  const levelScan=useRef(false),levelAttempts=useRef(new Set<string>());
  useEffect(()=>{
    const t=currentTrack;
    if(!liveSound.normalizeVolume||!isPlaying||!t||t.source!=='local'||t.audioLevel||t.audioLevelScanned||levelAttempts.current.has(t.id))return;
    if(t.durationSec<=0||t.durationSec>360||(t.fileSizeBytes??0)>25*1024*1024)return;
    const timer=window.setTimeout(()=>{if(levelScan.current)return;levelScan.current=true;levelAttempts.current.add(t.id);
      void (async()=>{try{
        const blob=await libraryRepo.getTrackAudioBlob(t.id);if(!blob)return;
        const level=await analyzeTrackLevel(blob,t.durationSec);
        const patch:Partial<Track>={audioLevel:level??undefined,audioLevelScanned:true};
        if(await libraryRepo.patchLocalTrack(t.id,patch))onMetadataUpdate(t.id,patch);
      }catch{}finally{levelScan.current=false;}})();
    },700);
    return()=>clearTimeout(timer);
  },[liveSound.normalizeVolume,isPlaying,currentTrack?.id,currentTrack?.audioLevel,currentTrack?.audioLevelScanned,onMetadataUpdate]);
  const profileAttempts=useRef(new Set<string>());
  const profileBusy=useRef(false);const [profileRevision,setProfileRevision]=useState(0);
  useEffect(()=>{
    if(!networkAllowed||profileBusy.current)return;
    const eligible=(t:Track)=>!t.isDemo&&!t.visualizerProfile&&t.artist!=="Artiste local"&&["standard","anime"].includes(detectVisualizerProfile(t))&&!profileAttempts.current.has(t.id+profileSignature(t))&&!(t.catalogProfileKey===profileSignature(t)&&Date.now()-(t.catalogProfileCheckedAt??0)<7*86400000);
    const t=currentTrack&&eligible(currentTrack)?currentTrack:localTracks.find(eligible);if(!t)return;
    const key=profileSignature(t),attempt=t.id+key;
    const timer=window.setTimeout(()=>{if(profileBusy.current)return;profileBusy.current=true;profileAttempts.current.add(attempt);void (async()=>{
      try{
        const params=new URLSearchParams({title:t.title,artist:t.artist,album:t.album,duration:String(t.durationSec)});
        const response=await fetch('/api/music/profile?'+params,{signal:AbortSignal.timeout(65000)});
        if(!response.ok)return;
        const data=await response.json() as {result:CatalogProfile|null;complete:boolean};
        if(!data.complete&&!data.result)return;
        const latest=await libraryRepo.getLocalTrack(t.id);
        if(!latest||profileSignature(latest)!==key)return;
        const patch:Partial<Track>={catalogProfile:data.result??undefined,catalogProfileKey:key,catalogProfileCheckedAt:Date.now()};
        if(await libraryRepo.patchLocalTrack(t.id,patch,{title:t.title,artist:t.artist,album:t.album}))onMetadataUpdate(t.id,patch);
      }catch{/* Preserve normal player on network failure. */}finally{profileBusy.current=false;setProfileRevision(n=>n+1);}
    })();},1600);
    return()=>{clearTimeout(timer);};
  },[networkAllowed,localTracks,profileRevision,currentTrack?.id,currentTrack?.title,currentTrack?.artist,currentTrack?.durationSec,currentTrack?.visualizerProfile,onMetadataUpdate]);
  const scannedGenres=useRef(new Set<string>());
  useEffect(()=>{
    if(!immersiveOpen||!currentTrack||currentTrack.source!=='local'||currentTrack.genreScanned||scannedGenres.current.has(currentTrack.id))return;
    const id=currentTrack.id;scannedGenres.current.add(id);
    void (async()=>{try{
      const blob=await libraryRepo.getTrackAudioBlob(id);if(!blob)return;
      const genre=await readEmbeddedGenre(blob);
      const patch:Partial<Track>={genreScanned:true,embeddedGenre:genre};
      if(await libraryRepo.patchLocalTrack(id,patch))onMetadataUpdate(id,patch);
    }catch{scannedGenres.current.delete(id);}})();
  },[immersiveOpen,currentTrack,onMetadataUpdate]);
  const changeTrackProfile=useCallback(async(id:string,profile:Track['visualizerProfile'])=>{
    const patch:Partial<Track>={visualizerProfile:profile};
    try{if(await libraryRepo.patchLocalTrack(id,patch))onMetadataUpdate(id,patch);}catch{}
  },[onMetadataUpdate]);

  const queueTracks = useMemo(() => {
    const byId=new Map(allTracks.map(t=>[t.id,t]));
    const resolved = queueIds
      .map((id) => byId.get(id))
      .filter((t): t is Track => Boolean(t));
    return resolved.length > 0 ? resolved : allTracks;
  }, [queueIds, allTracks]);

  const [enhancedLyrics,setEnhancedLyrics]=useState<Record<string,LyricsDocument>>({});
  const [amllStatuses,setAmllStatuses]=useState<Record<string,string>>({});
  const amllAttempts=useRef(new Set<string>());
  const [amllRetry,setAmllRetry]=useState(0);
  const confirmRecognition=useCallback(async(track:Track,match:{title:string;artist:string;provider:string;coverUrl?:string},automatic=false)=>{
    const saved=await libraryRepo.confirmAcousticMatch(track,match,automatic);
    setEnhancedLyrics(p=>{const next={...p};delete next[track.id];return next;});
    setAmllStatuses(p=>({...p,[track.id]:""}));
    for(const key of amllAttempts.current)if(key.startsWith(track.id+"|"))amllAttempts.current.delete(key);
    onMetadataUpdate(track.id,saved);retryLibraryLyrics(track.id);
  },[onMetadataUpdate,retryLibraryLyrics]);
  const acoustic=useAcousticEnrichment(localTracks,libraryLyricsStates,Boolean(settings.acousticAuto),networkAllowed,confirmRecognition);
  const editLibraryTrack=useCallback(async(track:Track,edit:import("@/lib/library-studio").LibraryEdit,restore?:boolean)=>{
    const saved=await libraryRepo.editTrack(track,edit,restore);
    setEnhancedLyrics(p=>{const next={...p};delete next[track.id];return next;});
    setAmllStatuses(p=>({...p,[track.id]:""}));
    for(const key of amllAttempts.current)if(key.startsWith(track.id+"|"))amllAttempts.current.delete(key);
    onMetadataUpdate(track.id,saved);retryLibraryLyrics(track.id);
  },[onMetadataUpdate,retryLibraryLyrics]);
  const activeLyrics = useMemo<LyricsDocument | null>(() => {
    if (!currentTrack) return null;
    const customRaw = customLyricsMap[currentTrack.id];
    if (customRaw) {
      return buildLyricsDocument(currentTrack.id, customRaw, 'local_lrc');
    }
    return enhancedLyrics[currentTrack.id] ?? onlineLyricsMap[currentTrack.id] ?? getDemoLyricsForTrack(currentTrack.id);
  }, [currentTrack, customLyricsMap, onlineLyricsMap,enhancedLyrics]);
  const recordingEnd=activeLyrics?.recordingDurationSec;
  useEffect(()=>{if(currentTrack)engineRef.current?.setPlaybackEnd(currentTrack.id,currentTrack.animeOutroSkip!==false&&detectVisualizerProfile(currentTrack)==="anime"&&activeLyrics?.synced&&recordingEnd?recordingEnd:null);},[currentTrack?.id,currentTrack?.animeOutroSkip,recordingEnd,activeLyrics?.synced]);
  useEffect(()=>{
    if(!networkAllowed||!immersiveOpen||!currentTrack||currentTrack.isDemo||settings.preferredLyricsProvider==='local')return;
    const track=currentTrack;
    const attemptKey=track.id+'|'+profileSignature(track)+'|'+(track.recognitionRevision??0);
    if(amllAttempts.current.has(attemptKey)||activeLyrics?.source==='amll'||customLyricsMap[track.id])return;
    if(activeLyrics?.lines.some(l=>(l.words?.length??0)>1))return;
    amllAttempts.current.add(attemptKey);
    setAmllStatuses(p=>({...p,[track.id]:'Recherche TTML…'}));
    void (async()=>{
     try{
      const custom=await libraryRepo.getCustomLyrics(track.id);
      if(custom){setAmllStatuses(p=>({...p,[track.id]:''}));return;}
      const cached=await libraryRepo.getOnlineLyrics(track.id);
      if(cached?.source==='amll'){const latest=await libraryRepo.getLocalTrack(track.id);if(!latest||(latest.recognitionRevision??0)!==(track.recognitionRevision??0))return;setEnhancedLyrics(p=>({...p,[track.id]:cached}));setAmllStatuses(p=>({...p,[track.id]:'Mot par mot'}));return;}
      const found=await fetchAmll(track);
      if(found){const best=await libraryRepo.saveOnlineLyrics(track.id,found,track.recognitionRevision??0);if(!best)return;setEnhancedLyrics(p=>({...p,[track.id]:best}));}
      setAmllStatuses(p=>({...p,[track.id]:found?'Mot par mot':'TTML non trouvé'}));
     }catch{setAmllStatuses(p=>({...p,[track.id]:'TTML indisponible'}));}
    })();
  },[networkAllowed,immersiveOpen,currentTrack,activeLyrics,customLyricsMap,settings.preferredLyricsProvider,amllRetry]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  // Hydrate IndexedDB local tracks, playlists, favorites, playCounts, and settings on mount
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [savedTracks, savedPlaylists, savedFavs, savedCounts, savedSettings] =
          await Promise.all([
            libraryRepo.getAllLocalTracks(),
            libraryRepo.getPlaylists(),
            libraryRepo.getFavorites(),
            libraryRepo.getPlayCounts(),
            libraryRepo.getSettings(),
          ]);

        if (cancelled) return;

        if (savedTracks.length > 0) {
          setLocalTracks(savedTracks.map(t => FALLBACK_COVERS.includes(t.coverUrl) ? {...t,coverUrl:UNKNOWN_COVER}:t));
          setQueueIds((prev) => {
            const existing = new Set(prev);
            const newIds = savedTracks
              .map((t) => t.id)
              .filter((id) => !existing.has(id));
            return [...newIds, ...prev];
          });
        }
        if (savedPlaylists.length > 0) setUserPlaylists(savedPlaylists);
        if (savedFavs.length > 0) setFavoriteIds(savedFavs);
        if (Object.keys(savedCounts).length > 0) {
          setPlayCounts((prev) => ({ ...prev, ...savedCounts }));
        }
        if (savedSettings) {
          setSettings({...DEFAULT_SETTINGS,...savedSettings});
          setVolume(savedSettings.defaultVolume);
        }
      } catch {
        // Fallback smoothly to default demo state
      } finally {if(!cancelled)setLibraryHydrated(true);}
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Notify the desktop host after IndexedDB hydration and the React commit.
  useEffect(()=>{
    if(!libraryHydrated||startupSent.current)return;
    const host=(window as unknown as {chrome?:{webview?:{postMessage:(m:string)=>void}};__TELEMUSIC_DESKTOP__?:boolean});
    if(!host.__TELEMUSIC_DESKTOP__||!host.chrome?.webview)return;
    const bridge=host.chrome.webview;
    const ready=()=>{
      if(startupSent.current)return;
      startupSent.current=true;
      bridge.postMessage('window:ready');
    };
    // Wait for the selected local track, but don't block startup on missing audio.
    if(localTracks.length&&currentTrackId.startsWith('demo-')){
      const timer=window.setTimeout(ready,450);
      return ()=>clearTimeout(timer);
    }
    ready();
  },[libraryHydrated,localTracks.length,currentTrackId]);

  // Hydrate custom lyrics for current track from IndexedDB when switching tracks
  useEffect(() => {
    if (!currentTrackId) return;
    let cancelled = false;
    libraryRepo.getCustomLyrics(currentTrackId).then((raw) => {
      if (!cancelled && raw) {
        setCustomLyricsMap((prev) => ({ ...prev, [currentTrackId]: raw }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrackId]);

  const coverBusy=useRef(false);
  const [coverRevision,setCoverRevision]=useState(0);
  const coverNetwork=useRef(networkAllowed);coverNetwork.current=networkAllowed;
  useEffect(()=>{
    if(!networkAllowed||coverBusy.current)return;
    const keyFor=(t:Track)=>[t.id,t.title,t.artist,t.album,t.animeIdentity?.anime,t.catalogProfile?.anime,t.youtubeSourceTitle].join("|");
    const track=localTracks.find(t=>(!t.coverUrl||t.coverUrl===UNKNOWN_COVER)&&(t.artist!=='Artiste local'||detectVisualizerProfile(t)==='anime'||!!t.youtubeVideoId)&&!coverAttempts.current.has(keyFor(t)));
    if(!track)return;
    const timer=window.setTimeout(async()=>{
      if(coverBusy.current||!coverNetwork.current)return;
      coverBusy.current=true;coverAttempts.current.add(keyFor(track));
      try{
        const found=await fetchCover(track);
        if(!found||!coverNetwork.current)return;
        const latest=await libraryRepo.getLocalTrack(track.id);
        if(!latest||(latest.coverUrl&&latest.coverUrl!==UNKNOWN_COVER)||keyFor(latest)!==keyFor(track))return;
        const patch={coverUrl:found.coverUrl,artworkSource:found.source,artworkReleaseId:found.releaseId,artworkAnime:found.anime,artworkAnimeId:found.animeId};
        if(await libraryRepo.patchLocalTrack(track.id,patch,{title:track.title,artist:track.artist,album:track.album,recognitionRevision:track.recognitionRevision??0,coverUrl:latest.coverUrl}))onMetadataUpdate(track.id,patch);
      }catch{}finally{coverBusy.current=false;setCoverRevision(n=>n+1);}
    },250);
    return()=>clearTimeout(timer);
  },[localTracks,networkAllowed,coverRevision,onMetadataUpdate]);

  const appearance=sanitizeAppearance(settings.appearance);
  const reduceVisuals=appearance.motion!=="full"||appearance.theme==="oled";
  useEffect(()=>{const root=document.documentElement;root.dataset.tmTheme=appearance.theme;root.dataset.tmGlass=String(appearance.glass);root.dataset.tmMotion=appearance.motion;root.style.setProperty("--tm-blur",(appearance.glass/65*12*(appearance.theme==="frosted"?1.5:1)).toFixed(2)+"px");},[appearance.theme,appearance.glass,appearance.motion]);
  const paletteCover=currentTrack?.coverUrl;
  const trackPalette=currentTrack?.palette;
  // Apply adaptive artwork colors to CSS custom properties
  useEffect(() => {
    const fixed=fixedThemePalette(appearance.theme);
    if(fixed){applyPaletteToRoot(fixed);return;}
    if (!paletteCover) {
      applyPaletteToRoot(FALLBACK_PALETTE);
      return;
    }

    let cancelled = false;
    if (trackPalette) {
      applyPaletteToRoot(trackPalette);
    }

    extractPaletteFromImage(paletteCover, trackPalette).then(
      (palette) => {
        if (!cancelled) {
          applyPaletteToRoot(palette);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [paletteCover,trackPalette,appearance.theme]);

  // Sync ecoMode attribute on root HTML element
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute(
      'data-eco-mode',
      settings.ecoMode ? 'true' : 'false'
    );
  }, [settings.ecoMode]);

  // Refs for stable callbacks inside audio engine
  const handleEndedRef = useRef<() => void>(() => {});

  // Initialize playback engine once
  useEffect(() => {
    const engine = new SeamlessEngine({
      onTransition:(track,time)=>{
        setCurrentTrackId(track.id);setDurationSec(track.durationSec);setCurrentTimeSec(time);setIsPlaying(true);
        setPlayCounts(prev=>{const updated={...prev,[track.id]:(prev[track.id]??track.playCount)+1};libraryRepo.savePlayCounts(updated).catch(()=>undefined);return updated;});
      },
      onTimeUpdate: (cur, dur) => {
        setCurrentTimeSec(prev=>Math.abs(prev-cur)>=0.23||cur===0?cur:prev);
        if (dur > 0) setDurationSec(dur);
      },
      onEnded: () => {
        handleEndedRef.current();
      },
      onError: (msg) => {
        setIsPlaying(false);
        showToast(msg);
      },
    });

    engineRef.current = engine;
    engine.loadTrack(initialDemo, null, initialDemo===DEMO_TRACKS[0]?84:0);
    engine.setVolume(DEFAULT_SETTINGS.defaultVolume, false);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [showToast,initialDemo]);

  const loadAndPlayTrack = useCallback(
    async (trackId: string, nextQueue?: string[], autoPlay = true, startAt=0, openLyrics=false, selectedSource?:HTMLElement|null) => {
      const target = allTracks.find((t) => t.id === trackId);
      if (!target || !engineRef.current) return;
      const request = ++playbackRequest.current;
      engineRef.current.clearNext();

      let blob: Blob | null = null;
      if (target.source === 'local') {
        blob = await libraryRepo.getTrackAudioBlob(target.id);
        if (request !== playbackRequest.current) return;
        if (!blob) { showToast(tr('Le fichier audio local est indisponible.')); return; }
      }
      if (request !== playbackRequest.current || !engineRef.current) return;
      const start=Math.max(0,Math.min(startAt,Math.max(0,target.durationSec-1)));
      const commitTrack=()=>{if(nextQueue?.length)setQueueIds(nextQueue);setLyricsEntry(openLyrics?{id:target.id,token:++lyricsToken.current}:null);if(openLyrics){setImmersiveRetained(true);setImmersiveOpen(true);setSearchOpen(false);setMobileMenuOpen(false);}setCurrentTrackId(target.id);setDurationSec(target.durationSec);setCurrentTimeSec(start);};
      if(openLyrics&&!document.querySelector('.tm-player-layer[data-open=true]'))transitionPlayer(commitTrack,settings.ecoMode||sanitizeAppearance(settings.appearance).motion==="off",selectedSource??null);else commitTrack();

      const sound=effectiveSound(settings.sound,target,userPlaylists.filter(p=>!p.isDemo&&p.trackIds.includes(target.id)).map(p=>p.name));
      engineRef.current.setSoundSettings(sound);
      engineRef.current.setTrackGainDb(sound.normalizeVolume?normalizationDb(target.audioLevel):0);
      engineRef.current.loadTrack(target, blob, start);

      if (autoPlay) {
        setIsPlaying(true);
        await engineRef.current.play();
        setPlayCounts((prev) => {
          const updated = { ...prev, [target.id]: (prev[target.id] ?? target.playCount) + 1 };
          libraryRepo.savePlayCounts(updated).catch(() => undefined);
          return updated;
        });
      } else {
        setIsPlaying(false);
      }
    },
    [allTracks, showToast,settings.sound,settings.ecoMode,settings.appearance,userPlaylists]
  );

  const restoredOnce=useRef(false);
  useEffect(()=>{
    if(!libraryHydrated||!localTracks.length||!currentTrackId.startsWith('demo-'))return;
    let saved:SavedSession|null=null;
    if(!restoredOnce.current){restoredOnce.current=true;try{saved=restoreSession(localStorage.getItem(SESSION_KEY),localTracks);}catch{}}
    if(saved){setShuffle(saved.shuffle);setRepeat(saved.repeat);void loadAndPlayTrack(saved.id,saved.queue,false,saved.position);return;}
    const first=[...localTracks].sort((a,b)=>b.addedAt-a.addedAt)[0];
    void loadAndPlayTrack(first.id,localTracks.map(t=>t.id),false);
  },[libraryHydrated,localTracks,currentTrackId,loadAndPlayTrack]);
  const sessionSnapshot=useRef<()=>void>(()=>{});
  sessionSnapshot.current=()=>{
    if(!libraryHydrated||!localTracks.some(t=>t.id===currentTrackId))return;
    try{const data:SavedSession={version:1,id:currentTrackId,position:readAudioTime(),queue:queueIds,shuffle,repeat};localStorage.setItem(SESSION_KEY,JSON.stringify(data));}catch{}
  };
  useEffect(()=>{
    const save=()=>sessionSnapshot.current(),timer=window.setInterval(save,5000);
    const host=nativeBridge(),receive=(e:MessageEvent)=>{if(e.data==='session:flush')save();};
    host?.addEventListener('message',receive);window.addEventListener('pagehide',save);window.addEventListener('tm-session-flush',save);
    document.addEventListener('visibilitychange',save);
    return()=>{clearInterval(timer);host?.removeEventListener('message',receive);window.removeEventListener('pagehide',save);window.removeEventListener('tm-session-flush',save);document.removeEventListener('visibilitychange',save);};
  },[]);
  useEffect(()=>{sessionSnapshot.current();},[currentTrackId,isPlaying,queueIds,shuffle,repeat]);

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      await engine.play();
    }
  }, [isPlaying]);

  const handleNext = useCallback(() => {
    const ids = queueTracks.map((t) => t.id);
    if (!ids.length) return;
    const curIdx = ids.indexOf(currentTrackId);

    if (shuffle && ids.length > 1) {
      const candidates = ids.filter((id) => id !== currentTrackId);
      const nextId = candidates[Math.floor(Math.random() * candidates.length)];
      loadAndPlayTrack(nextId, undefined, true);
      return;
    }

    const nextIdx = curIdx >= 0 ? (curIdx + 1) % ids.length : 0;
    loadAndPlayTrack(ids[nextIdx], undefined, true);
  }, [queueTracks, currentTrackId, shuffle, loadAndPlayTrack]);

  const handlePrev = useCallback(() => {
    if (readAudioTime() > 3 && engineRef.current) {
      engineRef.current.seek(0);
      return;
    }
    const ids = queueTracks.map((t) => t.id);
    if (!ids.length) return;
    const curIdx = ids.indexOf(currentTrackId);
    const prevIdx = curIdx > 0 ? curIdx - 1 : ids.length - 1;
    loadAndPlayTrack(ids[prevIdx], undefined, true);
  }, [readAudioTime, queueTracks, currentTrackId, loadAndPlayTrack]);

  useEffect(() => {
    handleEndedRef.current = () => {
      if (repeat === 'one' && engineRef.current) {
        engineRef.current.seek(0);
        engineRef.current.play().catch(() => undefined);
        setIsPlaying(true);
        return;
      }
      const ids = queueTracks.map((t) => t.id);
      const idx = ids.indexOf(currentTrackId);
      if (repeat === 'off' && idx === ids.length - 1 && !shuffle) {
        setIsPlaying(false);
        return;
      }
      handleNext();
    };
  }, [repeat, queueTracks, currentTrackId, shuffle, handleNext]);

  const [seekRevision,setSeekRevision]=useState(0);
  const transitions=sanitizeSound(settings.sound);
  const upcoming=useMemo(()=>nextLocalTrack(queueTracks,currentTrackId,repeat,shuffle),[queueTracks,currentTrackId,repeat,shuffle]);
  const shouldPreload=Boolean(transitions.preloadNext&&isPlaying&&currentTrack?.source==="local"&&upcoming&&durationSec-currentTimeSec<=Math.max(15,(transitions.crossfadeSec??0)+8));
  useEffect(()=>{engineRef.current?.configure(Boolean(transitions.preloadNext),transitions.crossfadeSec??0);},[transitions.preloadNext,transitions.crossfadeSec]);
  useEffect(()=>{
    const engine=engineRef.current;engine?.clearNext();
    if(!engine||!shouldPreload||!upcoming)return;
    let cancelled=false;const ticket=playbackRequest.current;
    void (async()=>{try{const blob=await libraryRepo.getTrackAudioBlob(upcoming.id);if(!blob||cancelled||ticket!==playbackRequest.current||engine!==engineRef.current)return;
      const sound=effectiveSound(settings.sound,upcoming,userPlaylists.filter(p=>!p.isDemo&&p.trackIds.includes(upcoming.id)).map(p=>p.name));
      engine.prepareNext(upcoming,blob,sound,sound.normalizeVolume?normalizationDb(upcoming.audioLevel):0);
    }catch{/* normal transition remains available */}})();
    return()=>{cancelled=true;};
  },[shouldPreload,upcoming?.id,currentTrackId,settings.sound,userPlaylists,seekRevision,transitions.preloadNext]);
  const handleSeek = useCallback((timeSec: number) => {
    engineRef.current?.seek(timeSec);setSeekRevision(v=>v+1);
  }, []);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      setVolume(nextVol);
      const nextMuted = nextVol === 0;
      setMuted(nextMuted);
      engineRef.current?.setVolume(nextVol, nextMuted);
      setSettings((prev) => {
        const updated = { ...prev, defaultVolume: nextVol };
        libraryRepo.saveSettings(updated).catch(() => undefined);
        return updated;
      });
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setVolume(volume, next);
      return next;
    });
  }, [volume]);

  const handleToggleFavorite = useCallback((trackId: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(trackId);
      const next = exists
        ? prev.filter((id) => id !== trackId)
        : [...prev, trackId];
      libraryRepo.saveFavorites(next).catch(() => undefined);
      return next;
    });
  }, []);

  const addAlbumFavorites=useCallback((ids:string[])=>{
    const next=Array.from(new Set([...favoriteIds,...ids]));
    setFavoriteIds(next);
    libraryRepo.saveFavorites(next).catch(()=>showToast(tr('Impossible d’enregistrer les favoris.')));
  },[favoriteIds,showToast]);

  // Local audio file import -> analyze waveform + persist Blob in IndexedDB
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[], quiet=false, youtube?:{id:string;title:string}):Promise<string[]> => {
      const inputFiles = Array.from(fileList);
      const files = inputFiles.filter(
        (f) =>
          f.type.startsWith('audio/') ||
          /\.(mp3|wav|flac|m4a|ogg|opus|aac|webm)$/i.test(f.name)
      );

      if (files.length === 0) {
        showToast(tr('Aucun fichier audio reconnu.'));
        return [];
      }

      const batchJobId = `local-import-${Date.now()}`;
      const existingTracks=await libraryRepo.getAllLocalTracks();
      const importedIds:string[]=[];
      if(!quiet)setImportJobs((prev) => [
        {
          id: batchJobId,
          title:
            files.length === 1
              ? parseAudioFileName(files[0].name).title
              : `Import local (${files.length} fichiers)`,
          source: 'local',
          coverUrl: FALLBACK_COVERS[files.length % FALLBACK_COVERS.length],
          trackCount: files.length,
          progress: 12,
          status: 'importing',
          message: 'Préparation de vos morceaux…',
          isDemo: false,
        },
        ...prev,
      ]);

      let addedCount = 0;
      let skippedCount = 0;
      let firstAddedId: string | null = null;
      const newTracksBatch: Track[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fallback = parseAudioFileName(file.name);
        const tags = await readAudioTags(file);
        const parsed = {title: tags.title || fallback.title, artist: tags.artist || fallback.artist, album: tags.album || fallback.album};

        const contentHash=await hashAudio(file);
        let duplicate:Track|undefined;
        if(contentHash){for(const t of [...existingTracks,...newTracksBatch]){
          if(t.source!=="local"||t.fileSizeBytes!==file.size)continue;
          let hash=t.contentHash;
          if(!hash){const old=await libraryRepo.getTrackAudioBlob(t.id).catch(()=>null);if(old)hash=await hashAudio(old);if(hash)await libraryRepo.patchLocalTrack(t.id,{contentHash:hash}).catch(()=>false);}
          if(contentHashMatch(hash,contentHash)){duplicate=t;break;}
        }}
        if(duplicate){skippedCount+=1;importedIds.push(duplicate.id);continue;}

        const analyzed = await analyzeLocalAudioFile(file, Date.now() + i);
        const trackId = `local-${Date.now()}-${i}-${Math.random()
          .toString(36)
          .slice(2, 6)}`;

        const newTrack: Track = {
          id: trackId,
          title: parsed.title,
          artist: parsed.artist,
          album: parsed.album,
          durationSec: tags.duration || analyzed.durationSec,
          coverUrl: tags.coverUrl || UNKNOWN_COVER,
          artworkSource: tags.coverUrl ? "Fichier audio" : undefined,
          embeddedGenre:tags.genre,genreScanned:true,
          source: 'local',
          status: 'offline',
          favorite: false,
          addedAt: Date.now() + i,
          playCount: 0,
          fileSizeBytes: file.size,
          contentHash,
          mimeType: file.type || 'audio/mpeg',
          fileName: file.name,
          ...(youtube?{youtubeVideoId:youtube.id,youtubeSourceTitle:youtube.title.slice(0,240)}:{}),
          waveform: analyzed.waveform,
          audioLevel:analyzed.audioLevel,
          isDemo: false,
        };

        await libraryRepo.saveLocalTrack(newTrack, file);
        const stem=(name:string)=>name.replace(/\.[^.]+$/,'').toLocaleLowerCase();
        const sidecar=inputFiles.find(f=>/\.(lrc|ttml)$/i.test(f.name)&&stem(f.name)===stem(file.name));
        const embedded=sidecar?await sidecar.text():tags.embeddedLyrics;
        if(embedded?.trim())await libraryRepo.saveCustomLyrics(newTrack.id,embedded);
        newTracksBatch.push(newTrack);importedIds.push(newTrack.id);
        // Start the normal artwork, metadata and lyric queues immediately, not after a large batch.
        setLocalTracks(prev=>[newTrack,...prev]);setQueueIds(prev=>[newTrack.id,...prev]);
        if (!firstAddedId) firstAddedId = newTrack.id;
        addedCount += 1;

        const pct = Math.round(((i + 1) / files.length) * 100);
        if(!quiet)setImportJobs((prev) =>
          prev.map((j) =>
            j.id === batchJobId ? { ...j, progress: pct } : j
          )
        );
      }

      if(!quiet)setImportJobs((prev) =>
        prev.map((j) =>
          j.id === batchJobId
            ? {
                ...j,
                progress: 100,
                status: 'completed',
                message: `${addedCount} importé(s)${
                  skippedCount > 0 ? ` · ${skippedCount} doublon(s) ignoré(s)` : ''
                }`,
              }
            : j
        )
      );

      if (newTracksBatch.length > 0) {

        if(!quiet)showToast(
          `${addedCount} fichier${addedCount > 1 ? 's' : ''} audio importé${
            addedCount > 1 ? 's' : ''
          } dans votre bibliothèque.`
        );
      } else if (skippedCount > 0&&!quiet) {
        showToast(tr('Ce fichier est déjà présent dans votre bibliothèque locale.'));
      }
      return importedIds;
    },
    [showToast]
  );

  const handleDeleteLocalTrack = useCallback(
    async (trackId: string) => {
      await libraryRepo.deleteLocalTrack(trackId);
      setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));
      setQueueIds((prev) => prev.filter((id) => id !== trackId));
      if (currentTrackId === trackId) {
        engineRef.current?.pause();
        setIsPlaying(false);
        setCurrentTrackId(DEMO_TRACKS[0].id);
        if(localTracks.length===1)engineRef.current?.loadTrack(DEMO_TRACKS[0],null,0);
      }
      showToast(tr('Fichier local supprimé de la bibliothèque.'));
    },
    [currentTrackId, showToast, localTracks.length]
  );

  const handleCreatePlaylist = useCallback(
    async (name: string, subtitle: string, ids:string[] = []) => {
      const playlist: Playlist = {
        id: "pl-user-"+crypto.randomUUID(),
        name,
        subtitle,
        coverUrl: UNKNOWN_COVER,
        trackIds: [...new Set(ids)].filter(id=>allTracks.some(t=>t.id===id)),
        createdAt: Date.now(),
        isDemo: false,
      };
      await libraryRepo.savePlaylist(playlist);
      setUserPlaylists((prev) => [playlist, ...prev]);
      showToast(`Playlist « ${name} » créée.`);
      return playlist.id;
    },
    [allTracks, showToast]
  );

  const handleDeletePlaylist = useCallback(
    async (playlistId: string) => {
      await libraryRepo.deletePlaylist(playlistId);
      setUserPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      showToast(tr('Playlist supprimée.'));
    },
    [showToast]
  );

  const playlistWrites=useRef<Promise<unknown>>(Promise.resolve());
  const handleEditPlaylist=useCallback((id:string,patch:Partial<Pick<Playlist,"name"|"subtitle"|"trackIds">>)=>{const work=playlistWrites.current.catch(()=>{}).then(async()=>{const latest=(await libraryRepo.getPlaylists()).find(x=>x.id===id);if(!latest||latest.isDemo)throw Error("Playlist indisponible");const updated={...latest,...patch,...(patch.trackIds?{trackIds:[...new Set(patch.trackIds)]}:{})};await libraryRepo.savePlaylist(updated);setUserPlaylists(prev=>prev.map(p=>p.id===id?updated:p));});playlistWrites.current=work;return work;},[]);
  const handleAddTrackToPlaylist = useCallback(
    async (trackId: string, playlistId: string) => {
      const target = allPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.trackIds.includes(trackId)) {
        showToast(`Déjà présent dans « ${target.name} ».`);
        return;
      }
      const updated: Playlist = {
        ...target,
        trackIds: [...target.trackIds, trackId],
      };
      await libraryRepo.savePlaylist(updated);
      setUserPlaylists((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists
          ? prev.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev];
      });
      showToast(`Titre ajouté à « ${target.name} ».`);
    },
    [allPlaylists, showToast]
  );

  const handleImportLyricsFile = useCallback(
    async (trackId: string, file: File) => {
      const text = await file.text();
      await libraryRepo.saveCustomLyrics(trackId, text);
      setCustomLyricsMap((prev) => ({ ...prev, [trackId]: text }));
      showToast(`Paroles « ${file.name} » associées et sauvegardées.`);
    },
    [showToast]
  );

  const handleAddYouTubePreviewJob=useCallback(async(url:string,format:'mp3'|'wav',authorized:boolean)=>{
    if(!authorized)return {ok:false,message:'Confirmez que vous êtes autorisé à télécharger ces titres.'};
    if(activeOnlineImport.current)return {ok:false,message:'Une importation est déjà en cours.'};
    const id='audio-import-'+Date.now();
    activeOnlineImport.current=id;stopOnlineImport.current=false;
    const job:ImportJob={id,title:'Playlist YouTube',source:'youtube_audio',url,coverUrl:UNKNOWN_COVER,trackCount:0,status:'importing',progress:0,isDemo:false,message:'Recherche des titres…'};
    setImportJobs(prev=>[job,...prev]);
    const update=(patch:Partial<ImportJob>)=>setImportJobs(prev=>prev.map(j=>j.id===id?{...j,...patch}:j));
    const ids:string[]=[];let failed=0;let total=0;let title='Playlist YouTube';
    try{
      const response=await fetch('/api/music/playlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url}),signal:AbortSignal.timeout(100000)});
      const data=await response.json();if(!response.ok)throw Error(data.error||'Playlist indisponible.');
      title=data.title;total=data.items.length;update({title,trackCount:total,message:'Préparation des morceaux…'});
      for(let i=0;i<total&&!stopOnlineImport.current;i++){
        const item=data.items[i];
        update({message:(i+1)+"/"+total+" · "+item.title});
        try{
          const res=await fetch('/api/music/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,format,authorized:true}),signal:AbortSignal.timeout(190000)});
          if(!res.ok)throw Error('Titre indisponible');
          const blob=await res.blob();
          const name=(item.artist?item.artist+' - ':'')+item.title;
          const imported=await handleImportFiles([new File([blob],name+'.'+format,{type:blob.type})],true,{id:item.id,title:item.title});
          ids.push(...imported);
          for(const trackId of imported){const track=await libraryRepo.getLocalTrack(trackId);if(!track||track.youtubeVideoId)continue;const patch={youtubeVideoId:item.id,youtubeSourceTitle:String(item.title).slice(0,240)};if(await libraryRepo.patchLocalTrack(trackId,patch))onMetadataUpdate(trackId,patch);}
          if(!imported.length)failed++;
        }catch{failed++;}
        update({progress:Math.round((i+1)/total*100)});
      }
      const unique=[...new Set(ids)];
      if(unique.length){
        const playlist:Playlist={id:'pl-'+id,name:title,subtitle:'Importation YouTube',coverUrl:UNKNOWN_COVER,trackIds:unique,createdAt:Date.now(),isDemo:false};
        await libraryRepo.savePlaylist(playlist);setUserPlaylists(prev=>[playlist,...prev]);
      }
      const stopped=stopOnlineImport.current;
      const message=unique.length+' titre(s) ajoutés'+(failed?' · '+failed+' indisponible(s)':'')+(stopped?' · Import interrompu':'')+(data.truncated?' · Limité à '+data.limit+' titres':'');
      update({status:unique.length?'completed':'error',message,...(stopped?{}:{progress:100})});
      if(stopped)update({progress:Math.round((ids.length+failed)/Math.max(total,1)*100)});
      return {ok:unique.length>0,message};
    }catch(e){const message=e instanceof Error?e.message:'Import impossible.';update({status:'error',message});return {ok:false,message};}
    finally{activeOnlineImport.current=null;stopOnlineImport.current=false;}
  },[handleImportFiles,onMetadataUpdate]);
  const videoAttempt=useRef(new Set<string>()),videoBusy=useRef(false);
  const [videoRevision,setVideoRevision]=useState(0);
  useEffect(()=>{if(!networkAllowed)return;let canceled=false;const timer=window.setTimeout(async()=>{if(activeOnlineImport.current||videoBusy.current){if(!canceled)setVideoRevision(n=>n+1);return;}const t=localTracks.find(t=>t.youtubeVideoId&&detectVisualizerProfile(t)==="anime"&&!t.animeVideoAvailable&&!videoAttempt.current.has(t.id));if(!t)return;videoAttempt.current.add(t.id);videoBusy.current=true;try{if(!await libraryRepo.getAnimeVideo(t.id)){const res=await fetch("/api/music/download",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:t.youtubeVideoId,format:"mp4",authorized:true}),signal:AbortSignal.timeout(190000)});if(!res.ok)throw Error("Video unavailable");const blob=await res.blob();if(!await libraryRepo.getAnimeVideo(t.id))await libraryRepo.saveAnimeVideo(t.id,new File([blob],t.title+".mp4",{type:"video/mp4"}));}const patch={animeVideoAvailable:true};if(await libraryRepo.patchLocalTrack(t.id,patch))onMetadataUpdate(t.id,patch);}catch{}finally{videoBusy.current=false;setVideoRevision(n=>n+1);}},1500);return()=>{canceled=true;clearTimeout(timer);};},[localTracks,networkAllowed,videoRevision,onMetadataUpdate]);
  const handleToggleJobPause=useCallback((id:string)=>{
    if(activeOnlineImport.current===id){stopOnlineImport.current=true;showToast(tr('Arrêt après le morceau en cours.'));}
  },[showToast]);
  const handlePauseAllJobs=useCallback(()=>{
    if(activeOnlineImport.current){stopOnlineImport.current=true;showToast(tr('Arrêt après le morceau en cours.'));}
  },[showToast]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...patch };
      libraryRepo.saveSettings(updated).catch(() => undefined);
      return updated;
    });
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'TeleMusic',
      settings,
      favorites: favoriteIds,
      playCounts,
      playlists: allPlaylists,
      localTracksMetadata: localTracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album,
        durationSec: t.durationSec,
        fileName: t.fileName,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'telemusic-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast(tr('Sauvegarde exportée.'));
  }, [settings, favoriteIds, playCounts, allPlaylists, localTracks, showToast]);

  const changeImmersive=useCallback((next:boolean,source?:HTMLElement|null)=>{
    if(next===immersiveOpen||!currentTrack)return;
    transitionPlayer(()=>{if(next){setImmersiveRetained(true);setLyricsEntry({id:currentTrack.id,token:++lyricsToken.current});}setImmersiveOpen(next);},settings.ecoMode||appearance.motion==="off",source);
  },[immersiveOpen,currentTrack,settings.ecoMode,appearance.motion]);

  useMobileSwipes(changeImmersive,handleNext,handlePrev);

  const {stack:records,current:record,open:openRecord,back:backRecord,reset:resetRecords}=useCollectionJourney();
  const explore=typeof window!=='undefined'&&nativeBridge()?openRecord:undefined;
  const [favoritesOpen,setFavoritesOpen]=useState(false);
  const [visit,setVisit]=useState(0);
  const [shortcut,setShortcut]=useState<Destination>();
  const navigate=useCallback((sec:NavSection,destination?:Destination)=>{

    const next=sec==='downloads'?'import':sec;
    changeDesktopPage(()=>{
      setImmersiveOpen(false);
      resetRecords();
      if(destination) savedScroll.current[next]=0;
      setShortcut(destination);
      setFavoritesOpen(destination?.kind==='favorites');
      setVisit(v=>v+1);
      setActiveSection(next);
    },immersiveOpen||activeSection===next||mobileMenuOpen);
  },[activeSection,immersiveOpen,mobileMenuOpen,resetRecords]);

  // Global keyboard shortcuts (Space, Ctrl+K, Ctrl+F, ArrowLeft/Right, M, L, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        changeDesktopPage(()=>{setImmersiveOpen(false);resetRecords();setShortcut(undefined);setFavoritesOpen(false);setActiveSection('library');},true);
        window.setTimeout(() => librarySearchRef.current?.focus(), 60);
        return;
      }

      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        else if (immersiveOpen) changeImmersive(false);
        else if (record&&!soundOpen&&!document.querySelector('dialog[open]'))backRecord();
        return;
      }

      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTimeSec + 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(Math.max(0, currentTimeSec - 5));
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        changeImmersive(!immersiveOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    searchOpen,record,backRecord,resetRecords,soundOpen,
    immersiveOpen,
    changeImmersive,
    handleTogglePlay,
    handleSeek,
    currentTimeSec,
    handleToggleMute,
  ]);

  useEffect(()=>{
    const publish=()=>nativeBridge()?.postMessage('discord:update:'+JSON.stringify({enabled:Boolean(settings.discordPresence)&&!settings.offlineMode,title:isPlaying&&settings.discordPresence?currentTrack?.title||'':'',artist:isPlaying&&settings.discordPresence?currentTrack?.artist||'':'',position:readAudioTime(),duration:durationSec}));
    publish();const timer=window.setInterval(publish,15000);return()=>clearInterval(timer);
  },[settings.discordPresence,settings.offlineMode,currentTrack?.id,currentTrack?.title,currentTrack?.artist,isPlaying,durationSec,seekRevision,readAudioTime]);
  const islandLyric = useMemo(() => {
    if (!activeLyrics?.lines?.length) return '';
    if (!activeLyrics.synced) return activeLyrics.lines[0]?.text || '';
    const nowMs = currentTimeSec * 1000;
    if (nowMs + settings.lyricsOffsetMs < activeLyrics.lines[0].timeMs - 600) return '';
    const idx = getActiveLyricIndex(activeLyrics.lines, nowMs, settings.lyricsOffsetMs);
    return idx >= 0 ? activeLyrics.lines[idx]?.text || '' : '';
  }, [activeLyrics, currentTimeSec, settings.lyricsOffsetMs]);
  const mini=useNativeMedia(currentTrack,isPlaying,durationSec,currentTimeSec,{
    play:()=>{if(!isPlaying)void handleTogglePlay();},
    pause:()=>{if(isPlaying)void handleTogglePlay();},
    toggle:()=>void handleTogglePlay(),
    prev:handlePrev,
    next:handleNext,
    seek:handleSeek,
    read:readAudioTime,
    favorite:()=>{if(currentTrack)handleToggleFavorite(currentTrack.id);},
    volumeDelta:(d)=>handleVolumeChange(Math.max(0,Math.min(1,Math.round(((muted?0:volume)+d)*100)/100))),
    openImmersive:()=>changeImmersive(true),
    openQueue:()=>navigate('library'),
  });
  useDesktopIsland(currentTrack,isPlaying,currentTimeSec,durationSec,readSpectrum,{
    lyric:islandLyric,
    favorite:Boolean(currentTrack&&favoriteIds.includes(currentTrack.id)),
    volume:muted?0:volume,
  });
  const windowVisible=useWindowVisible();
  const [effectsReady,setEffectsReady]=useState(()=>typeof document!=="undefined"&&document.documentElement.dataset.tmLaunching!=="true");
  useEffect(()=>{let t:number;const resume=()=>{clearTimeout(t);t=window.setTimeout(()=>setEffectsReady(true),1200);};if(document.documentElement.dataset.tmLaunching!=="true")resume();window.addEventListener("tm-launch-complete",resume);return()=>{clearTimeout(t);window.removeEventListener("tm-launch-complete",resume)}},[]);
  const sourceForTrack=useCallback((id:string)=>{const row=[...document.querySelectorAll<HTMLElement>("[data-tm-track-id]")].find(el=>el.dataset.tmTrackId===id&&el.getBoundingClientRect().width>0);const img=row?.querySelector("img");return img?.parentElement??null;},[]);
  const playFromView=useCallback((id:string,q?:string[],source?:HTMLElement|null)=>void loadAndPlayTrack(id,q,true,0,true,source===undefined?sourceForTrack(id):source),[loadAndPlayTrack,sourceForTrack]);
  const toggleFromView=useCallback(()=>{if(!isPlaying&&currentTrack){transitionPlayer(()=>{setLyricsEntry({id:currentTrack.id,token:++lyricsToken.current});setImmersiveRetained(true);setImmersiveOpen(true);},settings.ecoMode||appearance.motion==="off",sourceForTrack(currentTrack.id));}void handleTogglePlay();},[isPlaying,currentTrack,handleTogglePlay,sourceForTrack,settings.ecoMode,appearance.motion]);
  const openImport=useCallback(()=>hiddenGlobalFileInputRef.current?.click(),[]);
  const openMobile=useCallback(()=>setMobileMenuOpen(true),[]);
  const closeMobile=useCallback(()=>setMobileMenuOpen(false),[]);
  const openSearch=useCallback(()=>setSearchOpen(true),[]);
  const closeSearch=useCallback(()=>setSearchOpen(false),[]);
  useEffect(()=>{if(!libraryHydrated)return;const timer=window.setTimeout(()=>{setImmersiveRetained(true);void import("./AmllStage");void import("./AmllBackdrop");void import("./FunkReactor");},1200);return()=>clearTimeout(timer);},[libraryHydrated]);
  const openImmersive=useCallback((source?:HTMLElement|null)=>changeImmersive(true,source),[changeImmersive]);
  const mainScrollRef=useRef<HTMLElement>(null);
  useLayoutEffect(alignDesktopNav,[activeSection,mini,shortcut,favoritesOpen,allPlaylists]);
  const savedScroll=useRef<Partial<Record<NavSection,number>>>({});
  const detailScroll=useRef(0);
  useLayoutEffect(()=>{if(!immersiveOpen&&!mini&&mainScrollRef.current)mainScrollRef.current.scrollTop=record?detailScroll.current:(savedScroll.current[activeSection]??0);},[activeSection,immersiveOpen,mini,visit]);

  const visibleImportJobs = useMemo(()=>localTracks.length?importJobs.filter(j=>!j.isDemo):importJobs,[localTracks.length,importJobs]);
  const activeDownloadCount = visibleImportJobs.filter(isActiveImport).length;

  return (
    <MotionConfig reducedMotion={settings.ecoMode||appearance.motion==="off"?"always":"user"}>
    <div className="tm-app relative h-screen w-screen overflow-hidden flex flex-col" data-tm-hidden={!windowVisible?"true":"false"}>
      {/* Adaptive Artwork-Driven Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className={`ambient-backdrop ${
          ''
        }`}
      />

      <LivingGlass enabled={effectsReady&&windowVisible&&!settings.ecoMode&&appearance.motion==="full"&&appearance.theme!=="oled"&&!immersiveOpen&&!mini} playing={isPlaying} readSpectrum={readSpectrum}/><div className="tm-window-frame relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden">
      <DesktopTitlebar playing={isPlaying} animateLogo={effectsReady&&windowVisible&&!settings.ecoMode&&appearance.motion!=="off"} readSpectrum={readSpectrum}/>

      {mini?<MiniPlayer readSpectrum={readSpectrum} animateLogo={windowVisible&&!settings.ecoMode&&appearance.motion!=="off"} track={currentTrack} playing={isPlaying} position={currentTimeSec} duration={durationSec} muted={muted} onToggle={handleTogglePlay} onPrev={handlePrev} onNext={handleNext} onSeek={handleSeek} onMute={handleToggleMute} volume={volume} onVolume={handleVolumeChange} onFavorite={handleToggleFavorite} onSound={()=>setSoundOpen(true)}/>:<>
      {/* Hidden global audio file importer */}
      <input
        ref={hiddenGlobalFileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aac,.lrc,.ttml"
        className="hidden"
        aria-label={tr("Importer des fichiers audio locaux")}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Unified Liquid Glass Desktop Shell */}
      <div className="tm-content-frame relative flex-1 min-h-0 flex">
        <div className="tm-content-shell tm-library-surface flex-1 min-h-0 flex overflow-hidden" data-open={immersiveOpen?"true":"false"} data-suspended={immersiveOpen&&librarySuspended?"true":"false"} inert={immersiveOpen} aria-hidden={immersiveOpen}>
          {/* Persistent Sidebar */}
          <Sidebar
            activeSection={activeSection}
            desktop={!!explore}
            shortcut={favoritesOpen?{kind:'favorites'}:undefined}
            playlists={allPlaylists}
            onShortcut={navigate}
            onSelectSection={navigate}
            downloadCount={activeDownloadCount}
            localTrackCount={localTracks.length}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={closeMobile}
          />

          {/* Main content and playback share a single continuous column */}
          <div className="tm-main-column flex-1 min-w-0 min-h-0 flex flex-col relative">
          <UpdateNotice offline={Boolean(settings.offlineMode)} onOpen={()=>navigate("settings")}/>
          <main key={activeSection} ref={mainScrollRef} onScroll={e=>{if(!immersiveOpen){if(record)detailScroll.current=e.currentTarget.scrollTop;else savedScroll.current[activeSection]=e.currentTarget.scrollTop;}}} className="flex-1 min-w-0 min-h-0 glass-scroll relative overflow-y-auto px-4 sm:px-7 pt-4 sm:pt-5">
              
                <div key={activeSection} data-section={activeSection} data-record-open={!!record} className="tm-page-enter">
                  {records.map((entry,index)=><RecordDetail addFavorites={addAlbumFavorites} key={index+entry.id} kind={entry.kind} id={entry.id}
                    hidden={index!==records.length-1} tracks={allTracks} onExplore={openRecord} back={backRecord}
                    onPlay={playFromView} current={currentTrackId} playing={isPlaying} online={networkAllowed} favorite={handleToggleFavorite}/>)}
                  {activeSection === 'home' && (
                    <HomeView
                      smartMixes={smartMixes}
                      tracks={allTracks}
                      playlists={allPlaylists}
                      currentTrackId={currentTrackId}
                      isPlaying={isPlaying}
                      onPlayTrack={playFromView}
                      onTogglePlay={toggleFromView}
                      onToggleFavorite={handleToggleFavorite}
                      onOpenImmersive={openImmersive}
                      onOpenSearch={openSearch}
                      onNavigate={navigate}
                      onTriggerImport={openImport}
                      onOpenMobileMenu={openMobile}
                    />
                  )}

                  {(activeSection === 'library' ||
                    activeSection === 'import') && (
                    <LibraryView key={visit} onFilterChange={setFavoritesOpen} initialFavorites={shortcut?.kind==='favorites'} onExplore={activeSection==='library'?explore:undefined}
                      tracks={allTracks}
                      lyricsStates={libraryLyricsStates}
                      metadataSearching={metadataSearching}
                      onRetryMetadata={retryMetadata}
                      recognitionOnline={networkAllowed}
                      acousticAuto={Boolean(settings.acousticAuto)}
                      acousticProgress={acoustic.progress?.title??null}
                      onAcousticAuto={enabled=>handleUpdateSettings({acousticAuto:enabled})}
                      onConfirmRecognition={confirmRecognition}
                      onEditTrack={editLibraryTrack}
                      onRetryMissingLyrics={retryMissingLyrics}
                      playlists={allPlaylists}
                      importJobs={visibleImportJobs}
                      currentTrackId={currentTrackId}
                      isPlaying={isPlaying}
                      initialTab={
                        activeSection === 'import' ? 'youtube' : 'local'
                      }
                      onNavigateImport={()=>navigate("import")}
                      onNavigateLibrary={()=>navigate("library")}
                      searchInputRef={librarySearchRef}
                      onPlayTrack={playFromView}
                      onTogglePlay={toggleFromView}
                      onToggleFavorite={handleToggleFavorite}
                      onImportFiles={handleImportFiles}
                      onDeleteLocalTrack={handleDeleteLocalTrack}
                      onAddTrackToPlaylist={handleAddTrackToPlaylist}
                      onAddYouTubePreviewJob={handleAddYouTubePreviewJob}
                      onToggleJobPause={handleToggleJobPause}
                      onPauseAllJobs={handlePauseAllJobs}
                      onOpenMobileMenu={openMobile}
                    />
                  )}

                  {activeSection !== 'home' &&
                    activeSection !== 'library' &&
                    activeSection !== 'import' && (
                      (activeSection==="playlists"||activeSection==="albums"||activeSection==="artists")?<CollectionStudio key={visit}
                        initialPlaylist={shortcut?.kind==='playlist'?shortcut.id:undefined}
                        createOnOpen={shortcut?.kind==='create'} onExplore={explore} online={networkAllowed} section={activeSection} tracks={allTracks} playlists={allPlaylists} currentTrackId={currentTrackId} onPlayTrack={playFromView} onCreatePlaylist={handleCreatePlaylist} onEditPlaylist={handleEditPlaylist} onDeletePlaylist={handleDeletePlaylist} onOpenMobileMenu={openMobile}/>:<CollectionViews
                        listeningHistory={listeningHistory}
                        section={activeSection}
                        tracks={allTracks}
                        playlists={allPlaylists}
                        importJobs={visibleImportJobs}
                        settings={settings}
                        currentTrackId={currentTrackId}
                        isPlaying={isPlaying}
                        onPlayTrack={playFromView}
                        onTogglePlay={toggleFromView}
                        onToggleFavorite={handleToggleFavorite}
                        onCreatePlaylist={handleCreatePlaylist}
                        onDeletePlaylist={handleDeletePlaylist}
                        onUpdateSettings={handleUpdateSettings}
                        onExportBackup={handleExportBackup}
                        onTriggerImport={openImport}
                        onOpenMobileMenu={openMobile}
                      />
                    )}
                </div>
          </main>
      {/* Integrated SoundGlass playback console */}
      <SoundGlassDock
        track={currentTrack}
        isPlaying={isPlaying}
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        immersiveOpen={immersiveOpen}
        onOpenSound={()=>setSoundOpen(true)}
        queueTracks={queueTracks}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onToggleMute={handleToggleMute}
        onToggleShuffle={() => setShuffle((prev) => !prev)}
        onCycleRepeat={() =>
          setRepeat((prev) =>
            prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
          )
        }
        onToggleFavorite={handleToggleFavorite}
        onToggleImmersive={() => changeImmersive(!immersiveOpen)}
        onPlayFromQueue={(id) => loadAndPlayTrack(id, undefined, true,0,true)}
      />
      {isMobileShell()&&<MobileNav active={activeSection} onNavigate={navigate}/>}
          </div>
        </div>
        {(immersiveOpen||immersiveRetained)&&currentTrack&&<div className="tm-player-layer" data-open={immersiveOpen?"true":"false"} inert={!immersiveOpen} aria-hidden={!immersiveOpen}>

                <ImmersivePlayer networkAllowed={networkAllowed}
                  key="immersive"
                  active={immersiveOpen}
                  lyricsEntryToken={lyricsEntry?.id===currentTrack.id?lyricsEntry.token:0}
                  track={currentTrack}
                  onOpenSound={()=>setSoundOpen(true)}
                  onClassifyTrack={changeTrackProfile}
                  onToggleAnimeOutro={()=>{const patch={animeOutroSkip:currentTrack.animeOutroSkip===false};void libraryRepo.patchLocalTrack(currentTrack.id,patch).then(ok=>{if(ok)onMetadataUpdate(currentTrack.id,patch);});}}
                  visualizerPlaylists={visualizerPlaylists}
                  lyrics={activeLyrics}
                  readAudioTime={readAudioTime}
                  readSpectrum={readSpectrum}
                  amllStatus={amllStatuses[currentTrack.id]||""}
                  onRetryAmll={()=>{if(!networkAllowed){showToast('Les recherches en ligne sont suspendues.');return;}for(const key of amllAttempts.current)if(key.startsWith(currentTrack.id+'|'))amllAttempts.current.delete(key);setAmllRetry(n=>n+1);}}
                  ecoMode={settings.ecoMode}
                  reduceVisuals={reduceVisuals}
                  lyricsStatus={lyricsStatus}
                  onRetryLyrics={() => {if(!networkAllowed){showToast('Activez les recherches en ligne dans les paramètres.');return;}handleUpdateSettings({preferredLyricsProvider:'lrclib'});retryLibraryLyrics(currentTrack.id);}}
                  currentTimeSec={currentTimeSec}
                  durationSec={durationSec}
                  isPlaying={isPlaying}
                  volume={volume}
                  muted={muted}
                  onTogglePlay={handleTogglePlay}
                  onPrev={handlePrev}
                  onNext={handleNext}
                  onVolumeChange={handleVolumeChange}
                  onToggleMute={handleToggleMute}
                  showTranslation={settings.showTranslation}
                  lyricsOffsetMs={settings.lyricsOffsetMs}
                  onClose={() => changeImmersive(false)}
                  onSeek={handleSeek}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleTranslation={() =>
                    handleUpdateSettings({
                      showTranslation: !settings.showTranslation,
                    })
                  }
                  onChangeOffsetMs={(delta) =>
                    handleUpdateSettings({
                      lyricsOffsetMs: settings.lyricsOffsetMs + delta,
                    })
                  }
                  onImportLyricsFile={handleImportLyricsFile}
                />
        </div>}
      </div>
      </>}

      </div>

      <QuickSoundDialog open={soundOpen} value={settings.sound} activePreset={liveSound.preset} onChange={sound=>handleUpdateSettings({sound})} onClose={()=>setSoundOpen(false)}/>
      {/* Global Ctrl+K Command Search */}
      <CommandSearch
        open={searchOpen}
        onClose={closeSearch}
        tracks={allTracks}
        playlists={allPlaylists}
        onPlayTrack={playFromView}
      />

      {/* Non-intrusive Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-[102px] right-6 z-50 glass-g3 px-4 py-2.5 rounded-xl text-[13px] text-[#F4F5F7] shadow-xl max-w-sm"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
