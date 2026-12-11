export async function lookupArtistAudioDB(name:string){
 const norm=(s:string)=>s.normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ');
 const r=await fetch('https://www.theaudiodb.com/api/v1/json/123/search.php?'+new URLSearchParams({s:name}),{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json','User-Agent':'TeleMusic/1.4 (local development)'}});
 if(!r.ok)throw Error('Artist API unavailable');
 const data=await r.json() as {artists?:{strArtist:string;strArtistThumb:string;strCreativeCommons?:string;strStyle?:string;strGenre?:string;idArtist:string}[]};
 const rows=(data.artists??[]).filter(x=>typeof x.strArtist==='string'&&norm(x.strArtist)===norm(name)&&/^\d+$/.test(x.idArtist));
 if(rows.length!==1||!rows[0].strArtistThumb)return null;
 const a=rows[0],url=new URL(a.strArtistThumb);
 if(url.protocol!=='https:'||!['r2.theaudiodb.com','www.theaudiodb.com','theaudiodb.com'].includes(url.hostname)||!url.pathname.startsWith('/images/media/artist/thumb/'))return null;
 const img=await fetch(url.href.replace(/\/$/,'')+'/small',{signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!img.ok||!img.body)return null;const mime=img.headers.get('content-type')?.split(';')[0]??'';
 if(!['image/jpeg','image/png','image/webp'].includes(mime))return null;
 const reader=img.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_000_000){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 if(!size)return null;
 return {image:'data:'+mime+';base64,'+Buffer.concat(chunks).toString('base64'),name:a.strArtist,description:a.strGenre||a.strStyle||'',credit:'TheAudioDB',license:a.strCreativeCommons==='Yes'?'Creative Commons (see source)':'Artwork from API; individual license not specified',source:'https://www.theaudiodb.com/artist/'+a.idArtist};
}
