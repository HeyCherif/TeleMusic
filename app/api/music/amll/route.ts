import {NextResponse} from 'next/server';
import {readSignature} from '@/lib/services/server-music';
import {lookupAmll} from '@/lib/services/amll-online';
export const runtime='nodejs';
export async function GET(request:Request){
 const q=readSignature(new URL(request.url).searchParams);
 if(!q.title||!q.artist)return NextResponse.json({error:'Titre et artiste requis'},{status:400});
 try{return NextResponse.json({result:await lookupAmll(q)});}catch{return NextResponse.json({error:'AMLL indisponible'},{status:503});}
}
