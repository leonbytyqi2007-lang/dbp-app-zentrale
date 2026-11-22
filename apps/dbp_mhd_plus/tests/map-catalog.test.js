'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/map-catalog.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/map-catalog.js'),'utf8'));
const catalog = require('../src/map-catalog').createMapCatalog();
assert.deepStrictEqual(catalog.forEcu('S58'),[]);
assert.strictEqual(catalog.load([{id:'map1',ecuId:'S58',label:'Custom map 1'},
  {id:'map2',ecuId:'B58',label:'Custom map 2'}]),2);
assert.deepStrictEqual(catalog.forEcu('S58').map(x=>x.id),['map1']);
assert.strictEqual(catalog.select('S58','map1').label,'Custom map 1');
assert.throws(()=>catalog.select('S58','map2'),/not present/);
assert.throws(()=>catalog.load([{id:'bad space',ecuId:'S58',label:'x'}]),/Invalid/);
assert.deepStrictEqual(catalog.forEcu('S58').map(x=>x.id),['map1'],'failed load is atomic');
assert.throws(()=>catalog.load([{id:'map1',ecuId:'S58',label:'x'},{id:'map1',ecuId:'S58',label:'y'}]),/Duplicate/);
catalog.clear();
assert.deepStrictEqual(catalog.forEcu('S58'),[]);
console.log('PASS: offline ECU map catalog remains metadata-only and package matches source');
