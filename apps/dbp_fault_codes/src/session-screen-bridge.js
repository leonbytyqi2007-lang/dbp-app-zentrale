'use strict';
/**
 * Bridge the SAE OBD-II three-service scan into the existing read-only
 * iDrive renderer controller. This is an emissions OBD result, NOT a
 * manufacturer-wide BMW ECU scan.
 */
const { buildDiagnosticSummary } = require('../session');

function sessionToUnits(state) {
  const summary = buildDiagnosticSummary(state);
  if (summary.status !== 'ready') {
    throw new Error('Only a completed diagnostic scan can be displayed');
  }
  return [{
    address: 'OBD',
    name: 'Engine / emissions (OBD-II)',
    faults: summary.categories.flatMap(group => group.entries.map(entry => ({
      code: entry.code,
      status: group.category === 'stored' ? 'Stored' :
        group.category === 'pending' ? 'Pending' : 'Permanent',
      description: entry.description,
      source: 'OBD-II'
    })))
  }];
}

function applySessionToController(controller, state) {
  if (!controller || typeof controller.updateResults !== 'function') {
    throw new TypeError('Fault Codes controller required');
  }
  // Never overwrite the last good display with an incomplete or failed scan.
  const units = sessionToUnits(state);
  return controller.updateResults(units);
}

module.exports = { sessionToUnits, applySessionToController };
