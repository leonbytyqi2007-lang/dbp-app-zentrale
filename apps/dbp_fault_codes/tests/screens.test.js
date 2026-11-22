'use strict';
const assert=require('assert');
const design=require('../renderer/screens.json');
assert.deepStrictEqual(design.design,{w:2880,h:960});
assert.deepStrictEqual(design.screens.map(s=>s.name),['overview','details']);
for(const s of design.screens){
 assert.strictEqual(s.bg,'#050607');
 for(const c of s.components){
  assert(c.x>=0&&c.y>=0&&c.w>0&&c.h>0,c.name);
  assert(c.x+c.w<=2880&&c.y+c.h<=960,c.name);
  if (['teleSeg','button','switch'].includes(c.gpu)) {
   assert.strictEqual(s.name,'details','Controls only on detail screen');
   assert(['ecuPrev','ecuNext','pagePrev','pageNext'].includes(c.name),'Only read-only navigation controls allowed');
   assert.strictEqual(c.gpu,'teleSeg','No arbitrary diagnostic buttons or switches');
  }
 }
}
assert.deepStrictEqual(design.screens[1].components.filter(c=>['teleSeg','button','switch'].includes(c.gpu)).map(c=>c.name).sort(),['ecuNext','ecuPrev','pageNext','pagePrev'].sort());
assert(design.screens[0].components.some(c=>c.opts&&String(c.opts.text||'').includes('No ECU requests')));
console.log('PASS: OEM+ read-only screen design (static, not car-tested)');
