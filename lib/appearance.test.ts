import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeAppearance,fixedThemePalette,THEMES} from './appearance';
test('appearance defaults preserve original behavior and validate stored values',()=>{
 assert.deepEqual(sanitizeAppearance(),{theme:'glass',glass:65,motion:'full'});
 assert.deepEqual(sanitizeAppearance({theme:'bad',glass:Infinity,motion:'bad'} as any),sanitizeAppearance());
 assert.equal(sanitizeAppearance({glass:-20}).glass,0);
 assert.equal(sanitizeAppearance({glass:101}).glass,100);
 for(const theme of THEMES)assert.equal(sanitizeAppearance({theme}).theme,theme);
 assert.equal(fixedThemePalette('adaptive'),undefined);
 assert.equal(fixedThemePalette('glass'),undefined);
 assert.ok(fixedThemePalette('oled'));
});
