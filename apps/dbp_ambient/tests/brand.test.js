'use strict';
const assert=require('assert');
const design=require('../package/renderer/screens.json');
assert.deepStrictEqual(design.screens.map(s=>s.name),['colour','modes']);
for(const s of design.screens) {
 assert.strictEqual(s.bg,'#050607',s.name);
 const header=s.components.find(c=>c.gpu==='teleShell');
 assert(header,'Missing OEM+ header '+s.name);
 assert.strictEqual(header.opts.app,'DBPerformance');
 assert.strictEqual(header.opts.hu,'id7');
 assert(header.opts.sub.includes('Ambient lighting'));
}
console.log('PASS: Ambient Light shared DBPerformance OEM+ shell');
