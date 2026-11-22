'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-hotspot-bind-policy.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-hotspot-bind-policy.js'),'utf8'));
const validate=require('../src/enet-hotspot-bind-policy').validateBinding;
assert.throws(()=>validate({address:'192.168.1.1',interfaceVerified:true}),/consent/);
assert.throws(()=>validate({address:'192.168.1.1',explicitConsent:true}),/verification/);
['0.0.0.0','127.0.0.1','169.254.1.1','224.0.0.1','8.8.8.8','255.255.255.255','192.168.1.999','::1'].forEach(function(address){
  assert.throws(()=>validate({address:address,explicitConsent:true,interfaceVerified:true}));
});
['10.0.0.1','172.16.4.2','172.31.255.2','192.168.8.1'].forEach(function(address){
  const result=validate({address:address,explicitConsent:true,interfaceVerified:true});
  assert.strictEqual(result.address,address);
  assert.strictEqual(result.udpPort,6811);
  assert.strictEqual(result.tcpPort,6801);
  assert.strictEqual(result.flashingAvailable,false);
});
console.log('PASS: hotspot binding requires explicit consent, verified private interface and fixed ENET ports');
