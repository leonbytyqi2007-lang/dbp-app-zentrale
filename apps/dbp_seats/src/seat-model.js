'use strict';
/**
 * BMW iDrive 7 seat status presentation boundary.
 * Never issue seat movement, heating, ventilation or memory commands.
 * Values originate from an injected, verified source, not guessed defaults.
 */
const SIDES = Object.freeze(['driver', 'passenger']);
const LEVELS = Object.freeze([0, 1, 2, 3]);
function validateSeat(seat) {
  if (!seat || typeof seat !== 'object' || Array.isArray(seat)) throw new TypeError('Invalid seat record');
  if (!SIDES.includes(seat.side)) throw new TypeError('Unsupported seat side');
  for (const field of ['heating', 'ventilation']) {
    if (seat[field] !== undefined && seat[field] !== null && !LEVELS.includes(seat[field]))
      throw new RangeError('Invalid ' + field + ' level');
  }
  if (seat.memorySlot !== undefined && seat.memorySlot !== null &&
      ![1, 2].includes(seat.memorySlot)) throw new RangeError('Invalid memory slot');
  if (!['heating', 'ventilation', 'memorySlot'].some(k => seat[k] !== undefined && seat[k] !== null))
    throw new TypeError('No verified seat data');
  return Object.freeze({
    side: seat.side,
    heating: seat.heating ?? null,
    ventilation: seat.ventilation ?? null,
    memorySlot: seat.memorySlot ?? null
  });
}
function buildSeatView(records) {
  if (!Array.isArray(records) || records.length > 2) throw new TypeError('Invalid seat snapshot');
  const sides = new Set();
  const seats = records.map(record => {
    const seat = validateSeat(record);
    if (sides.has(seat.side)) throw new TypeError('Duplicate seat side');
    sides.add(seat.side);
    return seat;
  });
  return Object.freeze({
    title: 'DBPerformance Seats',
    status: seats.length ? 'ready' : 'unavailable',
    message: seats.length ? 'Verified seat status · read-only' : 'No verified seat status available',
    readOnly: true,
    seats: Object.freeze(seats)
  });
}
module.exports = { SIDES, buildSeatView };
