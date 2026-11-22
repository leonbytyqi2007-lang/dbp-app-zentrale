'use strict';
/* Headunit network binding policy: validation only, never opens a socket.
 * A real hotspot listener must use an explicitly configured, verified local
 * IPv4 address and never bind to all interfaces. This is not ECU authorization.
 */
const net=require('net');
function parseIPv4(address) {
  if(typeof address!=='string'||net.isIP(address)!==4) throw TypeError('IPv4 address required');
  const parts=address.split('.').map(Number);
  if(parts.some(function(n){return !Number.isInteger(n)||n<0||n>255;})) throw TypeError('invalid IPv4 address');
  return parts;
}
function validateBinding(options) {
  options=options||{};
  if(options.explicitConsent!==true) throw Error('explicit hotspot binding consent required');
  const address=options.address;
  const octets=parseIPv4(address);
  if(octets[0]===0||octets[0]>=224||octets[0]===127||
    (octets[0]===169&&octets[1]===254)||
    (octets[0]===255)) throw Error('non-hotspot address prohibited');
  // RFC1918 only: reject public addresses and wildcard/multicast.
  const privateAddress=octets[0]===10||
    (octets[0]===172&&octets[1]>=16&&octets[1]<=31)||
    (octets[0]===192&&octets[1]===168);
  if(!privateAddress) throw Error('private hotspot IPv4 required');
  if(options.interfaceVerified!==true) throw Error('local hotspot interface verification required');
  return Object.freeze({address:address,udpPort:6811,tcpPort:6801,
    bindAllowed:true,vehicleVerified:false,mhdCompatible:false,
    flashingAvailable:false});
}
module.exports={validateBinding:validateBinding};
