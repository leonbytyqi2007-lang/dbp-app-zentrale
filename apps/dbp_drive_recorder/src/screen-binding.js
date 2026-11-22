'use strict';
/** Pure, read-only recorder display. No recording or playback controls. */
const STATUS_LABELS = Object.freeze({idle:'BEREIT', recording:'AUFNAHME', error:'FEHLER'});
function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  return minutes + ':' + String(seconds % 60).padStart(2, '0') + ' min';
}
function screenUpdates(view) {
  const valid = view && view.status !== 'unavailable' && Array.isArray(view.clips);
  const clips = valid ? view.clips : [];
  const latest = clips.reduce((best, clip) => !best || clip.createdAt > best.createdAt ? clip : best, null);
  return Object.freeze({
    notice: {text: valid ? 'Aufnahmeinformationen · Nur Anzeige' : 'Keine Fahrzeugdaten · Nur Anzeige'},
    value0: {text: valid ? (STATUS_LABELS[view.status] || 'UNBEKANNT') : '--'},
    value1: {text: valid ? String(clips.length) : '--'},
    value2: {text: latest ? formatDuration(latest.durationSeconds) : '--'}
  });
}
function applyScreen(screenApp, view) {
  if (!screenApp || typeof screenApp.set !== 'function') throw new TypeError('ScreenApp.set required');
  const updates = screenUpdates(view);
  for (const [name, options] of Object.entries(updates)) screenApp.set(name, options);
  return updates;
}
module.exports = {screenUpdates, applyScreen};
