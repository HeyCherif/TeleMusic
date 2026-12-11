type Converter={init(analyzer:unknown):Promise<void>;convert(text:string,opts:{to:'romaji';mode:'spaced';romajiSystem:'hepburn'}):Promise<string>};
let engine:Promise<Converter>|undefined;
async function getEngine(){
 if(!engine)engine=(async()=>{
   const K=require('kuroshiro'),A=require('kuroshiro-analyzer-kuromoji');
   const k:Converter=new (K.default||K)();await k.init(new (A.default||A)());return k;
 })().catch(e=>{engine=undefined;throw e;});
 return engine;
}
export async function romanizeLines(lines:string[]){
 if(!lines.some(l=>/[\u3040-\u30ff]/.test(l)))return lines.map(()=>'');
 const k=await getEngine(),memo=new Map<string,string>();
 const result:string[]=[];
 for(const line of lines){
  if(!/[\u3040-\u30ff\u3400-\u9fff]/.test(line)){result.push('');continue;}
  let text=memo.get(line);
  if(text===undefined){text=await k.convert(line,{to:'romaji',mode:'spaced',romajiSystem:'hepburn'});memo.set(line,text);}
  result.push(text===line?'':text);
 }
 return result;
}
