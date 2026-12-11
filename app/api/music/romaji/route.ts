import {NextResponse} from 'next/server';
import {romanizeLines} from '@/lib/services/romanize';
import {localRequest} from '@/lib/services/local-download';
export const runtime='nodejs';
export async function POST(req:Request){
 if(!localRequest(req))return NextResponse.json({error:'Accès local uniquement.'},{status:403});
 try{
 const {lines}=await req.json();
 if(!Array.isArray(lines)||lines.length>400||lines.some((x:unknown)=>typeof x!=='string'||x.length>1000)||lines.join('').length>30000)return NextResponse.json({error:'Texte non valide.'},{status:400});
 return NextResponse.json({lines:await romanizeLines(lines)});
 }catch{return NextResponse.json({error:'Romaji indisponible.'},{status:503});}
}
