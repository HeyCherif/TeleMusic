import test from 'node:test';
import assert from 'node:assert/strict';
import {selectAnime,selectGenre,profileSignature} from './services/profile-catalog';
const q={title:'Again',artist:'YUI',album:'Unknown',durationSec:255};
test('anime catalogue requires exact credited artist and opening, accepts full-length version',()=>{
 const row={songName:'again',songArtist:'YUI',songType:'Opening 1',animeENName:'Fullmetal Alchemist: Brotherhood'};
 assert.equal(selectAnime(q,[row])?.profile,'anime');
 assert.equal(selectAnime({...q,artist:'Other singer'},[row]),null);
 assert.equal(selectAnime(q,[{...row,songType:'Ending 1'}]),null);
 assert.equal(selectAnime({...q,title:'Again (cover)'},[row]),null);
});
test('recording genres require matching recording and explicit modern funk tags',()=>{
 const row={title:'Again',length:255000,'artist-credit':[{name:'YUI'}],tags:[{name:'phonk',count:2}]};
 assert.equal(selectGenre(q,[row])?.profile,'phonk');
 assert.equal(selectGenre(q,[{...row,length:160000}]),null);
 assert.equal(selectGenre(q,[{...row,tags:[{name:'funk',count:10}]}]),null);
 assert.equal(selectGenre(q,[{...row,tags:[{name:'phonk',count:1},{name:'baile funk',count:1}]}]),null);
 assert.notEqual(profileSignature(q),profileSignature({...q,artist:'Other'}));
});
