'use strict';
/** Pure, read-only mapping from a verified seat session to GPU screen labels. */
function screenUpdates(view) {
  const seats = view && view.status === 'ready' && Array.isArray(view.seats) ? view.seats : [];
  const format = side => {
    const seat = seats.find(s => s.side === side);
    if (!seat) return '--';
    const parts = [];
    if (seat.heating !== null) parts.push('Heat ' + seat.heating);
    if (seat.ventilation !== null) parts.push('Vent ' + seat.ventilation);
    if (seat.memorySlot !== null) parts.push('Memory ' + seat.memorySlot);
    return parts.join(' · ') || '--';
  };
  return Object.freeze({
    notice: {text: seats.length ? 'Verified seat status · Read-only' : 'No verified vehicle data · Read-only'},
    value0: {text: format('driver')},
    value1: {text: format('passenger')},
    value2: {text: seats.length ? 'READ ONLY' : '--'}
  });
}
function applyScreen(screenApp, view) {
  if (!screenApp || typeof screenApp.set !== 'function') throw new TypeError('ScreenApp.set required');
  const updates = screenUpdates(view);
  for (const [name, options] of Object.entries(updates)) screenApp.set(name, options);
  return updates;
}
module.exports = {screenUpdates, applyScreen};
