import test from 'node:test';
import assert from 'node:assert/strict';
import {animeVideoQuery,rankAnimeVideos,videoSearchText} from './services/anime-video-search';
const q={anime:'Solo Leveling Season 2',theme:'Opening 1',title:'ReawakeR',artist:'LiSA feat. Felix',duration:100};
const v=(id:string,title:string,duration:number)=>({id,title,channel:'Test',duration});
test('video search includes anime and exact theme and filters incorrect versions',()=>{
 assert.match(videoSearchText(q),/Solo Leveling Season 2 Opening 1 reawaker/i);
 const good=v('abcdefghijk','Solo Leveling Season 2 Opening 1 ReawakeR',92);
 assert.deepEqual(rankAnimeVideos(q,[v('abcdefghij0','Solo Leveling Season 2 Opening 2',92),v('abcdefghij1','Solo Leveling Season 2 Opening ReawakeR remix',100),v('abcdefghij2','Solo Leveling Season 2 Opening ReawakeR',188),v('abcdefghij3','Solo Leveling Season 2 Ending 1',92),v('abcdefghij4','ReawakeR English Ver. Solo Leveling Season 2 OP',91),v('abcdefghij5','Solo Leveling Season 2 Opening ReawakeR HQ Remake',94),good]),[good]);
});