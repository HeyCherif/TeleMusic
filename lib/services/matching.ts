export function normalize(s: string) {
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// Only strip unambiguous video-publishing labels, never remix/live/version labels.
export function cleanVideoTitle(title:string){
 return title.replace(/\s*[([]\s*(?:official(?: music)? video|official audio|music video|lyrics?(?: video)?|visuali[sz]er|hd|4k)\s*[)\]]/gi,'').replace(/\s*[-–—|]\s*(?:official(?: music)? video|official audio|lyrics?(?: video)?|visuali[sz]er)\s*$/i,'').replace(/\s+/g,' ').trim()||title;
}
export type Signature = {title: string; artist: string; album: string; durationSec: number};
export function matchScore(q: Signature, c: Signature): number {
  if (!normalize(cleanVideoTitle(q.title)) || normalize(cleanVideoTitle(q.title)) !== normalize(cleanVideoTitle(c.title))) return -1;
  if (q.artist === 'Artiste local' || !normalize(q.artist) || normalize(q.artist) !== normalize(c.artist)) return -1;
  const knownDuration = q.durationSec > 0 && c.durationSec > 0;
  if (knownDuration && Math.abs(q.durationSec-c.durationSec)> 5) return -1;
  const sameAlbum = !!q.album && q.album !== 'Importation locale' && normalize(q.album) === normalize(c.album);
  if (!knownDuration && !sameAlbum) return -1;
  return 10 + (sameAlbum ? 6 : 0) + (knownDuration ? 5 - Math.abs(q.durationSec-c.durationSec) : 0);
}
