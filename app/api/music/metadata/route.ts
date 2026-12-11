import {NextResponse} from 'next/server';
import {readSignature} from '@/lib/services/server-music';
import {lookupMetadata} from '@/lib/services/metadata-online';
export const runtime='nodejs';
export async function GET(request:Request){
 const q=readSignature(new URL(request.url).searchParams);
 if(!q.title||!q.artist)return NextResponse.json({error:'Titre et artiste requis'},{status:400});
 try{return NextResponse.json({result:await lookupMetadata(q)});}catch{return NextResponse.json({error:'Catalogue indisponible'},{status:503});}
}
