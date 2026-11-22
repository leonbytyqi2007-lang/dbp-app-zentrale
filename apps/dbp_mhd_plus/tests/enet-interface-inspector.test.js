'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-interface-inspector.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-interface-inspector.js'),'utf8'));
const inspect=require('../src/enet-interface-inspector').inspectHotspot;
const interfaces={wlan0:[{family:'IPv4',internal:false,address:'192.168.8.1'},
  {family:'IPv6',internal:false,address:'fe80::1'}],
  lo:[{family:'IPv4',internal:true,address:'127.0.0.1'}]};
const base={explicitConsent:true,interfaceName:'wlan0',address:'192.168.8.1',interfaces:interfaces};
assert.throws(()=>inspect({interfaceName:'wlan0',address:'192.168.8.1',interfaces:interfaces}),/consent/);
assert.throws(()=>inspect({explicitConsent:true,address:'192.168.8.1',interfaces:interfaces}),/interface name/);
assert.throws(()=>inspect(Object.assign({},base,{interfaceName:'eth0'})),/not found/);
assert.throws(()=>inspect(Object.assign({},base,{address:'192.168.8.2'})),/not uniquely assigned/);
assert.throws(()=>inspect(Object.assign({},base,{interfaceName:'lo',address:'127.0.0.1'})),/not uniquely assigned/);
const result=inspect(base);
assert.strictEqual(result.address,'192.168.8.1');
assert.strictEqual(result.interfaceObserved,true);
assert.strictEqual(result.hotspotIdentityVerified,false);
assert.strictEqual(result.socketOpened,false);
assert.strictEqual(result.ecuConnected,false);
assert.strictEqual(result.flashingAvailable,false);
console.log('PASS: read-only headunit interface inspection requires exact address and consent');
