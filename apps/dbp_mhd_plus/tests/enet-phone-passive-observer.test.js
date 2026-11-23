'use strict';
const assert=require('assert'),dgram=require('dgram'),net=require('net'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
assert.strictEqual(fs.readFileSync(path.join(root,'src/enet-phone-passive-observer.js'),'utf8'),
 fs.readFileSync(path.join(root,'package/src/enet-phone-passive-observer.js'),'utf8'));
const create=require('../src/enet-phone-passive-observer').createObserver;
function sleep(ms){return new Promise(function(resolve){setTimeout(resolve,ms);});}
async function run(){
 assert.throws(function(){create({testLoopback:true});},/consent/);
 assert.throws(function(){create({explicitConsent:true,testLoopback:true,idleTimeoutMs:0});},/idle timeout/);
 const observer=create({explicitConsent:true,testLoopback:true});
 const ports=await observer.start();
 assert.strictEqual(ports.bindAddress,'127.0.0.1');
 await assert.rejects(observer.start(),/already started/);
 const udp=dgram.createSocket('udp4');
 // The passive observer must never advertise itself as an ENET gateway.
 let discoveryReplies=0;
 udp.on('message',function(){discoveryReplies++;});
 await new Promise(function(resolve,reject){
  udp.send(Buffer.from('000000000011','hex'),ports.udpPort,'127.0.0.1',
   function(err){if(err)reject(err);else resolve();});
 });
 await new Promise(function(resolve,reject){
  udp.send(Buffer.from('000000000012','hex'),ports.udpPort,'127.0.0.1',
   function(err){if(err)reject(err);else resolve();});
 });
 await sleep(70);
 assert.strictEqual(discoveryReplies,0);
 assert.strictEqual(observer.status().udpProbes,1);
 assert.ok(observer.status().lastDiscoveryProbeAt>0);
 assert.strictEqual(observer.status().unknownUdpDatagrams,1);
 assert.strictEqual(observer.status().udpBytesObserved,12);
 assert.ok(observer.status().bytesObserved>=6);
 assert.ok(observer.status().firstTrafficAt>0);
 assert.ok(observer.status().lastTrafficAt>=observer.status().firstTrafficAt);
 await new Promise(function(resolve,reject){
  const socket=net.connect(ports.tcpPort,'127.0.0.1',function(){
   // HSFZ diagnostic frame: observation only, never an ECU response.
   socket.write(Buffer.from('000000050001f4df22f190','hex'));
   setTimeout(function(){socket.end();resolve();},50);
  });
  socket.on('error',reject);
 });
 await sleep(40);
 // Only one phone-side TCP client may own the passive session.
 const owner=net.connect(ports.tcpPort,'127.0.0.1');
 await new Promise(function(resolve,reject){owner.once('connect',resolve);owner.once('error',reject);});
 const competing=net.connect(ports.tcpPort,'127.0.0.1');
 await new Promise(function(resolve,reject){
  competing.once('close',resolve);competing.once('error',function(e){
   if(e.code==='ECONNRESET')resolve();else reject(e);
  });
 });
 assert.strictEqual(observer.status().clientConnected,true);
 assert.strictEqual(observer.status().rejectedClients,1);
 owner.end();
 await new Promise(function(resolve){owner.once('close',resolve);});
 // Malformed HSFZ traffic must close the client and never enable flashing.
 await new Promise(function(resolve,reject){
  const bad=net.connect(ports.tcpPort,'127.0.0.1',function(){
   bad.write(Buffer.from('ffffffff0001','hex'));
  });
  bad.once('close',resolve);
  bad.once('error',reject);
 });
 await sleep(20);
 const result=observer.status();
 assert.strictEqual(result.udpProbes,1);
 assert.strictEqual(result.tcpConnections,3);
 assert.strictEqual(result.discoveryThenTcp,1);
 assert.strictEqual(result.correlatedDiagnosticSessions,1);
 assert.strictEqual(result.expiredDiscoveryProbes,0);
 assert.strictEqual(result.unmatchedTcpConnections,2);
 assert.strictEqual(Object.hasOwn(result,'probePeer'),false);
 assert.strictEqual(Object.hasOwn(result,'clientAddress'),false);
 assert.ok(result.lastTcpConnectAt>=result.firstTrafficAt);
 assert.strictEqual(result.hsfzFrames,1);
 assert.strictEqual(result.diagnosticRequests,1);
 assert.strictEqual(result.transferAcks,0);
 assert.strictEqual(result.controlFrames,0);
 assert.strictEqual(result.unknownUdpDatagrams,1);
 assert.ok(result.tcpBytesObserved>=11);
 assert.strictEqual(result.bytesObserved,result.udpBytesObserved+result.tcpBytesObserved);
 assert.ok(result.bytesObserved>=17,'only traffic counts, no payload is retained');
 assert.ok(result.lastTrafficAt>=result.firstTrafficAt);
 assert.strictEqual(result.rejectedClients,1);
 assert.strictEqual(result.invalidFrames,1);
 assert.strictEqual(result.clientConnected,false);
 assert.strictEqual(result.discoveryResponding,false);
 assert.strictEqual(result.ecuConnected,false);
 assert.strictEqual(result.mhdCompatible,false);
 assert.strictEqual(result.flashingAvailable,false);
 observer.stop();
 udp.close();
 assert.strictEqual(observer.status().active,false);
 // A stopped observer can be explicitly restarted, but must remain passive.
 const restarted=await observer.start();
 assert.strictEqual(restarted.bindAddress,'127.0.0.1');
 assert.strictEqual(observer.status().active,true);
 assert.strictEqual(observer.status().discoveryResponding,false);
 assert.strictEqual(observer.status().flashingAvailable,false);
 observer.stop();
 assert.strictEqual(observer.status().active,false);
 // An idle phone must not monopolize the sole diagnostic observation slot.
 const idleObserver=create({explicitConsent:true,testLoopback:true,idleTimeoutMs:100});
 const idlePorts=await idleObserver.start();
 try {
 const idle=net.connect(idlePorts.tcpPort,'127.0.0.1');
 await new Promise(function(resolve,reject){idle.once('connect',resolve);idle.once('error',reject);});
 await new Promise(function(resolve,reject){idle.once('close',resolve);idle.once('error',reject);});
 // Client-side close can fire before the server-side close handler runs.
 for(let tries=0;tries<50 && idleObserver.status().clientConnected;tries++) await sleep(10);
 assert.strictEqual(idleObserver.status().timedOutClients,1);
 assert.strictEqual(idleObserver.status().clientConnected,false);
 assert.strictEqual(idleObserver.status().flashingAvailable,false);
 assert.strictEqual(idleObserver.status().diagnosticRequests,0);
 assert.strictEqual(idleObserver.status().discoveryThenTcp,0);
 assert.strictEqual(idleObserver.status().correlatedDiagnosticSessions,0);
 assert.strictEqual(idleObserver.status().expiredDiscoveryProbes,0);
 assert.strictEqual(idleObserver.status().unmatchedTcpConnections,1);
 } finally { idleObserver.stop(); }
 console.log('PASS: passive phone-side ENET observation counts real UDP/TCP traffic without replies');
}
run().catch(function(e){console.error(e);process.exitCode=1;});
