'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'../..');
const apps=[
 ['dbp_mhd_plus','apps/dbp_mhd_plus/package/renderer/screens.json'],
 ['dbp_ambient','apps/dbp_ambient/package/renderer/screens.json'],
 ['dbp_fault_codes','apps/dbp_fault_codes/renderer/screens.json']
];
for(const [app,file] of apps){
 const design=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
 assert.deepStrictEqual(design.design,{w:2880,h:960},app);
 for(const screen of design.screens){
  assert.strictEqual(screen.bg,'#050607',app+'/'+screen.name);
  const h=screen.components.find(c=>c.gpu==='teleShell');
  assert(h,app+'/'+screen.name+' missing header');
  assert.strictEqual(h.opts.app,'DBPerformance',app+'/'+screen.name);
  assert.strictEqual(h.opts.hu,'id7',app+'/'+screen.name);
  assert.strictEqual(h.y,76);
  assert.strictEqual(h.h,172);
 }
}
console.log('PASS: shared DBPerformance OEM+ shell across three screen-based apps');
