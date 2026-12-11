import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalYouTube,localRequest} from './services/local-download';
test('playlist links are canonicalized to an allowlisted URL',()=>{
 assert.equal(canonicalYouTube('https://music.youtube.com/playlist?list=PL123456789&foo=bar'),'https://www.youtube.com/playlist?list=PL123456789');
 assert.equal(canonicalYouTube('https://youtu.be/BaW_jenozKc'),'https://www.youtube.com/watch?v=BaW_jenozKc');
 assert.throws(()=>canonicalYouTube('https://example.com/watch?v=BaW_jenozKc'));
 assert.throws(()=>canonicalYouTube('https://www.youtube.com/watch?v=abc123'));
});
test('local download requests require the same loopback host and origin',()=>{
 const req=(host:string,origin:string)=>new Request('http://localhost:3000/api/music/download',{headers:{host,origin}});
 assert.equal(localRequest(req('127.0.0.1:3000','http://127.0.0.1:3000')),true);
 assert.equal(localRequest(req('localhost:3000','http://localhost:3000')),true);
 assert.equal(localRequest(req('127.0.0.1:3000','https://example.com')),false);
 assert.equal(localRequest(req('example.com','http://example.com')),false);
});

test('dynamic YouTube mixes preserve the watch seed rather than becoming a playlist page',()=>{
 assert.equal(canonicalYouTube('https://youtube.com/playlist?list=RDZZ1FsZt9yUg&playnext=1&si=ignored'),'https://www.youtube.com/watch?v=ZZ1FsZt9yUg&list=RDZZ1FsZt9yUg');
 assert.equal(canonicalYouTube('https://www.youtube.com/watch?v=BaW_jenozKc&list=RDMM'),'https://www.youtube.com/watch?v=BaW_jenozKc&list=RDMM');
 assert.throws(()=>canonicalYouTube('https://www.youtube.com/playlist?list=RDCLAK5uy_fake_long_id'),/Mix/);
});
