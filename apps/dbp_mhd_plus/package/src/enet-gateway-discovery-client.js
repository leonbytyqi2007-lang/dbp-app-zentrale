'use strict';
/* Opt-in ENET discovery probe. Sends ONLY the documented 6-byte UDP probe;
 * never opens diagnostic TCP, forwards UDS or exposes vehicle identifiers.
 * This module is not a phone-side MHD adapter.
 */
const dgram=require('dgram');
const net=require('net');
const evidence=require('./enet-gateway-discovery-evidence');
const PROBE=Buffer.from('000000000011','hex');
function broadcastAddress(local,mask) {
  if(net.isIP(local)!==4||net.isIP(mask)!==4) throw Error('invalid IPv4 broadcast interface');
  const a=local.split('.').map(Number),m=mask.split('.').map(Number);
  let zero=false,hostBits=0;
  for(let i=0;i<4;i++) for(let bit=7;bit>=0;bit--) {
    const set=!!(m[i]&(1<<bit));
    if(!set){zero=true;hostBits++;}
    if(set&&zero) throw Error('non-contiguous broadcast netmask');
  }
  if(hostBits<2) throw Error('broadcast requires at least two host bits');
  return a.map(function(n,i){return (n|(~m[i]&255));}).join('.');
}
function discover(options) {
  options=options||{};
  if(options.explicitConsent!==true) return Promise.reject(Error('explicit discovery consent required'));
  const local=options.localAddress, mask=options.netmask;
  const unicast=options.targetAddress!==undefined;
  let target;
  try {
    target=unicast?options.targetAddress:broadcastAddress(local,mask);
    if(unicast&&!evidence.usablePeer(local,target,mask))
      throw Error('target must be a distinct subnet peer');
    const octets=local.split('.').map(Number);
    const privateAddress=octets[0]===10||
      (octets[0]===172&&octets[1]>=16&&octets[1]<=31)||
      (octets[0]===192&&octets[1]===168);
    const loopbackTest=unicast&&local==='127.0.0.1'&&target==='127.0.0.2';
    if(!privateAddress&&!loopbackTest)
      throw Error('discovery requires private hotspot IPv4');
  } catch(e) {return Promise.reject(e);}
  const signal=options.signal;
  if(signal!==undefined&&(!signal||typeof signal.addEventListener!=='function'||
    typeof signal.removeEventListener!=='function'||typeof signal.aborted!=='boolean'))
    return Promise.reject(Error('invalid discovery abort signal'));
  if(signal&&signal.aborted) return Promise.reject(Error('discovery aborted'));
  const timeout=options.timeoutMs===undefined?1500:options.timeoutMs;
  if(!Number.isInteger(timeout)||timeout<100||timeout>5000)
    return Promise.reject(Error('invalid bounded discovery timeout'));
  // Fixed ENET discovery port; no caller-specified diagnostic destination.
  return new Promise(function(resolve,reject){
    const socket=dgram.createSocket('udp4'),replies=[];
    let replyLimitExceeded=false;
    let finished=false,timer=null;
    function onAbort(){finish(Error('discovery aborted'));}
    if(signal) signal.addEventListener('abort',onAbort,{once:true});
    function finish(err){
      if(finished) return;
      finished=true;
      if(timer!==null) clearTimeout(timer);
      if(signal) signal.removeEventListener('abort',onAbort);
      try {socket.close();} catch(closeError) {/* socket never bound */}
      if(err) return reject(err);
      try {
        if(replyLimitExceeded) throw Error('discovery reply limit exceeded');
        resolve(evidence.evaluateDiscovery({explicitConsent:true,
          localAddress:local,netmask:mask,replies:replies}));
      }
      catch(e){reject(e);}
    }
    socket.on('error',finish);
    socket.on('message',function(data,peer){
      // Broadcast accepts valid subnet peers; evaluator rejects ambiguous gateways.
      let allowed=false;
      try {
        allowed=(!unicast||peer.address===target)&&peer.port===6811&&
          evidence.usablePeer(local,peer.address,mask);
      } catch(e) {allowed=false;}
      if(allowed&&data.length<=1024&&evidence.validIdentification(data)) {
        if(replies.length>=128) {replyLimitExceeded=true;return finish(Error('discovery reply limit exceeded'));}
        replies.push({sourceAddress:peer.address,sourcePort:peer.port,data:data});
      }
    });
    if(signal&&signal.aborted) {finish(Error('discovery aborted'));return;}
    socket.bind(0,local,function(){
      if(finished) return;
      timer=setTimeout(function(){finish(null);},timeout);
      // Some platforms throw synchronously when SO_BROADCAST cannot be enabled.
      // Reject cleanly instead of crashing the app or leaving the socket open.
      try {
        if(!unicast) socket.setBroadcast(true);
        socket.send(PROBE,6811,target,function(err){if(err) finish(err);});
      } catch(e) {finish(e);}
    });
  });
}
module.exports={discoverGateway:discover,broadcastAddress:broadcastAddress};
