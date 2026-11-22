'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-gateway-discovery-client.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-gateway-discovery-client.js'),'utf8'));
const client=require('../src/enet-gateway-discovery-client');
async function run(){
  const base={explicitConsent:true,localAddress:'127.0.0.1',
    targetAddress:'127.0.0.2',netmask:'255.0.0.0',timeoutMs:120};
  await assert.rejects(client.discoverGateway(Object.assign({},base,{explicitConsent:false})),/consent/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{targetAddress:'127.0.0.1'})),/distinct subnet peer/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{timeoutMs:60000})),/bounded/);
  // Actual UDP socket and six-byte probe; no synthetic gateway success.
  const result=await client.discoverGateway(base);
  assert.strictEqual(result.discoveryEvidenceValid,false);
  assert.strictEqual(result.gatewayAddress,null);
  assert.strictEqual(result.ecuConnected,false);
  assert.strictEqual(result.mhdCompatible,false);
  assert.strictEqual(result.flashingAvailable,false);
  console.log('PASS: opt-in real UDP ENET discovery times out safely without false ECU or MHD connection');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
