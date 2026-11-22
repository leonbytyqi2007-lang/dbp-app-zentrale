'use strict';
const { buildRecorderView } = require('./recorder-model');
/** Only accepts verified, ordered, fresh metadata; never starts recording. */
function createRecorderSession({maxAgeMs = 5000, clock = () => Date.now()} = {}) {
  if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0) throw new RangeError('Invalid maxAgeMs');
  let connected = false, lastSequence = -1, lastAt = null, view = buildRecorderView(null);
  return Object.freeze({
    connect() { connected = true; lastSequence = -1; lastAt = null; view = buildRecorderView(null); },
    disconnect() { connected = false; lastSequence = -1; lastAt = null; view = buildRecorderView(null); },
    accept({sequence, receivedAt, status, clips}) {
      if (!connected) return false;
      if (!Number.isSafeInteger(sequence) || sequence < 0 || sequence <= lastSequence ||
          !Number.isFinite(receivedAt) || receivedAt > clock() ||
          clock() - receivedAt > maxAgeMs) return false;
      const next = buildRecorderView({status, clips});
      view = next; lastSequence = sequence; lastAt = receivedAt;
      return true;
    },
    snapshot() {
      if (!connected || lastAt === null || clock() - lastAt > maxAgeMs) return buildRecorderView(null);
      return view;
    }
  });
}
module.exports = { createRecorderSession };
