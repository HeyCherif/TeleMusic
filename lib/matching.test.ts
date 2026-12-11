import assert from 'node:assert/strict';
import test from 'node:test';
import { matchScore, cleanVideoTitle } from './services/matching';
import { parseTtml } from './lyrics';
const q={title:'Écho',artist:'Léna',album:'Marées',durationSec:210};
test('match accepts normalized exact tags and near duration',()=>{
 assert.ok(matchScore(q,{title:'Echo',artist:'Lena',album:'Marées',durationSec:212})>=0);
});
test('match rejects other artists, unrelated titles and incompatible duration',()=>{
 assert.equal(matchScore(q,{...q,artist:'Autre'}),-1);
 assert.equal(matchScore(q,{...q,title:'Echo live'}),-1);
 assert.equal(matchScore(q,{...q,durationSec:240}),-1);
});
test('match rejects unknown duration without exact album',()=>{
 assert.equal(matchScore({...q,durationSec:0,album:'Importation locale'},{...q}),-1);
});
test('TTML uses genuine timed words',()=>{
 const result=parseTtml('<tt><body><p begin="1s" end="3s"><span begin="1s" end="2s">Bonjour</span> <span begin="2s" end="3s">monde</span></p></body></tt>');
 assert.equal(result.lines[0].words?.length,2);
 assert.equal(result.lines[0].words?.[1].startMs,2000);
});

test('video publishing suffixes are cleaned without discarding version labels',()=>{assert.equal(cleanVideoTitle('blue (official music video)'),'blue');assert.equal(cleanVideoTitle('Wait a Minute! (Lyrics)'),'Wait a Minute!');assert.equal(cleanVideoTitle('Echo (Live)'),'Echo (Live)');assert.ok(matchScore({...q,title:'Écho (Official Video)'},q)>=0);assert.equal(matchScore({...q,title:'Echo (Remix)'},q),-1);});
