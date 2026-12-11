import { NextResponse } from 'next/server';
import { readSignature, lookupLyrics } from '@/lib/services/server-music';
export const runtime='nodejs';
export async function GET(request:Request){
  const q=readSignature(new URL(request.url).searchParams);
  if(!q.title||!q.artist)return NextResponse.json({error:'Titre et artiste requis'},{status:400});
  try {return NextResponse.json({result:await lookupLyrics(q)});}
  catch {return NextResponse.json({error:'Service momentanément indisponible'},{status:503});}
}
