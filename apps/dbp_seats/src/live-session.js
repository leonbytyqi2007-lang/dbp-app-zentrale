'use strict';
const { buildSeatView } = require('./seat-model');
/**
 * Receive verified seat snapshots from a future transport adapter.
 * Stale/out-of-order snapshots and data after disconnect are never displayed.
 */
function createSeatSession({maxAgeMs = 5000, clock = () => Date.now()} = {}) {
  if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0) throw new RangeError('Invalid maxAgeMs');
  let connected = false, lastSequence = -1, lastAt = null, view = buildSeatView([]);
  return Object.freeze({
    connect() { connected = true; lastSequence = -1; lastAt = null; view = buildSeatView([]); },
    disconnect() { connected = false; lastSequence = -1; lastAt = null; view = buildSeatView([]); },
    accept({sequence, receivedAt, seats}) {
      if (!connected) return false;
      if (!Number.isSafeInteger(sequence) || sequence < 0 || sequence <= lastSequence ||
          !Number.isFinite(receivedAt) || receivedAt > clock() ||
          clock() - receivedAt > maxAgeMs) return false;
      const next = buildSeatView(seats);
      view = next; lastSequence = sequence; lastAt = receivedAt;
      return true;
    },
    snapshot() {
      if (!connected || lastAt === null || clock() - lastAt > maxAgeMs) return buildSeatView([]);
      return view;
    }
  });
}
module.exports = { createSeatSession };
