'use strict';
/**
 * UI-only MHD flashing workflow. Never opens a diagnostic transport or sends
 * programming requests. A future authorized adapter must implement the actual
 * ECU operation separately, after explicit safety/compatibility review.
 * Node 8 compatible.
 */
const STEPS = Object.freeze(['ecu', 'map', 'safety', 'flash']);
function createFlashWorkflow() {
  let ecu = null, map = null, checks = null;
  function snapshot() {
    const missing = [];
    if (!ecu) missing.push('ECU nicht identifiziert');
    if (!map) missing.push('Keine Flash-Map gewählt');
    if (!checks || !checks.voltageOk) missing.push('Batteriespannung nicht bestätigt');
    if (!checks || !checks.ignitionOk) missing.push('Zündung nicht bestätigt');
    if (!checks || !checks.compatibilityOk) missing.push('Kompatibilität nicht bestätigt');
    // No supported programming adapter exists in this build.
    missing.push('Autorisierter MHD-Flash-Transport fehlt');
    return Object.freeze({
      step: !ecu ? 'ecu' : !map ? 'map' : !checks ? 'safety' : 'flash',
      ecu: ecu, map: map,
      checks: checks ? Object.freeze(Object.assign({}, checks)) : null,
      blockers: Object.freeze(missing),
      canFlash: false,
      progress: null,
      status: 'GESPERRT'
    });
  }
  return Object.freeze({
    identifyEcu: function(info) {
      if (!info || typeof info !== 'object' || Array.isArray(info) ||
          typeof info.id !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(info.id))
        throw new TypeError('Invalid ECU identification');
      ecu = Object.freeze({id: info.id});
      map = null; checks = null;
      return snapshot();
    },
    chooseMap: function(info) {
      if (!ecu) throw new Error('ECU identification required');
      if (!info || typeof info !== 'object' || Array.isArray(info) ||
          typeof info.id !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(info.id) ||
          info.ecuId !== ecu.id) throw new TypeError('Invalid or incompatible map metadata');
      map = Object.freeze({id: info.id, ecuId: info.ecuId});
      checks = null;
      return snapshot();
    },
    updateChecks: function(info) {
      if (!map) throw new Error('Map selection required');
      if (!info || typeof info !== 'object' || Array.isArray(info) ||
          ['voltageOk','ignitionOk','compatibilityOk'].some(function(k){return typeof info[k] !== 'boolean';}))
        throw new TypeError('Invalid safety checks');
      checks = Object.freeze({voltageOk:info.voltageOk,ignitionOk:info.ignitionOk,compatibilityOk:info.compatibilityOk});
      return snapshot();
    },
    snapshot: snapshot,
    reset: function() { ecu = null; map = null; checks = null; return snapshot(); }
  });
}
module.exports = {STEPS: STEPS, createFlashWorkflow: createFlashWorkflow};
