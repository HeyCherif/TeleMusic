import type {LyricLine as AMLLLine} from '@applemusic-like-lyrics/core';
import type {LyricsDocument} from './types';
export function toAmllLines(doc:LyricsDocument,durationSec:number,showTranslation:boolean):AMLLLine[]{
 if(!doc.synced)return [];
 return doc.lines.filter(l=>Number.isFinite(l.timeMs)&&l.timeMs>=0&&l.text.trim()).map((l,i,all)=>{
  const start=Math.round(l.timeMs);
  const end=Math.max(start+1,Math.round(l.endTimeMs??all[i+1]?.timeMs??Math.max(start+2000,durationSec*1000)));
  const timed=l.words?.filter(w=>Number.isFinite(w.startMs)&&Number.isFinite(w.endMs)&&w.endMs>w.startMs&&w.text.trim());
  const words=timed?.length?timed.map((w,j)=>({word:w.text+(j<timed.length-1&&!/\s$/.test(w.text)&&!/[\u3040-\u30ff\u3400-\u9fff]$/.test(w.text)?' ':''),startTime:Math.round(w.startMs),endTime:Math.round(w.endMs)})):[{word:l.text,startTime:start,endTime:end}];
  return {startTime:Math.min(start,words[0].startTime),endTime:Math.max(end,words[words.length-1].endTime),words,translatedLyric:showTranslation?l.translation??'':'',romanLyric:l.romanization??'',isBG:false,isDuet:false};
 });
}
