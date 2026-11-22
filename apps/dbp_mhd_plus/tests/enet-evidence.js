'use strict';
/*
 * Offline-only ENET/HSFZ frame classification for redacted compatibility
 * evidence. Never opens a socket or sends diagnostic requests to a vehicle.
 * Classification does NOT prove the originating app is MHD.
 */
const DISCOVERY_PROBE = Buffer.from([0, 0, 0, 0, 0, 0x11]);
const MAX_FRAME_BODY = 1024 * 1024;
function classifyDatagram(input) {
    if (!Buffer.isBuffer(input)) throw new TypeError('expected Buffer');
    if (input.equals(DISCOVERY_PROBE)) return { kind: 'ENET_DISCOVERY_PROBE' };
    if (input.length < 6) return { kind: 'UNKNOWN' };
    const size = input.readUInt32BE(0);
    const type = input.readUInt16BE(4);
    if (size > MAX_FRAME_BODY || size !== input.length - 6) return { kind: 'INVALID_HSFZ_LENGTH' };
    if ((type === 1 || type === 2) && size < 2) return { kind: 'INVALID_HSFZ_ADDRESSES' };
    // Do not expose payload, ECU identity, VIN or raw diagnostic bytes.
    return { kind: 'HSFZ_FRAME', type, bodyLength: size };
}
module.exports = { classifyDatagram };
