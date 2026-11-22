'use strict';
/* Offline BMW ENET discovery state machine. No UDP sockets, no VIN retention,
 * no vehicle access. A probe must precede a syntactically valid BMWVIN reply.
 */
const PROBE=Buffer.from([0,0,0,0,0,0x11]);
const MARKER=Buffer.from('BMWVIN','ascii');
function createDiscovery() {
  let pending=false;
  let discovered=false;
  let probes=0;
  let replies=0;
  function snapshot() {
    return Object.freeze({probeObserved:probes>0,replyObserved:discovered,
      probeCount:probes,validReplyCount:replies,vehicleVerified:false,
      mhdCompatible:false,flashingAvailable:false});
  }
  return Object.freeze({
    observe:function(direction,transport,port,packet) {
      if (!Buffer.isBuffer(packet)) throw TypeError('expected Buffer');
      if (packet.length>4096) throw Error('discovery datagram too large');
      if (transport!=='udp'||port!==6811) return snapshot();
      if (direction==='phone_to_car' && packet.equals(PROBE)) {
        pending=true;probes++;return snapshot();
      }
      if (direction==='car_to_phone' && pending && packet.length>=6 &&
          packet.readUInt32BE(0)===packet.length-6 &&
          packet.readUInt16BE(4)===0x11) {
        const at=packet.indexOf(MARKER,6);
        if (at>=6 && at+MARKER.length+17<=packet.length) {
          const vin=packet.toString('ascii',at+MARKER.length,at+MARKER.length+17);
          if (/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
            pending=false;discovered=true;replies++;
          }
        }
      }
      return snapshot();
    },
    reset:function(){pending=false;discovered=false;probes=0;replies=0;return snapshot();},
    snapshot:snapshot
  });
}
module.exports={createDiscovery:createDiscovery};
