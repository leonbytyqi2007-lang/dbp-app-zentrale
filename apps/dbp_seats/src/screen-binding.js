'use strict';
/** Pure, read-only mapping from a verified seat session to GPU screen labels. */
function screenUpdates(view) {
  const seats = view && view.status === 'ready' && Array.isArray(view.seats) ? view.seats : [];
  const format = side => {
    const seat = seats.find(s => s.side === side);
    if (!seat) return '--';
    const parts = [];
    if (seat.heating !== null) parts.push('Heizung ' + seat.heating);
    if (seat.ventilation !== null) parts.push('Belüftung ' + seat.ventilation);
    if (seat.memorySlot !== null) parts.push('Speicher ' + seat.memorySlot);
    return parts.join(' · ') || '--';
  };
  return Object.freeze({
    notice: {text: seats.length ? 'Sitzstatus verfügbar · Nur Anzeige' : 'Keine Fahrzeugdaten · Nur Anzeige'},
    value0: {text: format('driver')},
    value1: {text: format('passenger')},
    value2: {text: seats.length ? 'NUR ANZEIGE' : '--'}
  });
}
function applyScreen(screenApp, view) {
  if (!screenApp || typeof screenApp.set !== 'function') throw new TypeError('ScreenApp.set required');
  const updates = screenUpdates(view);
  for (const [name, options] of Object.entries(updates)) screenApp.set(name, options);
  return updates;
}
module.exports = {screenUpdates, applyScreen};
