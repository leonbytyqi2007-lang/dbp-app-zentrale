'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const main=fs.readFileSync(path.join(__dirname,'../package/src/main.js'),'utf8');
test('MHD page expires stale or failed Noah status',()=>{
 assert.match(main,/const bridgeFresh = !bridgeLastError && bridgeLastChecked > 0/);
 assert.match(main,/const currentBridge = bridgeFresh \? bridge : \{ installed: false \}/);
 assert.match(main,/bridgeStatus\.connectionStage\(currentBridge\)/);
 assert.match(main,/Status nicht verfügbar oder veraltet/);
});
test('MHD and xHP information pages do not poll the DME periodically',()=>{
 assert.match(main,/screens\.st\.name === 'connect' \|\| screens\.st\.name === 'xhp'\) checkBridge\(\); else poll\(\)/);
});
