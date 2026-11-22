'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-discovery-simulator.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-discovery-simulator.js'),'utf8'));
const create=require('../src/enet-discovery-simulator').createDiscovery;
const d=create();
const probe=Buffer.from('000000000011','hex');
const vin='WBA12345678901234'; // synthetic, never a real vehicle identifier
const reply=Buffer.concat([Buffer.from('000000170011','hex'),Buffer.from('BMWVIN'+vin,'ascii')]);
assert.strictEqual(d.observe('car_to_phone','udp',6811,reply).replyObserved,false);
assert.strictEqual(d.observe('phone_to_car','udp',6801,probe).probeObserved,false);
assert.strictEqual(d.observe('phone_to_car','udp',6811,probe).probeObserved,true);
assert.strictEqual(d.observe('car_to_phone','tcp',6811,reply).replyObserved,false);
assert.strictEqual(d.observe('car_to_phone','udp',6811,Buffer.from('00000001001100','hex')).replyObserved,false);
assert.strictEqual(d.observe('car_to_phone','udp',6811,reply).replyObserved,true);
assert.strictEqual(d.snapshot().validReplyCount,1);
assert.strictEqual(d.snapshot().vehicleVerified,false);
assert.strictEqual(d.snapshot().mhdCompatible,false);
assert.strictEqual(d.snapshot().flashingAvailable,false);
assert(!JSON.stringify(d.snapshot()).includes(vin));
assert.strictEqual(d.reset().replyObserved,false);
assert.throws(()=>d.observe('phone_to_car','udp',6811,'invalid'),TypeError);
assert.throws(()=>d.observe('phone_to_car','udp',6811,Buffer.alloc(4097)),/too large/);
console.log('PASS: offline ENET discovery requires ordered probe and valid reply; never retains VIN');
