const fs=require('fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),write=(p,s)=>{if(fs.existsSync(p)&&!fs.existsSync(p+'.pre-v188.backup'))fs.copyFileSync(p,p+'.pre-v188.backup');fs.writeFileSync(p,s)},rep=(s,a,b)=>{if(!s.includes(a))throw Error('Missing '+a);return s.replace(a,b)};
const norm=s=>s.replace(/&apos;|&#39;/g,"'").replace(/’/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const dict={};for(const line of read('lib/ui-translations.txt').split('\n')){const [fr,en,es,...rest]=line.split('|');if(fr&&en&&es&&!rest.length)dict[norm(fr)]={en,es}}
fs.writeFileSync('lib/ui-translations.json',JSON.stringify(dict,null,2));
const p='components/CollectionViews.tsx';let s=read(p);s=rep(s,"'use client';","'use client';\nimport DiscordPanel from './DiscordPanel';");s=rep(s,'          <AppearancePanel value={settings.appearance}','          <DiscordPanel settings={settings} onChange={onUpdateSettings}/>\n          <AppearancePanel value={settings.appearance}');write(p,s);
const a='components/TeleMusicApp.tsx';s=read(a);const start=s.indexOf('  // Discord is intentionally dormant');const end=s.indexOf('  const mini=useNativeMedia(',start);if(start<0||end<0)throw Error('Discord anchors');
s=s.slice(0,start)+"  useEffect(()=>{\n    const publish=()=>nativeBridge()?.postMessage('discord:update:'+JSON.stringify({enabled:Boolean(settings.discordPresence)&&!settings.offlineMode,title:isPlaying&&settings.discordPresence?currentTrack?.title||'':'',artist:isPlaying&&settings.discordPresence?currentTrack?.artist||'':'',position:readAudioTime(),duration:durationSec}));\n    publish();const timer=window.setInterval(publish,15000);return()=>clearInterval(timer);\n  },[settings.discordPresence,settings.offlineMode,currentTrack?.id,currentTrack?.title,currentTrack?.artist,isPlaying,durationSec,seekRevision,readAudioTime]);\n"+s.slice(end);write(a,s);
let counts={},missing={};
const attrs=new Set(['aria-label','title','placeholder','alt','label','subtitle','description','aria-valuetext']);
const renderNames=new Set(['label','description','subtitle','statusLabel','error','message','searchError','emptyText','hint','caption','errorMessage','titleLabel','statusText']);
const isKnown=v=>!!dict[norm(v)];
for(const f of fs.readdirSync('components').filter(f=>f.endsWith('.tsx')&&!/LocalLyricsStudio|DiscordPanel|AnimeLens|AnimeReactor|FunkReactor|LivingGlass|ReactiveMark/.test(f))){
 const path='components/'+f,src=read(path),sf=ts.createSourceFile(f,src,99,true,ts.ScriptKind.TSX),edits=[];let changes=0;
 function add(n,v){edits.push([n.getStart(sf),n.end,v]);changes++;}
 function literal(n){return ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n);}
 function expr(n,context){
  if(!n)return;
  if(literal(n)){if(isKnown(n.text))add(n,'tr('+n.getText(sf)+')');else if(/[À-ÿ]/.test(n.text)) (missing[f]??=new Set()).add(n.text);return;}
  if(ts.isTemplateExpression(n)){
   const chunks=[n.head.text,...n.templateSpans.map(x=>x.literal.text)];
   if(chunks.some(isKnown)){const v=chunks.map((x,i)=>'tr('+JSON.stringify(x)+')'+(i<n.templateSpans.length?'+String('+n.templateSpans[i].expression.getText(sf)+')':'')).join('+');add(n,'('+v+')');}
   return;
  }
  if(ts.isConditionalExpression(n)){expr(n.whenTrue,context);expr(n.whenFalse,context);return;}
  if(ts.isParenthesizedExpression(n)){expr(n.expression,context);return;}
  if(ts.isBinaryExpression(n)){if(n.operatorToken.kind===ts.SyntaxKind.PlusToken){expr(n.left,context);expr(n.right,context);}else if(n.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken||n.operatorToken.kind===ts.SyntaxKind.BarBarToken||n.operatorToken.kind===ts.SyntaxKind.QuestionQuestionToken){expr(n.right,context);}return;}
  if(ts.isIdentifier(n)&&renderNames.has(n.text)){add(n,'tr('+n.getText(sf)+')');return;}
  if(ts.isPropertyAccessExpression(n)&&(['label','description','message'].includes(n.name.text)||f==='AppearancePanel.tsx'&&['name','description'].includes(n.name.text))){add(n,'tr('+n.getText(sf)+')');return;}
  if(ts.isElementAccessExpression(n)&&/label|status/i.test(n.expression.getText(sf))){add(n,'tr('+n.getText(sf)+')');return;}
  // Map callbacks contain JSX; do not translate keys, track names or input data.
  walk(n);
 }
 function walk(n){
  if(ts.isJsxText(n)){
   const raw=src.slice(n.pos,n.end),v=raw.replace(/\s+/g,' ').trim();
   if(v&&isKnown(v)){const lead=/^[ \t]/.test(raw)?' ':'',tail=/[ \t]$/.test(raw)?' ':'';edits.push([n.pos,n.end,'{tr('+JSON.stringify(lead+v+tail)+')}']);changes++;}
   else if(v&&/[À-ÿ]/.test(v))(missing[f]??=new Set()).add(v);
   return;
  }
  if(ts.isJsxAttribute(n)){
   const name=n.name.getText(sf);if(attrs.has(name)&&n.initializer){
    if(ts.isStringLiteral(n.initializer)){const v=n.initializer.text;if(isKnown(v))add(n.initializer,'{tr('+JSON.stringify(v)+')}');else if(/[À-ÿ]/.test(v))(missing[f]??=new Set()).add(v);}
    else if(ts.isJsxExpression(n.initializer))expr(n.initializer.expression,'attribute');
   }return;
  }
  if(ts.isJsxExpression(n)){expr(n.expression,'child');return;}
  // Toasts are UI only; translate on render to avoid storing localized metadata.
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='showToast'){expr(n.arguments[0],'toast');return;}
  ts.forEachChild(n,walk);
 }
 walk(sf);
 if(f==='TeleMusicApp.tsx'){// Native locale follows app locale, without changing music data.
   const fn=sf.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='TeleMusicApp');
 }
 if(changes){
  // Components subscribe even when React.memo would otherwise skip the locale change.
  for(const n of sf.statements)if(ts.isFunctionDeclaration(n)&&n.body&&n.name&&/^[A-Z]/.test(n.name.text))edits.push([n.body.getStart(sf)+1,n.body.getStart(sf)+1,'\n useUILanguage();']);
  let result=src;edits.sort((a,b)=>b[0]-a[0]);let last=Infinity;for(const [a,b,v] of edits){if(b>last)throw Error('Overlapping edits '+f);result=result.slice(0,a)+v+result.slice(b);last=a;}
  const directive=/^(['"]use client['"];?\s*)/.exec(result);const imp="import {tr,useUILanguage} from '@/lib/ui-locale';\n";result=directive?result.slice(0,directive[0].length)+imp+result.slice(directive[0].length):imp+result;
  write(path,result);counts[f]=changes;
 }
}
fs.writeFileSync('i18n-coverage.json',JSON.stringify({counts,missing:Object.fromEntries(Object.entries(missing).map(([k,v])=>[k,[...v]]))},null,2));
console.log('KEYS',Object.keys(dict).length,'UI_REPLACEMENTS',Object.values(counts).reduce((a,b)=>a+b,0),JSON.stringify(counts));
