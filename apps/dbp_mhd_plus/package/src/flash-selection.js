'use strict';
/**
 * Connects externally verified ECU metadata to an offline map catalog.
 * No discovery, OBD transport, flashing or auto-selection is performed here.
 * Callers must explicitly supply trusted metadata from an authorized source.
 */
const {createFlashWorkflow} = require('./flash-workflow');
const {createMapCatalog} = require('./map-catalog');
function createFlashSelection() {
  const workflow = createFlashWorkflow();
  const catalog = createMapCatalog();
  function state() {
    const current = workflow.snapshot();
    const available = current.ecu ? catalog.forEcu(current.ecu.id) : [];
    return Object.freeze({
      workflow: current,
      maps: available,
      selectedMap: current.map ? available.filter(function(m) {return m.id === current.map.id;})[0] || null : null
    });
  }
  return Object.freeze({
    state: state,
    identifyEcu: function(info) {
      // Identification is supplied by caller, never guessed from a bridge connection.
      workflow.identifyEcu(info);
      catalog.clear(); // metadata from a previous ECU must never survive an ECU change
      return state();
    },
    loadMaps: function(entries) {
      if (!workflow.snapshot().ecu) throw new Error('ECU identification required');
      const ecuId = workflow.snapshot().ecu.id;
      // Reject foreign-ECU entries rather than silently displaying an unverified mix.
      if (!Array.isArray(entries) || entries.some(function(e) {return !e || e.ecuId !== ecuId;}))
        throw new TypeError('Catalog must contain only identified ECU entries');
      catalog.load(entries);
      // Replacing catalog invalidates previously selected map and all safety checks.
      workflow.identifyEcu({id:ecuId});
      return state();
    },
    selectMap: function(id) {
      const ecu = workflow.snapshot().ecu;
      if (!ecu) throw new Error('ECU identification required');
      const map = catalog.select(ecu.id, id);
      workflow.chooseMap(map);
      return state();
    },
    updateChecks: function(checks) {
      workflow.updateChecks(checks);
      return state();
    },
    reset: function() {catalog.clear();workflow.reset();return state();}
  });
}
module.exports = {createFlashSelection:createFlashSelection};
