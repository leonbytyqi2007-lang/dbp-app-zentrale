'use strict';
/* Offline ENET gateway discovery evidence validator, based on observed HSFZ
 * discovery framing. Does not send probes, disclose VINs, open sockets or
 * establish compatibility with the original MHD phone application.
 */
const net=require('net');
function ipv4(value) {
  if(typeof value!=='string'||net.isIP(value)!==4) throw Error('invalid IPv4');
  return value.split('.').map(Number);
}
function sameSubnet(local,remote,mask) {
  const a=ipv4(local),b=ipv4(remote),m=ipv4(mask);
  let zeroSeen=false;
  for(let i=0;i<4;i++) for(let bit=7;bit>=0;bit--) {
    const set=!!(m[i]&(1<<bit));
    if(!set) zeroSeen=true;
    if(set&&zeroSeen) throw Error('non-contiguous subnet mask');
  }
  return a.every(function(n,i){return (n&m[i])===(b[i]&m[i]);});
}
function usablePeer(local,remote,mask) {
  if(!sameSubnet(local,remote,mask)||local===remote) return false;
  const a=ipv4(local),b=ipv4(remote),m=ipv4(mask);
  // Do not treat the network or directed broadcast address as a gateway.
  const hostBits=b.map(function(n,i){return n & (~m[i]&255);});
  const hostMask=m.map(function(n){return ~n&255;});
  if(hostBits.every(function(n){return n===0;})) return false;
  if(hostBits.every(function(n,i){return n===hostMask[i];})) return false;
  return true;
}
function identificationVin(data) {
  if(!Buffer.isBuffer(data)||data.length<6||data.length>1024||
    data.readUInt16BE(4)!==0x11||data.readUInt32BE(0)!==data.length-6) return null;
  const payload=data.slice(6);
  const marker=Buffer.from('BMWVIN','ascii');
  let offset=0,found=null;
  while((offset=payload.indexOf(marker,offset))!==-1) {
    if(payload.length<offset+23) return null;
    const vin=payload.slice(offset+6,offset+23).toString('ascii');
    if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return null;
    if(found!==null&&found!==vin) return null;
    found=vin;
    offset+=23;
  }
  return found;
}
function validIdentification(data) {
  return identificationVin(data)!==null;
}
function evaluate(options) {
  options=options||{};
  if(options.explicitConsent!==true) throw Error('explicit offline discovery evaluation required');
  const local=options.localAddress,mask=options.netmask;
  ipv4(local);ipv4(mask);
  // Reject malformed netmasks even if there are no gateway replies.
  // Otherwise a bad interface configuration could look like a normal timeout.
  sameSubnet(local,local,mask);
  const replies=options.replies;
  if(!Array.isArray(replies)||replies.length>128) throw Error('bounded replies array required');
  // A single source IP can send multiple valid-looking identifications.
  // If those carry different VINs, reject that candidate and the overall
  // discovery as ambiguous instead of accidentally treating it as verified.
  // VINs remain transient and are never returned from this API.
  const observed=new Map(),conflicts=new Set();
  // The gateway identity must not change across distinct IP addresses.
  // A duplicated VIN on multiple peers is ambiguous even if each peer is valid.
  replies.forEach(function(reply){
    if(!reply||reply.sourcePort!==6811) return;
    const vin=identificationVin(reply.data);
    if(vin===null) return;
    try {
      if(!usablePeer(local,reply.sourceAddress,mask)) return;
      const known=observed.get(reply.sourceAddress);
      if(known!==undefined && known!==vin) conflicts.add(reply.sourceAddress);
      else if(known===undefined) observed.set(reply.sourceAddress,vin);
    } catch(e) {return;}
  });
  const accepted=Array.from(observed.keys()).filter(function(address){
    return !conflicts.has(address);
  });
  const ambiguous=conflicts.size>0||accepted.length>1;
  const verified=accepted.length===1&&!ambiguous;
  return Object.freeze({gatewayCandidates:accepted.length,
    gatewayAddress:verified?accepted[0]:null,
    ambiguous:ambiguous,discoveryEvidenceValid:verified,
    socketOpened:false,ecuConnected:false,mhdCompatible:false,
    flashingAvailable:false});
}
module.exports={evaluateDiscovery:evaluate,validIdentification:validIdentification,
  sameSubnet:sameSubnet,usablePeer:usablePeer};
