'use strict';
const assert = require('assert');
const {parseReportByStatus} = require('../src/uds-dtc');
assert.deepStrictEqual(parseReportByStatus([0x59,0x02,0xFF,0x12,0x34,0x56,0x09]),{
 availableStatusMask:255,records:[{code:'123456',status:9}]
});
assert.deepStrictEqual(parseReportByStatus([0x59,0x02,0]),{availableStatusMask:0,records:[]});
assert.throws(()=>parseReportByStatus([0x7F,0x19,0x11]));
assert.throws(()=>parseReportByStatus([0x59,0x02,0xFF,0x01]));
assert.throws(() => parseReportByStatus([0x59,0x02,256]), /Invalid UDS response byte/);
assert.throws(() => parseReportByStatus([0x59,0x02,-1]), /Invalid UDS response byte/);
assert.throws(() => parseReportByStatus([0x59,0x02,0xFF].concat(Array(4100).fill(0))), /Too many UDS DTC records/);
console.log('PASS: UDS DTC record decoding (offline, read-only)');
