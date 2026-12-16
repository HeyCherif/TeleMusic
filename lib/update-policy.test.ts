import test from 'node:test';
import assert from 'node:assert/strict';
import {APP_VERSION,compareVersions,selectUpdate} from './update-policy';
const release=(v:string,extra:object={})=>({tag_name:'v'+v,draft:false,prerelease:true,assets:[{name:'TeleMusic-'+v+'-Portable.zip',state:'uploaded',browser_download_url:'https://github.com/HeyCherif/TeleMusic/releases/download/v'+v+'/TeleMusic-'+v+'-Portable.zip',size:100,digest:'sha256:'+'a'.repeat(64)},{name:`TeleMusic-${v}-Portable.zip.sig`,state:"uploaded",size:384,browser_download_url:`https://github.com/HeyCherif/TeleMusic/releases/download/v${v}/TeleMusic-${v}-Portable.zip.sig`}],...extra});
test('versions compare numerically and refuse malformed tags',()=>{assert.equal(compareVersions('v1.10.0','1.9.1'),1);assert.equal(compareVersions('1.9.1','v1.9.1'),0);assert.equal(compareVersions('1.9.1-beta','1.9.0'),null)});
test('updates only accept newer approved published assets with digest',()=>{assert.equal(selectUpdate([release('1.9.0'),release('1.9.1')]),null);assert.equal(selectUpdate([release('1.9.2'),release('1.12.0'),release('2.0.0',{draft:true})])?.version,'1.12.0');assert.equal(selectUpdate([release('2.0.0')],'1.9.1',false),null);});
test('never offer a missing or malformed signature',()=>{
 const row=release('1.12.0');
 row.assets[1].size=0;assert.equal(selectUpdate([row]),null);
 row.assets.pop();assert.equal(selectUpdate([row]),null);
 assert.equal(selectUpdate([release('1.10.0')]),null);
});
test('untrusted URL or missing digest rejected',()=>{const r=release('2.0.0');r.assets[0].browser_download_url='https://example.org/file.zip';assert.equal(selectUpdate([r]),null);const q=release('2.0.0');q.assets[0].digest='';assert.equal(selectUpdate([q]),null);});

test('current release is offered to previous preview only',()=>{
 const current=release(APP_VERSION);
 assert.equal(selectUpdate([current]),null);
 assert.equal(selectUpdate([current],'1.10.0')?.version,APP_VERSION);
});
