'use strict';
/* Passive phone-side ENET observer. NEVER responds to discovery, forwards ECU
 * frames, stores payloads or advertises MHD compatibility. Explicit opt-in.
 * A local loopback test mode is isolated from the private-interface mode.
 */
const dgram=require('dgram'),net=require('net');
const inspect=require('./enet-interface-inspector').inspectHotspot;
const createDecoder=require('./hsfz-stream-decoder').createDecoder;
const PROBE=Buffer.from('000000000011','hex');
// Observation is temporary: never keep a diagnostic socket open indefinitely.
const MAX_CLIENT_BYTES=2*1024*1024;
const DEFAULT_IDLE_MS=15000;
function createObserver(options){
 options=options||{};
 if(options.explicitConsent!==true) throw Error('explicit passive observation consent required');
 const test=options.testLoopback===true;
 const idleMs=options.idleTimeoutMs===undefined?DEFAULT_IDLE_MS:options.idleTimeoutMs;
 if(!Number.isInteger(idleMs)||idleMs<100||idleMs>60000)
  throw RangeError('invalid observer idle timeout');
 let host,udpPort,tcpPort;
 if(test){
  host='127.0.0.1';udpPort=0;tcpPort=0;
 } else {
  const selected=inspect({explicitConsent:true,interfaceName:options.interfaceName,
   address:options.address});
  host=selected.address;udpPort=6811;tcpPort=6801;
 }
 let udp=null,tcp=null,client=null,probes=0,frames=0,connections=0,rejectedClients=0,invalidFrames=0,started=false;
 let bytesObserved=0,firstTrafficAt=null,lastTrafficAt=null;
 let unknownUdpDatagrams=0,udpBytesObserved=0,tcpBytesObserved=0;
 let timedOutClients=0,limitedClients=0;
 let diagnosticRequests=0,transferAcks=0,controlFrames=0;
 let lastDiscoveryProbeAt=null,lastTcpConnectAt=null,discoveryThenTcp=0;
 // Transient in-memory peer matching only; never expose or persist addresses.
 let probePeer=null;
 let unmatchedTcpConnections=0,correlatedDiagnosticSessions=0;
 const DISCOVERY_WINDOW_MS=5000;
 let expiredDiscoveryProbes=0;
 function observed(bytes){
  const now=Date.now();
  if(firstTrafficAt===null) firstTrafficAt=now;
  lastTrafficAt=now;
  bytesObserved=Math.min(Number.MAX_SAFE_INTEGER,bytesObserved+bytes);
 }
 function status(){return Object.freeze({active:started,udpProbes:probes,
  tcpConnections:connections,rejectedClients:rejectedClients,invalidFrames:invalidFrames,
  hsfzFrames:frames,clientConnected:!!client,
  bytesObserved:bytesObserved,firstTrafficAt:firstTrafficAt,lastTrafficAt:lastTrafficAt,
  unknownUdpDatagrams:unknownUdpDatagrams,udpBytesObserved:udpBytesObserved,
  tcpBytesObserved:tcpBytesObserved,timedOutClients:timedOutClients,
  limitedClients:limitedClients,
  diagnosticRequests:diagnosticRequests,transferAcks:transferAcks,
  controlFrames:controlFrames,lastDiscoveryProbeAt:lastDiscoveryProbeAt,
  lastTcpConnectAt:lastTcpConnectAt,discoveryThenTcp:discoveryThenTcp,
  unmatchedTcpConnections:unmatchedTcpConnections,
  correlatedDiagnosticSessions:correlatedDiagnosticSessions,
  expiredDiscoveryProbes:expiredDiscoveryProbes,
  discoveryResponding:false,ecuConnected:false,mhdCompatible:false,flashingAvailable:false});}
 function close(){
  started=false;
  probePeer=null;lastDiscoveryProbeAt=null;
  if(client){client.destroy();client=null;}
  if(udp){const s=udp;udp=null;try{s.close();}catch(e){}}
  if(tcp){const s=tcp;tcp=null;try{s.close();}catch(e){}}
 }
 function start(){
  if(udp||tcp||started) return Promise.reject(Error('observer already started'));
  return new Promise(function(resolve,reject){
   const u=dgram.createSocket('udp4');udp=u;
   let settled=false;
   function fail(err){close();if(!settled){settled=true;reject(err);}}
   u.on('error',fail);
   u.on('message',function(data,rinfo){
    udpBytesObserved=Math.min(Number.MAX_SAFE_INTEGER,udpBytesObserved+data.length);
    observed(data.length);
    if(data.equals(PROBE)){
     probes++;lastDiscoveryProbeAt=Date.now();probePeer=rinfo.address;
    }
    else unknownUdpDatagrams++;
   });
   u.bind(udpPort,host,function(){
    if(settled)return;
    const s=net.createServer(function(socket){
     if(client){rejectedClients++;socket.destroy();return;}
     client=socket;connections++;
     lastTcpConnectAt=Date.now();
     if(lastDiscoveryProbeAt!==null && lastTcpConnectAt-lastDiscoveryProbeAt>DISCOVERY_WINDOW_MS){
      expiredDiscoveryProbes++;lastDiscoveryProbeAt=null;probePeer=null;
     }
     let correlated=false,diagnosticCounted=false;
     if(lastDiscoveryProbeAt!==null && lastTcpConnectAt>=lastDiscoveryProbeAt &&
       lastTcpConnectAt-lastDiscoveryProbeAt<=DISCOVERY_WINDOW_MS &&
       socket.remoteAddress===probePeer){
      discoveryThenTcp++;correlated=true;lastDiscoveryProbeAt=null;probePeer=null;
     } else {unmatchedTcpConnections++;}
     const decoder=createDecoder();
     let sessionBytes=0;
     socket.setTimeout(idleMs,function(){timedOutClients++;socket.destroy();});
     socket.on('data',function(chunk){
      sessionBytes+=chunk.length;
      if(sessionBytes>MAX_CLIENT_BYTES){limitedClients++;socket.destroy();return;}
      observed(chunk.length);
      tcpBytesObserved=Math.min(Number.MAX_SAFE_INTEGER,tcpBytesObserved+chunk.length);
      try {
       const decoded=decoder.push(chunk);
       frames+=decoded.length;
       for(const frame of decoded){
        if(frame.kind==='diagnostic_request'){
         diagnosticRequests++;
         if(correlated && !diagnosticCounted){
          correlatedDiagnosticSessions++;diagnosticCounted=true;
         }
        }
        else if(frame.kind==='transfer_acknowledgement') transferAcks++;
        else controlFrames++;
       }
      }catch(e){invalidFrames++;socket.destroy();}
     });
     socket.on('error',function(){});
     socket.on('close',function(){if(client===socket)client=null;decoder.reset();});
    });
    tcp=s;
    s.on('error',fail);
    s.listen(tcpPort,host,function(){
     if(settled)return;
     settled=true;started=true;
     resolve(Object.freeze({udpPort:u.address().port,tcpPort:s.address().port,
      bindAddress:host}));
    });
   });
  });
 }
 return Object.freeze({start:start,stop:close,status:status});
}
module.exports={createObserver:createObserver};
