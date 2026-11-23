'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-gateway-discovery-evidence.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-gateway-discovery-evidence.js'),'utf8'));
const mod=require('../src/enet-gateway-discovery-evidence');
function reply(address,vin) {
  const body=Buffer.from('BMWVIN'+(vin||'WBS12345678901234'),'ascii');
  const data=Buffer.alloc(6+body.length);
  data.writeUInt32BE(body.length,0);data.writeUInt16BE(0x11,4);body.copy(data,6);
  return {sourceAddress:address,sourcePort:6811,data:data};
}
const base={explicitConsent:true,localAddress:'192.168.8.2',netmask:'255.255.255.0'};
assert.throws(()=>mod.evaluateDiscovery(Object.assign({},base,{explicitConsent:false,replies:[]})),/explicit offline discovery evaluation required/);
assert.strictEqual(mod.sameSubnet('192.168.8.2','192.168.8.9','255.255.255.0'),true);
assert.throws(()=>mod.evaluateDiscovery(Object.assign({},base,{netmask:'255.0.255.0',replies:[]})),/non-contiguous/);
assert.throws(()=>mod.evaluateDiscovery(Object.assign({},base,{netmask:'255.0.255.0',replies:[reply('192.168.8.1')]})),/non-contiguous/);
assert.strictEqual(mod.sameSubnet('192.168.8.2','192.168.9.9','255.255.255.0'),false);
assert.throws(()=>mod.sameSubnet('192.168.8.2','192.168.8.9','255.0.255.0'),/non-contiguous/);
assert.strictEqual(mod.usablePeer('192.168.8.2','192.168.8.0','255.255.255.0'),false);
assert.strictEqual(mod.usablePeer('192.168.8.2','192.168.8.255','255.255.255.0'),false);
assert.strictEqual(mod.usablePeer('192.168.8.2','192.168.8.2','255.255.255.0'),false);
assert.strictEqual(mod.usablePeer('192.168.8.2','192.168.8.1','255.255.255.0'),true);
const good=mod.evaluateDiscovery(Object.assign({},base,{replies:[reply('192.168.8.1')]}));
assert.strictEqual(good.gatewayAddress,'192.168.8.1');
assert.strictEqual(good.discoveryEvidenceValid,true);
assert.strictEqual(good.ecuConnected,false);
assert.strictEqual(good.mhdCompatible,false);
const dup=mod.evaluateDiscovery(Object.assign({},base,{replies:[reply('192.168.8.1'),reply('192.168.8.1')]}));
assert.strictEqual(dup.gatewayCandidates,1);
const ambiguous=mod.evaluateDiscovery(Object.assign({},base,{replies:[reply('192.168.8.1'),reply('192.168.8.3')]}));
assert.strictEqual(ambiguous.gatewayAddress,null);
assert.strictEqual(ambiguous.ambiguous,true);
const invalid=reply('192.168.8.1','INVALIDVIN1234567');
assert.strictEqual(mod.validIdentification(invalid.data),false);
const rejected=mod.evaluateDiscovery(Object.assign({},base,{replies:[
  reply('192.168.9.1'),reply('192.168.8.0'),reply('192.168.8.255'),reply('192.168.8.2'),Object.assign({},reply('192.168.8.1'),{sourcePort:9999}),invalid]}));
assert.strictEqual(rejected.gatewayCandidates,0);
console.log('PASS: ENET gateway evidence validates subnet, VIN framing, ambiguity without ECU access');
