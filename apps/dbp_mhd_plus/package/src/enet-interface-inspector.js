'use strict';
/* Read-only headunit network interface selection. Never opens sockets,
 * guesses the hotspot interface, or enables an ECU connection.
 */
const os=require('os');
const validateBinding=require('./enet-hotspot-bind-policy').validateBinding;
function inspectHotspot(options) {
  options=options||{};
  if(options.explicitConsent!==true) throw Error('explicit hotspot inspection consent required');
  if(typeof options.interfaceName!=='string'||!/^[A-Za-z0-9_.:-]{1,64}$/.test(options.interfaceName))
    throw TypeError('explicit interface name required');
  const interfaces=options.interfaces===undefined?os.networkInterfaces():options.interfaces;
  if(!interfaces||typeof interfaces!=='object') throw TypeError('invalid network interface table');
  const entries=Object.prototype.hasOwnProperty.call(interfaces,options.interfaceName)
    ? interfaces[options.interfaceName]:null;
  if(!Array.isArray(entries)) throw Error('requested interface not found');
  const matches=entries.filter(function(entry){
    return entry && (entry.family==='IPv4'||entry.family===4) &&
      entry.internal===false && entry.address===options.address;
  });
  if(matches.length!==1) throw Error('requested IPv4 not uniquely assigned to external interface');
  const binding=validateBinding({address:options.address,explicitConsent:true,interfaceVerified:true});
  return Object.freeze({interfaceName:options.interfaceName,address:binding.address,
    udpPort:binding.udpPort,tcpPort:binding.tcpPort,
    interfaceObserved:true,hotspotIdentityVerified:false,
    socketOpened:false,ecuConnected:false,mhdCompatible:false,flashingAvailable:false});
}
module.exports={inspectHotspot:inspectHotspot};
