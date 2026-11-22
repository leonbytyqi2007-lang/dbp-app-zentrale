'use strict';

/**
 * Pure OBD-II diagnostic trouble code utilities.
 * This module does not communicate with the vehicle or clear faults.
 * BMW manufacturer-specific meanings require a separate verified lookup.
 */
const SYSTEMS = Object.freeze({
  P: 'Powertrain',
  C: 'Chassis',
  B: 'Body',
  U: 'Network'
});

function normalizeDtc(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return /^[PCBU][0-3][0-9A-F]{3}$/.test(code) ? code : null;
}

function decodeDtc(value) {
  const code = normalizeDtc(value);
  if (!code) return null;
  return {
    code,
    system: SYSTEMS[code[0]],
    manufacturerSpecific: code[1] === '1' || code[1] === '3',
    description: null
  };
}

function decodeDtcBytes(high, low) {
  if (![high, low].every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
    return null;
  }
  const letters = ['P', 'C', 'B', 'U'];
  const code = letters[(high >> 6) & 3] +
    ((high >> 4) & 3).toString(16).toUpperCase() +
    (high & 15).toString(16).toUpperCase() +
    ((low >> 4) & 15).toString(16).toUpperCase() +
    (low & 15).toString(16).toUpperCase();
  return decodeDtc(code);
}


/**
 * Decode a complete, already-reassembled SAE J1979 Mode 03 payload.
 * The first byte must be the positive response service 0x43.
 * ISO-TP framing, ECU transport, and BMW proprietary faults are out of scope.
 */
function decodeStoredDtcResponse(payload) {
  if (!Array.isArray(payload) && !(payload instanceof Uint8Array)) {
    throw new TypeError('Expected an array of bytes');
  }
  const bytes = Array.from(payload);
  if (!bytes.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
    throw new RangeError('Invalid byte in DTC response');
  }
  if (bytes[0] !== 0x43) {
    throw new Error('Expected positive Mode 03 response (0x43)');
  }
  if ((bytes.length - 1) % 2 !== 0) {
    throw new Error('Incomplete DTC byte pair');
  }
  const result = [];
  const seen = new Set();
  for (let i = 1; i < bytes.length; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) continue;
    const dtc = decodeDtcBytes(bytes[i], bytes[i + 1]);
    if (!seen.has(dtc.code)) {
      seen.add(dtc.code);
      result.push(dtc);
    }
  }
  return result;
}

module.exports = { normalizeDtc, decodeDtc, decodeDtcBytes, decodeStoredDtcResponse };
