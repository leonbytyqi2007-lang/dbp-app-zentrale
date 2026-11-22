'use strict';

/**
 * Read-only UI model for both stored-code scans and multi-service sessions.
 * Does not connect to a vehicle or perform any clearing operation.
 */
const STATUS = ['idle', 'loading', 'ready', 'error'];
const TYPES = ['stored', 'pending', 'permanent'];
const LABELS = { stored: 'Stored', pending: 'Pending', permanent: 'Permanent' };

function validCode(item) {
  if (!item || typeof item.code !== 'string' || typeof item.system !== 'string') {
    throw new TypeError('Invalid diagnostic code entry');
  }
  return {
    code: item.code,
    label: item.description || 'Description unavailable',
    manufacturerSpecific: Boolean(item.manufacturerSpecific)
  };
}

function bySystem(codes) {
  const groups = new Map();
  for (const item of codes) {
    const entry = validCode(item);
    if (!groups.has(item.system)) groups.set(item.system, []);
    groups.get(item.system).push(entry);
  }
  return Array.from(groups, ([system, entries]) => ({ system, entries }));
}

function buildFaultCodesView(state) {
  if (!state || !STATUS.includes(state.status)) {
    throw new TypeError('Invalid diagnostic state');
  }
  const isSession = state.categories !== undefined;
  let categories;
  if (isSession) {
    if (!state.categories || typeof state.categories !== 'object') {
      throw new TypeError('Invalid diagnostic categories');
    }
    categories = TYPES.map(type => {
      const codes = state.categories[type];
      if (!Array.isArray(codes)) throw new TypeError('Invalid diagnostic category: ' + type);
      return { type, title: LABELS[type], total: codes.length, groups: bySystem(codes) };
    });
  } else {
    const codes = Array.isArray(state.codes) ? state.codes : [];
    categories = [{ type: 'stored', title: 'Stored', total: codes.length, groups: bySystem(codes) }];
  }
  const total = categories.reduce((n, category) => n + category.total, 0);
  const message = state.status === 'idle' ? 'No scan loaded' :
    state.status === 'loading' ? 'Reading fault codes...' :
    state.status === 'error' ? String(state.error || 'Diagnostic response error') :
    total === 0 ? (isSession ? 'No OBD-II codes reported' : 'No stored OBD-II codes reported') :
    total + (isSession ? ' OBD-II code(s)' : ' stored OBD-II code(s)');
  return {
    title: 'DBPerformance Fault Codes',
    status: state.status,
    message,
    updatedAt: state.updatedAt ?? null,
    total,
    // Backwards compatibility: the original single-category stored-code view.
    groups: categories[0].groups,
    categories
  };
}

module.exports = { buildFaultCodesView };
