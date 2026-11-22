'use strict';
/* Offline ENET handshake + TCP session coordinator.
 * This is a deterministic protocol model, NOT a network server or ECU bridge.
 */
const createDiscovery=require('./enet-discovery-simulator').createDiscovery;
const createSession=require('./enet-session-simulator').createSession;
function createCoordinator() {
  const discovery=createDiscovery();
  const session=createSession();
  let owner=null;
  function snapshot() {
    const udp=discovery.snapshot(),tcp=session.snapshot();
    return Object.freeze({
      discoveryObserved:udp.replyObserved,
      tcpConnected:tcp.connected,
      frames:tcp.frames,requests:tcp.requests,
      acknowledgements:tcp.acknowledgements,
      protocolStage:tcp.connected?'TCP_SESSION_SIMULATED':udp.replyObserved?'DISCOVERY_SIMULATED':'WAITING_FOR_DISCOVERY',
      vehicleVerified:false,mhdCompatible:false,flashingAvailable:false
    });
  }
  return Object.freeze({
    observeDiscovery:function(direction,transport,port,packet) {
      if (owner!==null) throw Error('discovery locked during TCP session');
      discovery.observe(direction,transport,port,packet);
      return snapshot();
    },
    connect:function(id) {
      if (!discovery.snapshot().replyObserved) throw Error('discovery required');
      session.connect(id);
      owner=id;
      return snapshot();
    },
    receive:function(id,bytes) {
      if (owner!==id||owner===null) throw Error('session not connected');
      try {session.receive(id,bytes);}
      catch(e) {owner=null;discovery.reset();throw e;}
      return snapshot();
    },
    disconnect:function(id) {
      if (owner!==id||owner===null) throw Error('session not connected');
      session.disconnect(id);owner=null;discovery.reset();
      return snapshot();
    },
    reset:function() {
      if (owner!==null) {session.disconnect(owner);owner=null;}
      discovery.reset();
      return snapshot();
    },
    snapshot:snapshot
  });
}
module.exports={createCoordinator:createCoordinator};
