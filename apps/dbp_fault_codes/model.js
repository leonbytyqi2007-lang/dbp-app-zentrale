'use strict';

/**
 * Read-only diagnostic state model for the DBPerformance Fault Codes UI.
 * The caller supplies complete, already-reassembled OBD-II responses.
 * No vehicle transport, ECU commands or DTC clearing is performed here.
 */
const { decodeStoredDtcResponse } = require('./dtc');

function createFaultCodesModel() {
  let state = { status: 'idle', codes: [], error: null, updatedAt: null };
  const snapshot = () => ({
    status: state.status,
    codes: state.codes.map(code => ({ ...code })),
    error: state.error,
    updatedAt: state.updatedAt
  });
  return {
    getState: snapshot,
    setLoading() {
      state = { ...state, status: 'loading', error: null };
      return snapshot();
    },
    receiveStoredResponse(bytes, timestamp = Date.now()) {
      try {
        if (!Number.isFinite(timestamp) || timestamp < 0) throw new Error('Invalid timestamp');
        const codes = decodeStoredDtcResponse(bytes);
        state = { status: 'ready', codes, error: null, updatedAt: timestamp };
      } catch (error) {
        state = { ...state, status: 'error', error: error.message };
      }
      return snapshot();
    },
    reset() {
      state = { status: 'idle', codes: [], error: null, updatedAt: null };
      return snapshot();
    }
  };
}

module.exports = { createFaultCodesModel };
