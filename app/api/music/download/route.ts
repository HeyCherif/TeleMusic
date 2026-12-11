import {NextResponse} from 'next/server';
import {localRequest,downloadTrack} from '@/lib/services/local-download';
export const runtime='nodejs';
export async function POST(req:Request){
 if(!localRequest(req))return NextResponse.json({error:'Accès local uniquement.'},{status:403});
 try{const {id,format,authorized}=await req.json();if(authorized!==true)return NextResponse.json({error:'Autorisation de téléchargement nécessaire.'},{status:400});
 const audio=await downloadTrack(String(id||''),format);
 return new Response(new Uint8Array(audio),{headers:{'Content-Type':format==='wav'?'audio/wav':'audio/mpeg','Cache-Control':'no-store'}});
 }catch(e){console.warn('Audio import',e instanceof Error?e.message:'error');return NextResponse.json({error:'Ce titre ne peut pas être importé actuellement.'},{status:502});}
}