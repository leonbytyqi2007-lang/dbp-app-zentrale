// Source-only structure and no-implicit-action checks. No BMW SDK/hardware required.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname,'..');
const get = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const states=['mapswitch','connect'];
const screens=get('package/renderer/screens.json').screens;
assert.deepStrictEqual(screens.map(s=>s.name),states);
assert.strictEqual(screens.filter(s=>s.entry).length,1);
const rhmi=get('package/rhmiData/uiDescriptions/ID7/uiDescription.json');
assert.deepStrictEqual(Object.values(rhmi.containers).filter(c=>c.type==='state').map(c=>c.name),states);
const main=fs.readFileSync(path.join(root,'package/src/main.js'),'utf8');
assert(main.includes("const STATES = ['mapswitch', 'connect']"));
assert(main.includes("i >= 0 && i < 4 ? setMap('map', i + 1) : Promise.resolve()"), 'invalid map index must not dispatch diagnostic writes');
assert(main.includes("i === 0 || i === 1) ? setCooling('cool', i === 0) : Promise.resolve()"), 'invalid cooling index must not dispatch diagnostic writes');
assert(main.includes("fn && Number.isInteger(sel) && sel >= 0"), 'only integer UI selections are accepted');
assert(main.includes("i >= 0 && i < FLAPS.length ? setFlap('flap', FLAPS[i]) : Promise.resolve()"), 'invalid flap index must not dispatch diagnostic writes');
assert(main.includes('Bridge v1.0.0 is BM3-only'));
assert(main.includes("require('./bridge-status.js')"));
assert(!main.includes('dbpNav0: (i) => setMap'));
for(const [i,s] of screens.entries()){
  const nav=s.components.find(c=>c.name==='dbpNav'+i);
  assert(nav && nav.gpu==='teleShell');
  assert.strictEqual(nav.opts.sel,i);
  assert.strictEqual(nav.opts.tabs.split(',').length,2);
}
for(const name of ['mapSeg','flapSeg','coolSeg']) assert(screens[0].components.some(c=>c.name===name));
assert(!screens.find(s=>s.name==='connect').components.some(c=>c.gpu==='teleSeg'));
const manifest=get('mgu-app.json');
manifest.modules.forEach(f=>assert(fs.existsSync(path.join(root,manifest.tree,f)),f));
console.log('PASS: two ID7 host/screens, navigation, source modules and bridge safety labels');
