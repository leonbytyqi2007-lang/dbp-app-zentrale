'use strict';
/**
 * Read-only Drive Recorder status and clip metadata model.
 * A verified source must supply status and clips. No camera access, capture,
 * deletion, export or other vehicle commands are implemented here.
 */
const STATES = Object.freeze(['idle', 'recording', 'unavailable', 'error']);
function buildRecorderView(snapshot) {
  if (snapshot == null) return Object.freeze({
    title: 'DBPerformance Drive Recorder', status: 'unavailable',
    message: 'No verified recorder information available',
    readOnly: true, clips: Object.freeze([])
  });
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) ||
      !STATES.includes(snapshot.status) || !Array.isArray(snapshot.clips) ||
      snapshot.clips.length > 100) throw new TypeError('Invalid recorder snapshot');
  const ids = new Set();
  const clips = snapshot.clips.map(clip => {
    if (!clip || typeof clip !== 'object' || Array.isArray(clip) ||
        typeof clip.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(clip.id) ||
        ids.has(clip.id)) throw new TypeError('Invalid or duplicate clip ID');
    ids.add(clip.id);
    if (!Number.isSafeInteger(clip.createdAt) || clip.createdAt < 0 ||
        !Number.isInteger(clip.durationSeconds) || clip.durationSeconds < 1 ||
        clip.durationSeconds > 3600) throw new RangeError('Invalid clip metadata');
    return Object.freeze({ id: clip.id, createdAt: clip.createdAt, durationSeconds: clip.durationSeconds });
  });
  return Object.freeze({
    title: 'DBPerformance Drive Recorder',
    status: snapshot.status,
    message: snapshot.status === 'unavailable' ? 'Recorder data unavailable' : 'Verified recorder status · read-only',
    readOnly: true,
    clips: Object.freeze(clips)
  });
}
module.exports = { STATES, buildRecorderView };
