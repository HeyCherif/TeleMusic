import {NextResponse} from 'next/server';
import {localRequest,previewPlaylist} from '@/lib/services/local-download';
export const runtime='nodejs';
export async function POST(req:Request){
 if(!localRequest(req))return NextResponse.json({error:'Accès local uniquement.'},{status:403});
 try{const {url}=await req.json();return NextResponse.json(await previewPlaylist(String(url||'')));}
 catch(e){console.warn('Playlist import',e instanceof Error?e.message:'error');return NextResponse.json({error:'Impossible de lire cette playlist. Vérifiez le lien et réessayez.'},{status:502});}
}