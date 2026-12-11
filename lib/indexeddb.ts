import {preferCachedLyrics} from './lyrics-cache';
import {libraryEditPatch,type LibraryEdit} from './library-studio';
import {canAutoAccept,missingCover} from './acoustic-enrichment';
import {acousticCorrection,sameAcousticIdentity,type AcousticMatch} from './acoustic-correction';
import type { AppSettings, LibraryRepository, LyricsDocument, Playlist, Track } from './types';

const DB_NAME = 'telemusic_local_db';
const DB_VERSION = 1;

const STORE_TRACKS = 'tracks';
const STORE_BLOBS = 'audio_blobs';
const STORE_PLAYLISTS = 'playlists';
const STORE_LYRICS = 'lyrics';
const STORE_META = 'meta';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB indisponible'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LYRICS)) {
        db.createObjectStore(STORE_LYRICS, { keyPath: 'trackId' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Erreur IndexedDB'));
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/**
 * Browser IndexedDB implementation of LibraryRepository.
 * Stores local audio Blobs, metadata, user playlists, custom lyrics, favorites, and settings.
 */
export class IndexedDBLibraryRepository implements LibraryRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDb();
    }
    return this.dbPromise;
  }

  async getAllLocalTracks(): Promise<Track[]> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const tracks = await reqToPromise<Track[]>(tx.objectStore(STORE_TRACKS).getAll());
      return Array.isArray(tracks) ? tracks : [];
    } catch {
      return [];
    }
  }

  async saveLocalTrack(track: Track, audioBlob?: Blob): Promise<void> {
    const db = await this.getDb();
    const stores = audioBlob ? [STORE_TRACKS, STORE_BLOBS] : [STORE_TRACKS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(STORE_TRACKS).put(track);
    if (audioBlob) {
      tx.objectStore(STORE_BLOBS).put({ id: track.id, blob: audioBlob });
    }
    await txDone(tx);
  }

  async patchLocalTrack(id:string,patch:Partial<Track>,expected?:Pick<Track,'title'|'artist'|'album'>&{recognitionRevision?:number;coverUrl?:string;metadataStatus?:Track['metadataStatus']}):Promise<Track|null>{
    const db=await this.getDb();
    const tx=db.transaction(STORE_TRACKS,'readwrite');
    const store=tx.objectStore(STORE_TRACKS);
    const done=txDone(tx);
    const existing=await reqToPromise<Track|undefined>(store.get(id));
    if(!existing||(expected&&(existing.title!==expected.title||existing.artist!==expected.artist||existing.album!==expected.album||(expected.recognitionRevision!==undefined&&(existing.recognitionRevision??0)!==expected.recognitionRevision)||(expected.coverUrl!==undefined&&existing.coverUrl!==expected.coverUrl)||(expected.metadataStatus!==undefined&&existing.metadataStatus!==expected.metadataStatus)))){await done;return null;}
    const updated={...existing,...patch,id};
    store.put(updated);await done;return updated;
  }
  async confirmAcousticMatch(expected:Track,match:AcousticMatch,automatic=false):Promise<Track>{
    const db=await this.getDb(),tx=db.transaction([STORE_TRACKS,STORE_META],'readwrite'),done=txDone(tx);
    const store=tx.objectStore(STORE_TRACKS),meta=tx.objectStore(STORE_META);
    const track=await reqToPromise<Track|undefined>(store.get(expected.id));
    if(!track||track.source!=='local'||track.isDemo||track.title!==expected.title||track.artist!==expected.artist||track.album!==expected.album||(track.recognitionRevision??0)!==(expected.recognitionRevision??0)){await done;throw Error('Les informations ont chang?. Relance la reconnaissance.');}
    if(automatic&&!canAutoAccept(track,match)){await done;throw Error("Identification ? confirmer manuellement.");}
    const patch=acousticCorrection(track,match),changed=!sameAcousticIdentity(track,match);
    if(automatic)Object.assign(patch,{metadataStatus:"verified",metadataSource:"ShazamIO (automatique)",acousticAutoCheckedAt:Date.now()});
    if(missingCover(track)&&match.coverUrl&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(match.coverUrl)&&match.coverUrl.length<1700000)Object.assign(patch,{coverUrl:match.coverUrl,artworkSource:"Shazam",palette:undefined});
    if(changed){
      const key='onlineLyrics:'+track.id;
      const old=await reqToPromise<{value:LyricsDocument}|undefined>(meta.get(key));
      // Keep the previous identity and its online lyrics; never remove personal LRC or audio.
      meta.put({key:'acousticBackup:'+track.id,value:{title:track.title,artist:track.artist,album:track.album,metadataSource:track.metadataSource,lyrics:old?.value??null,at:Date.now()}});
      meta.delete(key);meta.delete('romaji:'+track.id);
    }
    const updated={...track,...patch};store.put(updated);await done;return updated;
  }
  async editTrack(expected:Track,edit:LibraryEdit,restore=false):Promise<Track>{
    const db=await this.getDb(),tx=db.transaction([STORE_TRACKS,STORE_META],'readwrite'),done=txDone(tx),store=tx.objectStore(STORE_TRACKS),meta=tx.objectStore(STORE_META);
    const t=await reqToPromise<Track|undefined>(store.get(expected.id));
    if(!t||t.source!=='local'||t.isDemo||t.title!==expected.title||t.artist!==expected.artist||t.album!==expected.album||t.coverUrl!==expected.coverUrl||(t.recognitionRevision??0)!==(expected.recognitionRevision??0)){await done;throw Error('Le morceau a chang?. Rouvre l??diteur.');}
    const key='studioBackup:'+t.id,lyricsKey='onlineLyrics:'+t.id;
    const [previous,oldLyrics,acoustic]=await Promise.all([reqToPromise<{value:{track:Partial<Track>;lyrics:LyricsDocument|null}}|undefined>(meta.get(key)),reqToPromise<{value:LyricsDocument}|undefined>(meta.get(lyricsKey)),reqToPromise<{value:{title:string;artist:string;album:string;lyrics:LyricsDocument|null}}|undefined>(meta.get('acousticBackup:'+t.id))]);
    if(restore&&!previous&&!acoustic){await done;throw Error('Aucune sauvegarde pr?c?dente disponible.');}
    const backup={title:t.title,artist:t.artist,album:t.album,coverUrl:t.coverUrl,artworkSource:t.artworkSource,artworkReleaseId:t.artworkReleaseId,artworkAnime:t.artworkAnime,artworkAnimeId:t.artworkAnimeId,palette:t.palette,catalogId:t.catalogId,catalogProfile:t.catalogProfile,catalogProfileKey:t.catalogProfileKey,catalogProfileCheckedAt:t.catalogProfileCheckedAt,animeIdentity:t.animeIdentity};
    const patch=restore?(previous?{...previous.value.track,metadataStatus:'manual' as const,metadataSource:'Library Studio ? restauration',recognitionRevision:(t.recognitionRevision??0)+1}:libraryEditPatch(t,acoustic!.value)):libraryEditPatch(t,edit);
    const changed=!sameAcousticIdentity(t,{title:patch.title??t.title,artist:patch.artist??t.artist});
    meta.put({key,value:{track:backup,lyrics:oldLyrics?.value??null}});
    if(changed||restore){
      if(restore&&(previous?.value.lyrics??acoustic?.value.lyrics))meta.put({key:lyricsKey,value:previous?previous.value.lyrics:acoustic!.value.lyrics});
      else meta.delete(lyricsKey);
      meta.delete('romaji:'+t.id);
    }
    const updated={...t,...patch,id:t.id};store.put(updated);await done;return updated;
  }
  async getAnimeVideo(id:string):Promise<{name:string;blob:Blob}|null>{return this.getMeta('animeVideo:'+id);}
  async saveAnimeVideo(id:string,file:File):Promise<void>{
    if(file.size>150000000||!file.size||! /\.(mp4|webm)$/i.test(file.name))throw Error('Invalid video');
    const db=await this.getDb(),tx=db.transaction([STORE_TRACKS,STORE_META],'readwrite'),done=txDone(tx);
    const track=await reqToPromise<Track|undefined>(tx.objectStore(STORE_TRACKS).get(id));
    if(!track||track.isDemo||track.source!=='local'){await done;throw Error('Morceau local requis.');}
    tx.objectStore(STORE_META).put({key:'animeVideo:'+id,value:{name:file.name,blob:file}});await done;
  }
  async deleteAnimeVideo(id:string):Promise<void>{const db=await this.getDb(),tx=db.transaction(STORE_META,'readwrite'),done=txDone(tx);tx.objectStore(STORE_META).delete('animeVideo:'+id);await done;}
  async getLocalTrack(id:string):Promise<Track|null>{
    const db=await this.getDb();
    const tx=db.transaction(STORE_TRACKS,'readonly');
    return (await reqToPromise<Track|undefined>(tx.objectStore(STORE_TRACKS).get(id)))??null;
  }
  async getTrackAudioBlob(trackId: string): Promise<Blob | null> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const record = await reqToPromise<{ id: string; blob: Blob } | undefined>(
        tx.objectStore(STORE_BLOBS).get(trackId)
      );
      return record?.blob ?? null;
    } catch {
      return null;
    }
  }

  async deleteLocalTrack(trackId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction([STORE_TRACKS, STORE_BLOBS, STORE_LYRICS, STORE_META], 'readwrite');
    tx.objectStore(STORE_TRACKS).delete(trackId);
    tx.objectStore(STORE_BLOBS).delete(trackId);
    tx.objectStore(STORE_LYRICS).delete(trackId);
    tx.objectStore(STORE_META).delete("onlineLyrics:"+trackId);
    tx.objectStore(STORE_META).delete("romaji:"+trackId);
    tx.objectStore(STORE_META).delete("acousticBackup:"+trackId);
    tx.objectStore(STORE_META).delete("studioBackup:"+trackId);
    tx.objectStore(STORE_META).delete("animeVideo:"+trackId);
    await txDone(tx);
  }

  async getPlaylists(): Promise<Playlist[]> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
      const lists = await reqToPromise<Playlist[]>(
        tx.objectStore(STORE_PLAYLISTS).getAll()
      );
      return Array.isArray(lists) ? lists : [];
    } catch {
      return [];
    }
  }

  async savePlaylist(playlist: Playlist): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).put(playlist);
    await txDone(tx);
  }

  async deletePlaylist(playlistId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).delete(playlistId);
    await txDone(tx);
  }

  async getFavorites(): Promise<string[]> {
    const val = await this.getMeta<string[]>('favorites');
    return Array.isArray(val) ? val : [];
  }

  async saveFavorites(trackIds: string[]): Promise<void> {
    await this.setMeta('favorites', trackIds);
  }

  async getListeningHistory(){return (await this.getMeta<import("./smart-library").ListeningHistory>("listeningHistoryV1"))??{};}
  async saveListeningHistory(value:import("./smart-library").ListeningHistory){await this.setMeta("listeningHistoryV1",value);}
  async getPlayCounts(): Promise<Record<string, number>> {
    const val = await this.getMeta<Record<string, number>>('playCounts');
    return val && typeof val === 'object' ? val : {};
  }

  async savePlayCounts(counts: Record<string, number>): Promise<void> {
    await this.setMeta('playCounts', counts);
  }

  async getSettings(): Promise<AppSettings | null> {
    return this.getMeta<AppSettings>('settings');
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    await this.setMeta('settings', settings);
  }

  async getCustomLyrics(trackId: string): Promise<string | null> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_LYRICS, 'readonly');
      const rec = await reqToPromise<{ trackId: string; rawLrc: string } | undefined>(
        tx.objectStore(STORE_LYRICS).get(trackId)
      );
      return rec?.rawLrc ?? null;
    } catch {
      return null;
    }
  }

  async saveCustomLyrics(trackId: string, rawLrc: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_LYRICS, 'readwrite');
    tx.objectStore(STORE_LYRICS).put({ trackId, rawLrc });
    await txDone(tx);
  }

  async getOnlineLyrics(trackId: string): Promise<LyricsDocument | null> {
    return this.getMeta<LyricsDocument>('onlineLyrics:' + trackId);
  }
  async saveOnlineLyrics(trackId: string, doc: LyricsDocument, expectedRevision:number): Promise<LyricsDocument|null> {
    const db=await this.getDb(),tx=db.transaction([STORE_META,STORE_TRACKS],'readwrite'),done=txDone(tx);
    const meta=tx.objectStore(STORE_META),key='onlineLyrics:'+trackId;
    const [previous,track]=await Promise.all([reqToPromise<{value:LyricsDocument}|undefined>(meta.get(key)),reqToPromise<Track|undefined>(tx.objectStore(STORE_TRACKS).get(trackId))]);
    if(!track||(track.recognitionRevision??0)!==expectedRevision){await done;return null;}
    const preferred=preferCachedLyrics(previous?.value,doc);
    meta.put({key,value:preferred});
    await done;
    return preferred;
  }
  async getCachedLyricsForTracks(ids:string[]):Promise<Map<string,{custom:string|null;online:LyricsDocument|null}>>{
    const db=await this.getDb(),tx=db.transaction([STORE_META,STORE_LYRICS],'readonly');
    const meta=tx.objectStore(STORE_META),custom=tx.objectStore(STORE_LYRICS);
    const rows=await Promise.all(ids.map(async id=>{
      const [a,b]=await Promise.all([reqToPromise<{rawLrc:string}|undefined>(custom.get(id)),reqToPromise<{value:LyricsDocument}|undefined>(meta.get('onlineLyrics:'+id))]);
      return [id,{custom:a?.rawLrc??null,online:b?.value??null}] as const;
    }));
    return new Map(rows);
  }
  async getRomaji(trackId:string){return this.getMeta<{key:string;lines:string[]}>('romaji:'+trackId);}
  async saveRomaji(trackId:string,key:string,lines:string[]){
    const db=await this.getDb(),tx=db.transaction([STORE_META,STORE_TRACKS],'readwrite'),done=txDone(tx);
    const track=await reqToPromise<Track|undefined>(tx.objectStore(STORE_TRACKS).get(trackId));
    if(track)tx.objectStore(STORE_META).put({key:'romaji:'+trackId,value:{key,lines}});
    await done;
  }

  private async getMeta<T>(key: string): Promise<T | null> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_META, 'readonly');
      const rec = await reqToPromise<{ key: string; value: T } | undefined>(
        tx.objectStore(STORE_META).get(key)
      );
      return rec?.value ?? null;
    } catch {
      return null;
    }
  }

  private async setMeta<T>(key: string, value: T): Promise<void> {
    try {
      const db = await this.getDb();
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key, value });
      await txDone(tx);
    } catch {
      // Non-fatal in private browsing or restricted storage environments
    }
  }
}

export const libraryRepo = new IndexedDBLibraryRepository();
