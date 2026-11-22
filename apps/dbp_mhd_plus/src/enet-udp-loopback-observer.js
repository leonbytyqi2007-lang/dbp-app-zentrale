'use strict';
/* Localhost-only UDP ENET discovery observer for integration tests.
 * Passive: never answers a probe, advertises a VIN, or reaches the vehicle.
 * This is NOT a phone-compatible ENET adapter.
 */
const dgram=require('dgram');
const PROBE=Buffer.from('000000000011','hex');
function createUdpObserver(options) {
  options=options||{};
  const port=options.port===undefined?0:options.port;
  if (options.enabled!==true) throw Error('explicit observer opt-in required');
  if (!Number.isInteger(port)||port<0||port>65535) throw RangeError('invalid port');
  let socket=null,probes=0,datagrams=0;
  function status() {
    return Object.freeze({active:socket!==null,datagrams:datagrams,
      probes:probes,discoveryResponding:false,vehicleVerified:false,
      mhdCompatible:false,flashingAvailable:false});
  }
  return Object.freeze({
    start:function() {
      if(socket!==null) throw Error('already started');
      const s=dgram.createSocket('udp4');
      socket=s;
      s.on('message',function(data){
        datagrams++;
        if(data.equals(PROBE)) probes++;
        // Intentionally never send a discovery response.
      });
      s.on('error',function(){if(socket===s){socket=null;s.close();}});
      s.bind(port,'127.0.0.1');
      return s;
    },
    stop:function(done) {
      if(socket===null) throw Error('not started');
      const s=socket;socket=null;
      s.close(done);
    },
    status:status
  });
}
module.exports={createUdpObserver:createUdpObserver};
