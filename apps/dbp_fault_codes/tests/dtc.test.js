'use strict';
const assert=require('assert');
const dtc=require('../src/dtc');
assert.strictEqual(dtc.decodePair(0x01,0x71),'P0171');
assert.strictEqual(dtc.decodePair(0xC1,0x23),'U0123');
assert.deepStrictEqual(dtc.parseMode03([0x43,0x01,0x71,0,0,0x01,0x71]),['P0171']);
assert.throws(()=>dtc.parseMode03([0x43,0x01]));
assert.throws(()=>dtc.parseMode03([0x44,0,0]));
console.log('PASS: fault-code decoding (offline; no vehicle writes)');
