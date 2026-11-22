'use strict';
/* Offline HSFZ framing inspection based on Noahbg/mgu-apps protocol.go.
 * No sockets, ECU commands, VIN extraction or forwarding. Node 8 compatible.
 */
const MAX_FRAME = 1024 * 1024;
function inspect(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 6)
    return Object.freeze({valid:false,reason:'short_header'});
  const length = buffer.readUInt32BE(0);
  const type = buffer.readUInt16BE(4);
  if (length > MAX_FRAME) return Object.freeze({valid:false,reason:'oversize'});
  if (length !== buffer.length - 6) return Object.freeze({valid:false,reason:'length_mismatch'});
  if ((type === 1 || type === 2) && length < 2)
    return Object.freeze({valid:false,reason:'missing_addresses'});
  return Object.freeze({valid:true,type:type,payloadLength:length,
    kind:type === 1 ? 'diagnostic_request' : type === 2 ? 'transfer_acknowledgement' : 'control'});
}
function discoveryProbe(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length === 6 &&
    buffer.equals(Buffer.from([0,0,0,0,0,0x11]));
}
module.exports = {inspect:inspect,discoveryProbe:discoveryProbe,MAX_FRAME:MAX_FRAME};
