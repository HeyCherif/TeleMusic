import {NextResponse} from 'next/server';
import {readSignature,lookupProfile} from '@/lib/services/server-music';
export const runtime='nodejs';
export async function GET(req:Request){
 const q=readSignature(new URL(req.url).searchParams);
 if(!q.title||!q.artist)return NextResponse.json({error:'Titre et artiste requis'},{status:400});
 try{return NextResponse.json(await lookupProfile(q));}catch{return NextResponse.json({result:null,complete:false},{status:503});}
}
