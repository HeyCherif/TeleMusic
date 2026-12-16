import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isActiveImport} from './import-status';

test('import badge counts the same live jobs as history', () => {
  for (const status of ['queued','importing','paused','error','completed'] as const) {
    assert.equal(isActiveImport({status,isDemo:true}),false);
    assert.equal(isActiveImport({status,isDemo:false}),['queued','importing','paused'].includes(status));
  }
});

test('French Windows startup and tray strings match the translation keys', () => {
  const host = readFileSync('desktop/TeleMusic-Portable.cs','utf8');
  const locale = readFileSync('core/NativeLocale.cs','utf8');
  for (const text of ['Ouverture de la bibliothèque','Précédent','Plein écran']) {
    assert.ok(host.includes('NativeLocale.T("'+text+'")'), text);
    assert.ok(locale.includes('"'+text+'"'), text);
  }
  assert.doesNotMatch(host, /[ÃÂ][\x80-\xbf]|\ufffd/);
  assert.doesNotMatch(readFileSync('components/CollectionViews.tsx','utf8'), /&apos;/);
});
