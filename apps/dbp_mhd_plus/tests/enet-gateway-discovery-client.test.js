'use strict';
const assert=require('assert');
const dgram=require('dgram');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-gateway-discovery-client.js'),'utf8'),
  fs.readFileSync(path.join(root,'package/src/enet-gateway-discovery-client.js'),'utf8'));
const client=require('../src/enet-gateway-discovery-client');
async function run(){
  assert.strictEqual(client.broadcastAddress('192.168.8.5','255.255.255.0'),'192.168.8.255');
  assert.strictEqual(client.broadcastAddress('10.12.4.2','255.255.252.0'),'10.12.7.255');
  assert.throws(function(){client.broadcastAddress('192.168.8.5','255.0.255.0');},/non-contiguous/);
  await assert.rejects(client.discoverGateway({explicitConsent:true,
    localAddress:'127.0.0.1',netmask:'255.0.0.0'}),/private hotspot/);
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
  // End-to-end UDP loopback: prove the real client sends the exact probe,
  // validates a real datagram reply, and still never claims ECU connectivity.
  const responder=dgram.createSocket('udp4');
  let seenProbe=false;
  try {
    await new Promise(function(resolve,reject){
      responder.once('error',reject);
      responder.bind(6811,'127.0.0.2',function(){
        responder.removeListener('error',reject);
        resolve();
      });
    });
    responder.on('message',function(message,peer){
      if(!message.equals(Buffer.from('000000000011','hex'))) return;
      seenProbe=true;
      const body=Buffer.from('BMWVINWBS12345678901234','ascii');
      const response=Buffer.alloc(6+body.length);
      response.writeUInt32BE(body.length,0);
      response.writeUInt16BE(0x11,4);
      body.copy(response,6);
      responder.send(response,peer.port,peer.address);
    });
    const found=await client.discoverGateway(base);
    assert.strictEqual(seenProbe,true);
    assert.strictEqual(found.gatewayAddress,'127.0.0.2');
    assert.strictEqual(found.discoveryEvidenceValid,true);
    assert.strictEqual(found.ecuConnected,false);
    assert.strictEqual(found.mhdCompatible,false);
    assert.strictEqual(found.flashingAvailable,false);
  } finally {
    await new Promise(function(resolve){responder.close(resolve);});
  }
  console.log('PASS: real UDP ENET discovery sends exact probe, validates reply, and never claims ECU access');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
