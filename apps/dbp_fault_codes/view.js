'use strict';

/**
 * UI-facing, read-only view model. No ECU transport or clear-fault actions.
 * Adapter can be used by an iDrive renderer after its host API is integrated.
 */
function buildFaultCodesView(state) {
  if (!state || !['idle', 'loading', 'ready', 'error'].includes(state.status)) {
    throw new TypeError('Invalid diagnostic state');
  }
  const codes = Array.isArray(state.codes) ? state.codes : [];
  const groups = new Map();
  for (const item of codes) {
    if (!item || typeof item.code !== 'string' || typeof item.system !== 'string') {
      throw new TypeError('Invalid diagnostic code entry');
    }
    if (!groups.has(item.system)) groups.set(item.system, []);
    groups.get(item.system).push({
      code: item.code,
      label: item.description || 'Description unavailable',
      manufacturerSpecific: Boolean(item.manufacturerSpecific)
    });
  }
  return {
    title: 'DBPerformance Fault Codes',
    status: state.status,
    message: state.status === 'idle' ? 'No scan loaded' :
      state.status === 'loading' ? 'Reading fault codes...' :
      state.status === 'error' ? String(state.error || 'Diagnostic response error') :
      codes.length === 0 ? 'No stored OBD-II codes reported' :
      codes.length + ' stored OBD-II code(s)',
    updatedAt: state.updatedAt ?? null,
    total: codes.length,
    groups: Array.from(groups, ([system, entries]) => ({ system, entries }))
  };
}

module.exports = { buildFaultCodesView };
