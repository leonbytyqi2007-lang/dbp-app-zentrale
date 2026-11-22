'use strict';
/* Opt-in ENET discovery probe. Sends ONLY the documented 6-byte UDP probe;
 * never opens diagnostic TCP, forwards UDS or exposes vehicle identifiers.
 * This module is not a phone-side MHD adapter.
 */
const dgram=require('dgram');
const evidence=require('./enet-gateway-discovery-evidence');
const PROBE=Buffer.from('000000000011','hex');
function discover(options) {
  options=options||{};
  if(options.explicitConsent!==true) return Promise.reject(Error('explicit discovery consent required'));
  const local=options.localAddress, mask=options.netmask, target=options.targetAddress;
  try {
    if(!evidence.usablePeer(local,target,mask)) throw Error('target must be a distinct subnet peer');
  } catch(e) {return Promise.reject(e);}
  const timeout=options.timeoutMs===undefined?1500:options.timeoutMs;
  if(!Number.isInteger(timeout)||timeout<100||timeout>5000)
    return Promise.reject(Error('invalid bounded discovery timeout'));
  // Fixed ENET discovery port; no caller-specified diagnostic destination.
  return new Promise(function(resolve,reject){
    const socket=dgram.createSocket('udp4'),replies=[];
    let finished=false,timer=null;
    function finish(err){
      if(finished) return;
      finished=true;
      if(timer!==null) clearTimeout(timer);
      socket.close();
      if(err) return reject(err);
      try {resolve(evidence.evaluateDiscovery({explicitConsent:true,
        localAddress:local,netmask:mask,replies:replies}));}
      catch(e){reject(e);}
    }
    socket.on('error',finish);
    socket.on('message',function(data,peer){
      // Only accept replies from the explicitly selected peer on ENET UDP.
      if(peer.address===target&&peer.port===6811&&evidence.validIdentification(data))
        replies.push({sourceAddress:peer.address,sourcePort:peer.port,data:data});
    });
    socket.bind(0,local,function(){
      if(finished) return;
      timer=setTimeout(function(){finish(null);},timeout);
      socket.send(PROBE,6811,target,function(err){if(err) finish(err);});
    });
  });
}
module.exports={discoverGateway:discover};
