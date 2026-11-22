'use strict';
const assert = require('assert');
const { classifyDatagram } = require('./enet-evidence');
const probe = Buffer.from([0,0,0,0,0,0x11]);
assert.deepStrictEqual(classifyDatagram(probe), { kind: 'ENET_DISCOVERY_PROBE' });
assert.deepStrictEqual(classifyDatagram(Buffer.from([0,0,0,0,0])), { kind: 'UNKNOWN' });
assert.deepStrictEqual(classifyDatagram(Buffer.from([0,0,0,3,0,1,0xf4,0x12,0x22])),
    { kind: 'HSFZ_FRAME', type: 1, bodyLength: 3 });
assert.strictEqual(classifyDatagram(Buffer.from([0,0,0,1,0,1,0xf4])).kind, 'INVALID_HSFZ_ADDRESSES');
assert.strictEqual(classifyDatagram(Buffer.from([0,0,0,4,0,1,0xf4])).kind, 'INVALID_HSFZ_LENGTH');
assert.strictEqual(classifyDatagram(Buffer.from([0,16,0,1,0,1])).kind, 'INVALID_HSFZ_LENGTH');
assert.throws(() => classifyDatagram('000000000011'), TypeError);
const output = JSON.stringify(classifyDatagram(Buffer.from([0,0,0,3,0,1,0xf4,0x12,0x22])));
assert(!output.includes('244'), 'classifier must not export raw tester address');
assert(!output.includes('34'), 'classifier must not export raw UDS service');
console.log('PASS: offline ENET evidence classifier is bounded and redacts payload');
