'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const root=path.resolve(__dirname,'..');
const ui=JSON.parse(fs.readFileSync(path.join(root,'package/renderer/screens.json'),'utf8'));
const main=fs.readFileSync(path.join(root,'package/src/main.js'),'utf8');
test('Three pages expose consistent navigation and one entry screen',()=>{
  assert.deepEqual(ui.screens.map(s=>s.name),['mapswitch','connect','xhp']);
  assert.deepEqual(ui.screens.filter(s=>s.entry).map(s=>s.name),['mapswitch']);
  ui.screens.forEach((screen,i)=>{
    const nav=screen.components.find(c=>c.name==='dbpNav'+i);
    assert.ok(nav);
    assert.equal(nav.opts.sel,i);
    assert.equal(nav.opts.tabs,'Live-Anpassungen, MHD Flashing, xHP Flashing');
  });
});
test('MHD and xHP status screens cannot expose active flashing controls',()=>{
  for(const screen of ui.screens.slice(1)){
    const components=screen.components;
    const safety=components.find(c=>/FlashSafety$/.test(c.name)||c.name==='flashSafety');
    assert.ok(safety);
    assert.match(safety.opts.text,/GESPERRT/);
    assert.ok(!components.some(c=>/flash(start|execute|confirm)/i.test(c.name)));
  }
  assert.match(main,/const STATES = \['mapswitch', 'connect', 'xhp'\]/);
  assert.match(main,/showScreen\(STATES\[sel\]\)/);
  assert.match(main,/information tabs cannot dispatch diagnostic writes/);
});
