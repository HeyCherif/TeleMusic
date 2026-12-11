import {NextResponse} from 'next/server';
import {parseYouTubePlaylistUrl} from '@/lib/library-utils';
import {jsonFetch} from '@/lib/services/server-music';
export const runtime='nodejs';
type Snippet={title:string;channelTitle?:string;videoOwnerChannelTitle?:string;resourceId?:{videoId:string}};
type Item={id:string;snippet:Snippet};
type Page={items?:Item[];nextPageToken?:string;pageInfo?:{totalResults:number}};
export async function GET(req:Request){
  const url=new URL(req.url).searchParams.get('url')||'';
  const parsed=parseYouTubePlaylistUrl(url);
  if(!parsed.valid)return NextResponse.json({error:'URL invalide'},{status:400});
  const key=process.env.YOUTUBE_API_KEY;
  if(!key)return NextResponse.json({error:'Configurez YOUTUBE_API_KEY dans .env.local (YouTube Data API v3).'}, {status:503});
  try{
    const base='https://www.googleapis.com/youtube/v3/';
    const request=(endpoint:string,p:Record<string,string>)=>jsonFetch<Page>(base+endpoint+'?'+new URLSearchParams({...p,key}));
    let title='Playlist YouTube';
    const items:{id:string;title:string;artist:string}[]=[];
    let truncated=false;
    if(parsed.playlistId){
      const playlist=await request('playlists',{part:'snippet',id:parsed.playlistId});
      title=playlist.items?.[0]?.snippet.title||title;
      let pageToken='';
      for(let i=0;i<10;i++){
        const page=await request('playlistItems',{part:'snippet',playlistId:parsed.playlistId,maxResults:'50',...(pageToken?{pageToken}:{})});
        for(const item of page.items||[]){
          const id=item.snippet.resourceId?.videoId;
          if(id && /^[\w-]{11}$/.test(id))items.push({id,title:item.snippet.title,artist:item.snippet.videoOwnerChannelTitle||item.snippet.channelTitle||''});
        }
        pageToken=page.nextPageToken||'';
        if(!pageToken)break;
        if(i===9)truncated=true;
      }
    }else if(parsed.videoId){
      const page=await request('videos',{part:'snippet',id:parsed.videoId});
      for(const item of page.items||[])items.push({id:item.id,title:item.snippet.title,artist:item.snippet.channelTitle||''});
      title=items[0]?.title||'Vidéo YouTube';
    }
    if(!items.length)return NextResponse.json({error:'Aucun titre accessible. Les playlists privées nécessitent OAuth.'},{status:404});
    return NextResponse.json({title,items,truncated});
  }catch{return NextResponse.json({error:'YouTube indisponible : vérifiez la clé, le quota et la visibilité de la playlist.'},{status:502});}
}
