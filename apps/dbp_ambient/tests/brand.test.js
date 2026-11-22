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
 assert(header.opts.sub.includes('Ambientebeleuchtung'), 'German customer-facing header expected');
}
const pkg=require('../package/package.json');
const app=require('../app.json');
const rhmi=require('../package/rhmiData/application.json');
assert.strictEqual(pkg.name,'dbp_ambient');
assert.strictEqual(pkg.productName,'DBPerformance Ambient Light');
assert.strictEqual(app.id,'dbp_ambient');
assert.strictEqual(rhmi.application.name,'dbp_ambient');
assert.strictEqual(pkg.mguRequires['iteriodev-comfort'],'0.6.3');
console.log('PASS: Ambient Light shared DBPerformance OEM+ shell and app identity');
