'use strict';
/** Pure, read-only recorder display. No recording or playback controls. */
function screenUpdates(view) {
  const valid = view && view.status !== 'unavailable' && Array.isArray(view.clips);
  const clips = valid ? view.clips : [];
  const latest = clips.reduce((best, clip) => !best || clip.createdAt > best.createdAt ? clip : best, null);
  return Object.freeze({
    notice: {text: valid ? 'Verified recorder metadata · Read-only' : 'No verified vehicle data · Read-only'},
    value0: {text: valid ? view.status.toUpperCase() : '--'},
    value1: {text: valid ? String(clips.length) : '--'},
    value2: {text: latest ? latest.durationSeconds + ' sec' : '--'}
  });
}
function applyScreen(screenApp, view) {
  if (!screenApp || typeof screenApp.set !== 'function') throw new TypeError('ScreenApp.set required');
  const updates = screenUpdates(view);
  for (const [name, options] of Object.entries(updates)) screenApp.set(name, options);
  return updates;
}
module.exports = {screenUpdates, applyScreen};
