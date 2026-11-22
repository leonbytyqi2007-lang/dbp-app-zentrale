'use strict';
/* Fail-closed interface continuity guard. A selected interface may change
 * addresses when Wi-Fi reconnects; never silently move ENET to another NIC.
 * Read-only, no socket binding, no ECU forwarding.
 */
const inspect=require('./enet-interface-inspector').inspectHotspot;
function createInterfaceGuard(options) {
  options=options||{};
  const expected=inspect(options);
  let invalidated=false;
  function snapshot() {
    return Object.freeze({interfaceName:expected.interfaceName,address:expected.address,
      interfaceStable:!invalidated,requiresRevalidation:invalidated,
      hotspotIdentityVerified:false,listenerEnabled:false,ecuConnected:false,
      mhdCompatible:false,flashingAvailable:false});
  }
  return Object.freeze({
    check:function(interfaces) {
      if(invalidated) return snapshot();
      try {
        inspect({explicitConsent:true,interfaceName:expected.interfaceName,
          address:expected.address,interfaces:interfaces});
      } catch(e) {invalidated=true;}
      return snapshot();
    },
    snapshot:snapshot
  });
}
module.exports={createInterfaceGuard:createInterfaceGuard};
