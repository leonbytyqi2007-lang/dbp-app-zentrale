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
  await assert.rejects(client.discoverGateway({explicitConsent:true,
    localAddress:'198.51.100.10',targetAddress:'198.51.100.11',
    netmask:'255.255.255.0',timeoutMs:120}),/private hotspot/);
  const base={explicitConsent:true,localAddress:'127.0.0.1',
    targetAddress:'127.0.0.2',netmask:'255.0.0.0',timeoutMs:120};
  await assert.rejects(client.discoverGateway(Object.assign({},base,{explicitConsent:false})),/consent/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{targetAddress:'127.0.0.1'})),/distinct subnet peer/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{timeoutMs:60000})),/bounded/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{localAddress:'192.168.254.200',targetAddress:'192.168.254.201',netmask:'255.255.255.0'})),
    /EADDRNOTAVAIL|address not available/i);
  await assert.rejects(client.discoverGateway({explicitConsent:true,localAddress:'192.168.8.2',
    netmask:'255.0.255.0'}),/non-contiguous/);
  // Cancellation must fail closed, release the UDP socket and not report a gateway.
  const cancelled=new AbortController();
  cancelled.abort();
  await assert.rejects(client.discoverGateway(Object.assign({},base,{signal:cancelled.signal})),
    /discovery aborted/);
  await assert.rejects(client.discoverGateway(Object.assign({},base,{signal:{aborted:false}})),
    /invalid discovery abort signal/);
  const active=new AbortController();
  const pending=client.discoverGateway(Object.assign({},base,{timeoutMs:1000,signal:active.signal}));
  active.abort();
  await assert.rejects(pending,/discovery aborted/);
  // After cancellation the same interface must still be available for discovery.
  const afterCancel=await client.discoverGateway(base);
  assert.strictEqual(afterCancel.discoveryEvidenceValid,false);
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
  // A malformed identification from the correct UDP port must not create
  // discovery evidence or falsely mark a gateway as connected.
  const malformed=dgram.createSocket('udp4');
  try {
    await new Promise(function(resolve,reject){
      malformed.once('error',reject);
      malformed.bind(6811,'127.0.0.2',function(){
        malformed.removeListener('error',reject);resolve();
      });
    });
    malformed.on('message',function(message,peer){
      if(!message.equals(Buffer.from('000000000011','hex'))) return;
      const invalid=Buffer.from('00000004001142414421','hex');
      malformed.send(invalid,peer.port,peer.address);
    });
    const rejected=await client.discoverGateway(base);
    assert.strictEqual(rejected.gatewayCandidates,0);
    assert.strictEqual(rejected.discoveryEvidenceValid,false);
    assert.strictEqual(rejected.gatewayAddress,null);
    assert.strictEqual(rejected.ecuConnected,false);
    assert.strictEqual(rejected.flashingAvailable,false);
  } finally {
    await new Promise(function(resolve){malformed.close(resolve);});
  }
  // A flooded UDP responder must fail closed instead of growing the reply list.
  const flood=dgram.createSocket('udp4');
  try {
    await new Promise(function(resolve,reject){
      flood.once('error',reject);
      flood.bind(6811,'127.0.0.2',function(){flood.removeListener('error',reject);resolve();});
    });
    flood.on('message',function(message,peer){
      if(!message.equals(Buffer.from('000000000011','hex'))) return;
      const body=Buffer.from('BMWVINWBS12345678901234');
      const response=Buffer.alloc(6+body.length);
      response.writeUInt32BE(body.length,0);
      response.writeUInt16BE(0x11,4);
      body.copy(response,6);
      for(let i=0;i<140;i++) flood.send(response,peer.port,peer.address);
    });
    await assert.rejects(client.discoverGateway(Object.assign({},base,{timeoutMs:500})),
      /discovery reply limit exceeded/);
  } finally {
    await new Promise(function(resolve){flood.close(resolve);});
  }
  console.log('PASS: real ENET UDP discovery, bounded replies and fail-closed flood handling');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
