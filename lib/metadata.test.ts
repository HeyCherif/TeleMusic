import assert from 'node:assert/strict';
import test from 'node:test';
import {selectCatalogSong,isPlaceholderAlbum} from './services/metadata-match';
const q={title:'Blue (Official Video)',artist:'Yung Kai',album:'Mix - Example',durationSec:210};
const song={kind:'song',trackId:1,trackName:'Blue',artistName:'Yung Kai',collectionName:'Blue - Single',trackTimeMillis:210000};
test('recognizes playlist tags without mistaking normal album names',()=>{assert.equal(isPlaceholderAlbum(q.album),true);assert.equal(isPlaceholderAlbum('Mixed Emotions'),false);});
test('catalog metadata requires title artist and matching duration',()=>{assert.equal(selectCatalogSong(q,[song])?.trackId,1);assert.equal(selectCatalogSong(q,[{...song,artistName:'Other'}]),null);assert.equal(selectCatalogSong(q,[{...song,trackTimeMillis:250000}]),null);assert.equal(selectCatalogSong(q,[{...song,trackName:'Blue (Live)'}]),null);});
test('does not guess unknown artist or attach compilation',()=>{assert.equal(selectCatalogSong({...q,artist:'Artiste local'},[song]),null);assert.equal(selectCatalogSong(q,[{...song,collectionName:'Greatest Hits'}]),null);});

test('rejects multi-artist collections and remix releases',()=>{assert.equal(selectCatalogSong(q,[{...song,collectionArtistName:'Various Artists'}]),null);assert.equal(selectCatalogSong(q,[{...song,collectionName:'Blue (The Remixes) - EP'}]),null);});
