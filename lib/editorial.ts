import {getUILanguage} from './ui-locale';
import type {Track} from './types';

const labels = {
  tracks: [['titre','titres'],['track','tracks'],['canción','canciones']],
  albums: [['album','albums'],['album','albums'],['álbum','álbumes']],
  artists: [['artiste','artistes'],['artist','artists'],['artista','artistas']],
  favorites: [['favori','favoris'],['favorite','favorites'],['favorito','favoritos']],
  plays: [['lecture','lectures'],['play','plays'],['reproducción','reproducciones']],
  playlists: [['playlist','playlists'],['playlist','playlists'],['lista','listas']]
};
export function quantity(n:number,key:keyof typeof labels,language=getUILanguage()){
  const words=labels[key][{fr:0,en:1,es:2}[language]];
  return n.toLocaleString(language)+' '+words[n===1?0:1];
}
export function personalTracks<T extends Pick<Track,'source'|'isDemo'>>(tracks:T[]){
  return tracks.filter(t=>t.source==='local'&&!t.isDemo);
}
