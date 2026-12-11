import {readSignature,lookupLyrics,lookupCover,lookupProfile} from '../lib/services/server-music';
import {lookupAmll} from '../lib/services/amll-online';
import {lookupMetadata} from '../lib/services/metadata-online';
import {romanizeLines} from '../lib/services/romanize';
import {lookupArtistAudioDB} from '../lib/services/artist-audiodb';
import {recognizeAudio} from '../lib/services/recognition-server';
type RequestData={kind:string;method:string;query?:string;body?:unknown};
export async function dispatch(req:RequestData){
 const fail=(status:number,error:string)=>({status,data:{error}});
 if(req.kind==='recognize'&&req.method==='POST'){try{return {status:200,data:{result:await recognizeAudio(req.body)}};}catch{return fail(400,'Invalid audio sample');}}
 if(req.kind==='romaji'&&req.method==='POST'){
  const lines=(req.body as {lines?:unknown})?.lines;
  if(!Array.isArray(lines)||lines.length>400||lines.some(x=>typeof x!=='string'||x.length>1000)||lines.join('').length>30000)return fail(400,'Texte non valide.');
  return {status:200,data:{lines:await romanizeLines(lines)}};
 }
 if(req.kind==='artist'&&req.method==='GET'){const name=(new URLSearchParams(req.query??'').get('artist')||'').trim().slice(0,180);if(!name)return fail(400,'Artist required');return {status:200,data:{result:await lookupArtistAudioDB(name)}};}
 const handlers={lyrics:lookupLyrics,cover:lookupCover,amll:lookupAmll,metadata:lookupMetadata,profile:lookupProfile};
 if(req.method!=='GET'||!Object.prototype.hasOwnProperty.call(handlers,req.kind))return fail(404,'Service non disponible dans Core.');
 const q=readSignature(new URLSearchParams(req.query??''));
 if(!q.title||!q.artist)return fail(400,'Titre et artiste requis.');
 const result=await handlers[req.kind as keyof typeof handlers](q);
 return {status:200,data:req.kind==='profile'?result:{result}};
}
async function main(){
 try{
  let raw='';for await(const chunk of process.stdin){raw+=chunk;if(raw.length>540000)throw Error('Request too large');}
  const result=await dispatch(JSON.parse(raw));process.stdout.write(JSON.stringify(result));
 }catch{process.stdout.write(JSON.stringify({status:503,data:{error:'Service momentanément indisponible.'}}));}
}
void main();
