'use strict';
const assert=require('assert');
const net=require('net');
const dgram=require('dgram');
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-gateway-tcp-reachability.js'),'utf8'),
 fs.readFileSync(path.join(root,'package/src/enet-gateway-tcp-reachability.js'),'utf8'));
const client=require('../src/enet-gateway-tcp-reachability');
const base={explicitConsent:true,localAddress:'127.0.0.1',targetAddress:'127.0.0.2',
 netmask:'255.0.0.0',timeoutMs:120,tcpTimeoutMs:200};
async function run(){
 await assert.rejects(client.checkGateway(Object.assign({},base,{explicitConsent:false})),/consent/);
 await assert.rejects(client.checkGateway(Object.assign({},base,{tcpTimeoutMs:9999})),/timeout/);
 const cancelled=new AbortController();
 cancelled.abort();
 await assert.rejects(client.checkGateway(Object.assign({},base,{signal:cancelled.signal})),
  /aborted/);
 const active=new AbortController();
 const pending=client.checkGateway(Object.assign({},base,{signal:active.signal,timeoutMs:1000}));
 active.abort();
 await assert.rejects(pending,/aborted/);
 const noGateway=await client.checkGateway(base);
 assert.strictEqual(noGateway.discoveryVerified,false);
 assert.strictEqual(noGateway.tcpReachable,false);
 const udp=dgram.createSocket('udp4');
 const tcp=net.createServer(function(socket){
  socket.on('data',function(chunk){bytesReceived+=chunk.length;});
  socket.end();
 });
 let bytesReceived=0;
 let accepted=0;
 try {
  await new Promise(function(resolve,reject){udp.once('error',reject);
   udp.bind(6811,'127.0.0.2',function(){udp.removeListener('error',reject);resolve();});});
  udp.on('message',function(data,peer){
   if(!data.equals(Buffer.from('000000000011','hex'))) return;
   const body=Buffer.from('BMWVINWBS12345678901234','ascii');
   const packet=Buffer.alloc(6+body.length);packet.writeUInt32BE(body.length,0);
   packet.writeUInt16BE(0x11,4);body.copy(packet,6);
   udp.send(packet,peer.port,peer.address);
  });
  // Valid UDP discovery alone must never be mistaken for a reachable TCP gateway.
  const noTcp=await client.checkGateway(base);
  assert.strictEqual(noTcp.discoveryVerified,true);
  assert.strictEqual(noTcp.tcpReachable,false);
  assert.strictEqual(noTcp.ecuConnected,false);
  assert.strictEqual(noTcp.flashingAvailable,false);
  await new Promise(function(resolve,reject){tcp.once('error',reject);
   tcp.listen(6801,'127.0.0.2',function(){tcp.removeListener('error',reject);resolve();});});
  tcp.on('connection',function(){accepted++;});
  const result=await client.checkGateway(base);
  assert.strictEqual(result.discoveryVerified,true);
  assert.strictEqual(result.tcpReachable,true);
  assert.strictEqual(result.ecuConnected,false);
  assert.strictEqual(result.mhdCompatible,false);
  assert.strictEqual(result.flashingAvailable,false);
  assert.strictEqual(accepted,1);
  assert.strictEqual(bytesReceived,0,'reachability must not send diagnostic frames');
  // A completed probe must be independent of later cancellation and keep
  // no active TCP socket or diagnostic request behind.
  const afterSuccess=new AbortController();
  const completed=await client.checkGateway(Object.assign({},base,{signal:afterSuccess.signal}));
  assert.strictEqual(completed.tcpReachable,true);
  afterSuccess.abort();
  assert.strictEqual(completed.flashingAvailable,false);
  assert.strictEqual(bytesReceived,0);
 } finally {
  await new Promise(function(resolve){udp.close(resolve);});
  await new Promise(function(resolve){tcp.close(resolve);});
 }
 console.log('PASS: real UDP discovery gates TCP 6801 reachability without diagnostic payload or ECU claim');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
