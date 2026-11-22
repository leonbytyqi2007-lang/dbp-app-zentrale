'use strict';
/* Customer-facing offline transport fault model. Never silently retries,
 * acknowledges, or claims recovery for a potentially interrupted ECU write.
 * This module does not connect to a car or perform programming.
 */
function createTransportHealth() {
  let phase='IDLE',fault=null;
  function snapshot() {
    return Object.freeze({
      phase:phase,fault:fault,
      canStartProgramming:false,canAutomaticallyResume:false,
      connectionHealthy:phase==='CONNECTED',
      requiresManualReview:phase==='INTERRUPTED',
      ecuVerified:false,flashingAvailable:false
    });
  }
  return Object.freeze({
    connected:function() {
      if (phase==='INTERRUPTED') throw Error('manual review required before reconnect');
      phase='CONNECTED';fault=null;return snapshot();
    },
    markProgrammingObserved:function() {
      if (phase!=='CONNECTED') throw Error('connection not established');
      // Observation only: never authorizes a programming command.
      phase='PROGRAMMING_OBSERVED';return snapshot();
    },
    transportLost:function(reason) {
      if (!/^(socket_closed|network_unreachable|invalid_frame|upstream_timeout)$/.test(reason))
        throw TypeError('invalid transport fault');
      if (phase==='PROGRAMMING_OBSERVED'||phase==='INTERRUPTED') {
        phase='INTERRUPTED';fault=reason;
      } else {phase='DISCONNECTED';fault=reason;}
      return snapshot();
    },
    resetAfterManualReview:function(confirmed) {
      if (phase==='INTERRUPTED' && confirmed!==true)
        throw Error('explicit manual review confirmation required');
      phase='IDLE';fault=null;return snapshot();
    },
    snapshot:snapshot
  });
}
module.exports={createTransportHealth:createTransportHealth};
