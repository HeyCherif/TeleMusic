import test from 'node:test';
import assert from 'node:assert/strict';
import {pageWindow} from './pagination';
test('page window bounds large lists and clamps after deletion',()=>{
 assert.deepEqual(pageWindow(5000,84),{page:84,count:84,start:4980,end:5000});
 assert.deepEqual(pageWindow(61,9),{page:2,count:2,start:60,end:61});
 assert.deepEqual(pageWindow(0,-1),{page:1,count:1,start:0,end:0});
});
