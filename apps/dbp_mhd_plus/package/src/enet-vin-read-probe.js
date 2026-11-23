'use strict';
/* Explicit opt-in, read-only UDS VIN query through a discovered ENET gateway.
 * Only service 22 F1 90 is sent. Never performs programming or security access.
 * A received VIN-like reply is untrusted network evidence, not ECU proof.\n * Does not imply MHD adapter compatibility or authorize ECU flashing.
 */
const net=require('net');
const discovery=require('./enet-gateway-discovery-client');
const VIN_REQUEST=Buffer.from('000000050001f4df22f190','hex');
function readVin(options) {
  options=options||{};
  if(options.explicitConsent!==true||options.allowVinRead!==true)
    return Promise.reject(Error('explicit read-only VIN consent required'));
  const timeout=options.tcpTimeoutMs===undefined?1500:options.tcpTimeoutMs;
  if(!Number.isInteger(timeout)||timeout<100||timeout>5000)
    return Promise.reject(Error('invalid VIN timeout'));
  return discovery.discoverGateway(options).then(function(result){
    if(!result.discoveryEvidenceValid||!result.gatewayAddress)
      return Object.freeze({gatewayVerified:false,vinRead:false,ecuConnected:false,
        mhdCompatible:false,flashingAvailable:false});
    return new Promise(function(resolve){
      const socket=new net.Socket();
      let finished=false,pending=Buffer.alloc(0),vinRead=false;
      // Absolute deadline: a peer cannot keep this diagnostic probe alive by trickling bytes.
      const deadline=setTimeout(finish,timeout);
      function finish() {
        if(finished) return;
        finished=true;clearTimeout(deadline);socket.destroy();
        resolve(Object.freeze({gatewayVerified:true,vinRead:vinRead,
          ecuConnected:false,mhdCompatible:false,flashingAvailable:false}));
      }
      socket.setTimeout(timeout,finish);
      socket.once('error',finish);
      socket.once('close',finish);
      socket.on('data',function(chunk){
        if(finished) return;
        if(pending.length+chunk.length>4096) return finish();
        pending=Buffer.concat([pending,chunk]);
        while(pending.length>=6) {
          const len=pending.readUInt32BE(0),type=pending.readUInt16BE(4);
          if(len>2048||(type===1&&len<3)) return finish();
          if(pending.length<6+len) return;
          const frame=pending.slice(6,6+len);
          pending=pending.slice(6+len);
          // HSFZ 0x01 contains diagnostic replies; 0x02 is only an ACK.
          // Match positive UDS VIN response 62 F1 90, never return/log VIN.
          if(type===1&&frame.length===22&&frame[0]===0xdf&&frame[1]===0xf4&&frame[2]===0x62&&
            frame[3]===0xf1&&frame[4]===0x90) {
            const vin=frame.slice(5,22).toString('ascii');
            if(/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)){vinRead=true;return finish();}
          }
        }
      });
      try {
        socket.connect({host:result.gatewayAddress,port:6801,
          localAddress:options.localAddress},function(){
          if(!finished) socket.write(VIN_REQUEST);
        });
      } catch(e){finish();}
    });
  });
}
module.exports={readVin:readVin};
