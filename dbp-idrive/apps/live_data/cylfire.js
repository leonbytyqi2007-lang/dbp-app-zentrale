'use strict';
/**
 * cylfire.js - DBPerformance: real per-cylinder ignition retard, read exactly as MHD does on this one DME
 * software, found by recording MHD's own WiFi traffic to the car and matching it byte for byte against its
 * CSV log (every sample matched, to the tenth of a degree).
 *
 * This DME only hands out the 6 cylinders' retard combined into one block if first asked to, by naming
 * a 22 identifier (F3 02) for it with service 2C (DynamicallyDefineDataIdentifier). That isn't a plain
 * read, so it's never sent unless the unit's own software numbers (read with plain 22 F1 01, which every
 * Live Data unit already reads) are these two exact ones - nothing is guessed or tried on a different car:
 *
 *   PRGID 00 00 5C 64 0A 8C 05, CALID 00 00 7B 58 0A 8C CB
 *
 * Once matched, the one-time 2C command below is the exact bytes MHD itself sent (never computed here):
 * define F3 02 from source block 60 00 at word offsets 3A30/3A38/3A34/3A3A/3A32/3A36 (BMW's firing order
 * 1-5-3-6-2-4), which this DME already returns reordered into physical cylinder order 1-6. After that, a
 * plain 22 F3 02 (just like 4A49 and friends) returns 12 bytes: 6 signed 16-bit numbers, little-endian,
 * *0.1 = degrees, cylinders 1 to 6 in order.
 */
const PRGID = [0x00, 0x00, 0x5C, 0x64, 0x0A, 0x8C, 0x05];
const CALID = [0x00, 0x00, 0x7B, 0x58, 0x0A, 0x8C, 0xCB];
const TARGET = 0x12;                  // the engine unit (DME)
const SID = 0x2C;                     // DynamicallyDefineDataIdentifier
// both are the exact bytes MHD itself sent, after the 2C (what link.physical(target, sid, data, ...) takes as
// data): CLEAR drops any earlier definition of F3 02 (MHD does this first too, so a leftover one isn't an
// issue), DEFINE then names F3 02 as described above. Pass both as opts.defines when the link is made - only
// those two exact byte strings, to this one target, are ever allowed out as a 2C.
const CLEAR = [0x03, 0xF3, 0x02];
const DEFINE = [0x02, 0xF3, 0x02, 0x14,
    0x60, 0x00, 0x3A, 0x30, 0x02, 0x60, 0x00, 0x3A, 0x38, 0x02, 0x60, 0x00, 0x3A, 0x34, 0x02,
    0x60, 0x00, 0x3A, 0x3A, 0x02, 0x60, 0x00, 0x3A, 0x32, 0x02, 0x60, 0x00, 0x3A, 0x36, 0x02];
const DID = 0xF302;

const has = (u, needle) => { for (let i = 0; i + needle.length <= u.length; i++) if (needle.every((b, j) => u[i + j] === b)) return true; return false; };

/** does this unit's plain 22 F1 01 reply (as link.read(target, 0xF101) gives it, 62 F1 01 ...) match the one
 *  DME software this was verified against? null/undefined/a refusal (7F ..): no. */
function matches(reply) {
    return !!(reply && reply[0] === 0x62 && has(reply, PRGID) && has(reply, CALID));
}

/** 6 numbers (degrees, cylinder 1 to 6), or null: u not a 62 F3 02 reply of 12 bytes, or not finite */
function parse(reply) {
    if (!reply || reply[0] !== 0x62 || reply.length !== 15) return null; // 62 F3 02 + 12 data bytes
    const out = [];
    for (let i = 0; i < 6; i++) {
        const lo = reply[3 + i * 2], hi = reply[3 + i * 2 + 1], v = (hi << 8) | lo, signed = v >= 0x8000 ? v - 0x10000 : v;
        out.push(signed * 0.1);
    }
    return out.every(Number.isFinite) ? out : null;
}

module.exports = { PRGID, CALID, TARGET, SID, CLEAR, DEFINE, DID, matches, parse };
