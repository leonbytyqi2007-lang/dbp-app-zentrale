'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-local-harness.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-local-harness.js'),'utf8'));
const create=require('../src/enet-local-harness').createLocalHarness;
assert.throws(()=>create(),/opt-in/);
const h=create({enabled:true});
assert.strictEqual(h.status().hotspotReachable,false);
assert.strictEqual(h.status().ecuConnected,false);
assert.strictEqual(h.status().flashingAvailable,false);
h.start();
assert.strictEqual(h.status().running,true);
assert.throws(()=>h.start(),/already started/);
h.stop(function(){
  assert.strictEqual(h.status().running,false);
  assert.strictEqual(h.status().mhdCompatible,false);
  console.log('PASS: UDP/TCP localhost harness lifecycle never claims ECU or MHD compatibility');
});
