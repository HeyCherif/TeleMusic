import test from 'node:test';
import assert from 'node:assert/strict';
import {detectVisualizerProfile} from './visualizer-profile';
const classify=(title:string,genre='',fileName='')=>detectVisualizerProfile({title,artist:'Artist',album:'Album',genre,fileName});
test('detects phonk and Brazilian funk across original tags and filenames',()=>{
 assert.equal(classify('MONTAGEM URANIUM (Slowed)'),'brazilian-funk');
 assert.equal(classify('FUNK DO BALKAN (Slowed + Reverb) [BRAZILIAN PHONK]'),'phonk');
 assert.equal(classify('Night drive','Drift Phonk'),'phonk');
 assert.equal(classify('A track','','DJ - Mandelão.mp3'),'brazilian-funk');
});
test('avoids generic remix and traditional funk false positives',()=>{
 assert.equal(classify('Lush Life (Slowed + Reverb)','Pop'),'standard');
 assert.equal(classify('Get Down On It','Funk'),'standard');
 assert.equal(classify('Funky Disco Edit','Disco Funk'),'standard');
});

test('normal tracks stay normal and explicit modern funk names are recognized',()=>{
 assert.equal(classify('The Winner Takes It All','Pop'),'standard');
 assert.equal(classify('FUNK DO BALKAN'),'brazilian-funk');
 assert.equal(classify('MTG - NOITE'),'brazilian-funk');
 assert.equal(classify('MEGA FUNK 2026'),'brazilian-funk');
 assert.equal(classify('Uptown Funk','Pop'),'standard');
});
test('embedded genre and persistent user classification have priority',()=>{
 const base={title:'Unknown song',artist:'Artist',album:'Album'};
 assert.equal(detectVisualizerProfile({...base,embeddedGenre:'Baile Funk'}),'brazilian-funk');
 assert.equal(detectVisualizerProfile({...base,visualizerProfile:'phonk'}),'phonk');
 assert.equal(detectVisualizerProfile({...base,title:'MONTAGEM',visualizerProfile:'standard'}),'standard');
});

test('X-COOL variants require matching credits and anime openings require contextual evidence',()=>{
 const base={artist:'Reaxkz',album:'Importation locale'};
 assert.equal(detectVisualizerProfile({...base,title:'X-COOL! (Tiktok Vers/Best Part!) - tienanh109, HDN'}),'brazilian-funk');
 assert.equal(detectVisualizerProfile({...base,title:'X-COOL!'}),'standard');
 assert.equal(detectVisualizerProfile({...base,title:'Blue Bird',artist:'Ikimono-gakari'}),'anime');
 assert.equal(detectVisualizerProfile({...base,title:'SPECIALZ',artist:'King Gnu'}),'anime');
 assert.equal(detectVisualizerProfile({...base,title:'Naruto Shippuden Opening 16'}),'anime');
 assert.equal(detectVisualizerProfile({...base,title:'Blue Bird',artist:'Other singer'}),'standard');
 assert.equal(detectVisualizerProfile({...base,title:'Unrelated J-pop',genre:'J-pop'}),'standard');
});
test('playlist hints need corroboration and do not override pop or user choices',()=>{
 const base={artist:'Artist',album:'Album',title:'Unknown (Slowed)'};
 assert.equal(detectVisualizerProfile(base,['Viral Phonk/Funk 2026']),'brazilian-funk');
 assert.equal(detectVisualizerProfile({...base,title:'ABBA song',genre:'Pop'},['Viral Phonk/Funk 2026']),'standard');
 assert.equal(detectVisualizerProfile({...base,visualizerProfile:'standard'},['Viral Phonk/Funk 2026']),'standard');
});
