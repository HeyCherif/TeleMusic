import type {Track} from './types';
export const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
export const fakeAlbum=(s:string)=>!s.trim()||/^(importation locale|album inconnu|unknown album|mix -|single inconnu)/i.test(s);
export const fakeArtist=(s:string)=>!s.trim()||/^(artiste local|artiste inconnu|unknown artist)$/i.test(s.trim());
export const albumKey=(t:Track)=>fakeAlbum(t.album)?'single:'+t.id:JSON.stringify([norm(t.artist),norm(t.album)]);
export const artistKey=(t:Track)=>fakeArtist(t.artist)?'unknown':norm(t.artist);
export type CollectionKind='albums'|'artists';
export type Explore=(kind:CollectionKind,track:Track,button:HTMLElement)=>void;
export const collectionKey=(kind:CollectionKind,t:Track)=>kind==='albums'?albumKey(t):artistKey(t);
export const albumTitle=(t:Track)=>fakeAlbum(t.album)?t.title:t.album;

