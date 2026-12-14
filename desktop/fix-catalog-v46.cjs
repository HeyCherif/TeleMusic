const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
function edit(f,a,b){const p=path.join(root,f),s=fs.readFileSync(p,'utf8');if(!s.includes(a))throw Error('Missing '+a);fs.writeFileSync(p,s.replace(a,b));}
edit('lib/services/metadata-match.ts','collectionName:string;trackTimeMillis','collectionName:string;collectionArtistName?:string;trackTimeMillis');
edit('lib/services/metadata-match.ts',"!/(?:\\bcompilation\\b|greatest hits|best of|karaoke|tribute)/i.test(x.collectionName)","!/(?:\\bcompilation\\b|greatest hits|best of|karaoke|tribute|\\bremixes\\b)/i.test(x.collectionName)&&(!x.collectionArtistName||normalize(x.collectionArtistName)===normalize(x.artistName))");
edit('lib/types.ts','  metadataSource?:string;','  metadataSource?:string;\n  metadataVersion?:number;');
edit('hooks/use-music-intelligence.ts',"if(t.metadataStatus==='verified'||t.metadataStatus==='manual')return {};","if((t.metadataStatus==='verified'&&t.metadataVersion===2)||t.metadataStatus==='manual')return {};");
edit('hooks/use-music-intelligence.ts',"album:isPlaceholderAlbum(t.album)?found.album:t.album","album:isPlaceholderAlbum(original.album)?found.album:t.album");
edit('hooks/use-music-intelligence.ts',"metadataStatus:'verified'","metadataStatus:'verified',metadataVersion:2");
edit('hooks/use-music-intelligence.ts',"if(!found)return {...patch,metadataStatus:'unmatched'};","if(!found)return {...patch,album:t.metadataStatus==='verified'&&t.metadataVersion!==2?original.album:t.album,metadataStatus:'unmatched'};");
edit('hooks/use-music-intelligence.ts',"t.metadataStatus!=='verified'&&t.metadataStatus!=='manual'","(t.metadataStatus!=='verified'||t.metadataVersion!==2)&&t.metadataStatus!=='manual'");
edit('hooks/use-music-intelligence.ts',"(!t.metadataStatus||revision>0)","(!t.metadataStatus||(t.metadataStatus==='verified'&&t.metadataVersion!==2)||revision>0)");
fs.appendFileSync(path.join(root,'lib/metadata.test.ts'),"\ntest('rejects multi-artist collections and remix releases',()=>{assert.equal(selectCatalogSong(q,[{...song,collectionArtistName:'Various Artists'}]),null);assert.equal(selectCatalogSong(q,[{...song,collectionName:'Blue (The Remixes) - EP'}]),null);});\n");
const native=fs.readFileSync(path.join(__dirname,'TeleMusic-v46.cs'),'utf8').replaceAll('.next-v46','.next-v46b');fs.writeFileSync(path.join(__dirname,'TeleMusic-v46b.cs'),native);
