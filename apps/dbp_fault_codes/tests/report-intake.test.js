'use strict';
const assert=require('assert');
const {decodeReports}=require('../src/report-intake');
const good=[{kind:'UDS_19_02',address:18,label:'DME',reply:[0x59,2,0xff,1,2,3,1]},{kind:'OBD_03',reply:[0x43,0x01,0x33]}];
const units=decodeReports(good);
assert.strictEqual(units.length,2);
assert.strictEqual(units[0].name,'DME');
assert.strictEqual(units[1].faults[0].code,'P0133');
assert.deepStrictEqual(decodeReports([]),[]);
for(const reports of [null,{},[{kind:'CLEAR_14',reply:[0x54]}],[{kind:'OBD_03',reply:[-1]}],[{kind:'OBD_03',reply:['0x43']}],[{kind:'OBD_03',reply:Array(4097).fill(0)}],[good[0],good[0]],Array(65).fill(good[0]),[{kind:'UDS_19_02',address:300,reply:[0x59,2,0xff]}]]) {
 assert.throws(()=>decodeReports(reports));
}
assert.strictEqual(typeof decodeReports,'function');
console.log('PASS: strict offline diagnostic reply intake; no ECU requests');
