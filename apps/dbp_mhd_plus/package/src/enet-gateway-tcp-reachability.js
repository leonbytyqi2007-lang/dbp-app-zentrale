'use strict';
/* Discovery-gated TCP reachability probe. Connects to ENET port 6801,
 * sends NO diagnostic frames, and immediately closes the connection.
 * Reachability is NOT proof of ECU access, MHD support, or safe flashing.
 */
const net=require('net');
const discovery=require('./enet-gateway-discovery-client');
function checkGateway(options) {
  options=options||{};
  if(options.explicitConsent!==true) return Promise.reject(Error('explicit ENET consent required'));
  const timeout=options.tcpTimeoutMs===undefined?1500:options.tcpTimeoutMs;
  if(!Number.isInteger(timeout)||timeout<100||timeout>5000)
    return Promise.reject(Error('invalid TCP timeout'));
  const signal=options.signal;
  if(signal&&signal.aborted) return Promise.reject(Error('ENET reachability aborted'));
  return discovery.discoverGateway(options).then(function(evidence){
    if(signal&&signal.aborted) throw Error('ENET reachability aborted');
    if(!evidence.discoveryEvidenceValid||!evidence.gatewayAddress)
      return Object.freeze({discoveryVerified:false,tcpReachable:false,
        ecuConnected:false,mhdCompatible:false,flashingAvailable:false});
    return new Promise(function(resolve,reject){
      const socket=new net.Socket();
      let finished=false,deadline=null;
      function cleanup(){
        if(deadline!==null){clearTimeout(deadline);deadline=null;}
        if(signal)signal.removeEventListener('abort',onAbort);
        socket.destroy();
      }
      function onAbort(){
        if(finished) return;
        finished=true;
        cleanup();
        reject(Error('ENET reachability aborted'));
      }
      if(signal) signal.addEventListener('abort',onAbort,{once:true});
      function finish(reachable) {
        if(finished) return;
        finished=true;
        cleanup();
        resolve(Object.freeze({discoveryVerified:true,tcpReachable:reachable,
          ecuConnected:false,mhdCompatible:false,flashingAvailable:false}));
      }
      if(signal&&signal.aborted) {onAbort();return;}
      // Absolute deadline: a stalled connection cannot evade the timeout by
      // producing intermittent socket activity.
      deadline=setTimeout(function(){finish(false);},timeout);
      socket.once('error',function(){finish(false);});
      socket.once('connect',function(){finish(true);});
      // The source address must match the interface used for discovery.
      try {socket.connect({host:evidence.gatewayAddress,port:6801,
        localAddress:options.localAddress});}
      catch(e){finish(false);}
    });
  });
}
module.exports={checkGateway:checkGateway};
