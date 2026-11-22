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

module.exports = { normalizeDtc, decodeDtc, decodeDtcBytes };
