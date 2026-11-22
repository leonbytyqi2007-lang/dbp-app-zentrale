'use strict';
/* Desktop-only ENET protocol observation harness.
 * Runs both localhost observers; never advertises a VIN, replies to an
 * HSFZ request, opens hotspot ports or forwards anything to the ECU.
 */
const createUdpObserver=require('./enet-udp-loopback-observer').createUdpObserver;
const createLoopbackObserver=require('./enet-loopback-observer').createLoopbackObserver;
const createInterfaceGuard=require('./enet-interface-guard').createInterfaceGuard;
function createLocalHarness(options) {
  options=options||{};
  if(options.enabled!==true) throw Error('explicit local harness opt-in required');
  const udp=createUdpObserver({enabled:true,port:options.udpPort});
  const tcp=createLoopbackObserver({enabled:true,port:options.tcpPort});
  const guard=options.interfaceConfig ? createInterfaceGuard(options.interfaceConfig) : null;
  let running=false;
  function status() {
    const u=udp.status(),t=tcp.status();
    return Object.freeze({running:running,udpProbes:u.probes,
      tcpFrames:t.frames,tcpClientConnected:t.clientConnected,
      hotspotReachable:false,ecuConnected:false,mhdCompatible:false,
      flashingAvailable:false,
      interfaceStable:guard?guard.snapshot().interfaceStable:null,
      requiresRevalidation:guard?guard.snapshot().requiresRevalidation:false});
  }
  return Object.freeze({
    start:function() {
      if(running) throw Error('harness already started');
      if(guard && !guard.snapshot().interfaceStable) throw Error('interface revalidation required');
      udp.start();
      try {tcp.start();} catch(e) {udp.stop();throw e;}
      running=true;
      return Object.freeze({udpSocket:udp,tcpServer:tcp,status:status});
    },
    stop:function(done) {
      if(!running) throw Error('harness not running');
      running=false;
      let left=2;
      function finished(){left--;if(left===0 && typeof done==='function')done();}
      udp.stop(finished);
      tcp.stop(finished);
    },
    checkInterface:function(interfaces) {
      if(!guard) throw Error('no interface guard configured');
      const result=guard.check(interfaces);
      // Shut down local listeners on interface drift. Never silently recover.
      if(!result.interfaceStable && running) {
        running=false;
        udp.stop();
        tcp.stop();
      }
      return status();
    },
    status:status
  });
}
module.exports={createLocalHarness:createLocalHarness};
