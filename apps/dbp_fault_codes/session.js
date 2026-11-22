'use strict';

const { mergeDiagnosticResponses, decodeDiagnosticResponse } = require('./diagnostics');

const CATEGORIES = ['stored', 'pending', 'permanent'];
const empty = () => ({ stored: [], pending: [], permanent: [] });

/** Read-only controller for a full multi-service diagnostic scan. */
function createDiagnosticSession() {
  let state = { status: 'idle', categories: empty(), updatedAt: null, error: null };
  const snapshot = () => ({
    ...state,
    categories: Object.fromEntries(CATEGORIES.map(category => [
      category, state.categories[category].map(code => ({ ...code }))
    ]))
  });
  return {
    getState: snapshot,
    start() {
      state = { ...state, status: 'loading', error: null };
      return snapshot();
    },
    receive(responses, timestamp = Date.now()) {
      try {
        if (!Number.isFinite(timestamp) || timestamp < 0) throw new RangeError('Invalid timestamp');
        if (!Array.isArray(responses)) throw new TypeError('Expected diagnostic response list');
        // An empty or partial scan must never be presented as "no faults".
        const received = new Set(responses.map(response => decodeDiagnosticResponse(response).category));
        const missing = CATEGORIES.filter(category => !received.has(category));
        if (missing.length) throw new Error('Incomplete diagnostic scan: missing ' + missing.join(', '));
        const categories = mergeDiagnosticResponses(responses);
        state = { status: 'ready', categories, updatedAt: timestamp, error: null };
      } catch (error) {
        state = { ...state, status: 'error', error: error.message };
      }
      return snapshot();
    },
    fail(error) {
      state = { ...state, status: 'error', error: String(error && error.message || error) };
      return snapshot();
    },
    reset() {
      state = { status: 'idle', categories: empty(), updatedAt: null, error: null };
      return snapshot();
    }
  };
}

/** Renderer-independent display data, preserving DTC status per category. */
function buildDiagnosticSummary(state) {
  if (!state || !['idle', 'loading', 'ready', 'error'].includes(state.status)) {
    throw new TypeError('Invalid diagnostic session');
  }
  const categories = CATEGORIES.map(category => {
    const codes = state.categories[category];
    if (!Array.isArray(codes)) throw new TypeError('Invalid category');
    return {
      category,
      count: codes.length,
      entries: codes.map(item => ({
        code: item.code,
        system: item.system,
        description: item.description || 'Description unavailable',
        manufacturerSpecific: Boolean(item.manufacturerSpecific)
      }))
    };
  });
  return {
    title: 'DBPerformance Fault Codes',
    status: state.status,
    error: state.error,
    updatedAt: state.updatedAt,
    total: categories.reduce((sum, group) => sum + group.count, 0),
    categories
  };
}

module.exports = { createDiagnosticSession, buildDiagnosticSummary };
