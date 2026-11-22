'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/hsfz-inspector.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/hsfz-inspector.js'),'utf8'));
const h = require('../src/hsfz-inspector');
const frame = Buffer.from([0,0,0,5,0,1,0xf4,0x12,0x22,0xf1,0x90]);
assert.deepStrictEqual(h.inspect(frame),{valid:true,type:1,payloadLength:5,kind:'diagnostic_request'});
assert.strictEqual(h.inspect(Buffer.alloc(5)).reason,'short_header');
assert.strictEqual(h.inspect(Buffer.from([0,0,0,2,0,1,0xf4])).reason,'length_mismatch');
assert.strictEqual(h.inspect(Buffer.from([0,0,0,1,0,1,0xf4])).reason,'missing_addresses');
assert.strictEqual(h.inspect(Buffer.from([0,16,0,1,0,1])).reason,'oversize');
assert.strictEqual(h.discoveryProbe(Buffer.from([0,0,0,0,0,0x11])),true);
assert.strictEqual(h.discoveryProbe(Buffer.from([0,0,0,0,0,0x10])),false);
assert.strictEqual(h.inspect(frame).payloadLength,5);
console.log('PASS: offline Noah-compatible HSFZ frame lengths and discovery signatures');
