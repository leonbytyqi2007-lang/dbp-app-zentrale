'use strict';

/** Read-only service overview. Values must be supplied by a verified vehicle source.
 * No invented service intervals, CBS resets or ECU commands.
 */
const KINDS = Object.freeze(['engine-oil', 'brake-fluid', 'front-brakes', 'rear-brakes', 'vehicle-check', 'inspection']);
function normalizeServiceRecords(records, now = Date.now()) {
  if (!Array.isArray(records) || records.length > 32) throw new TypeError('Invalid service record list');
  if (!Number.isFinite(now)) throw new TypeError('Invalid timestamp');
  const seen = new Set();
  return records.map(record => {
    if (!record || !KINDS.includes(record.kind) || seen.has(record.kind)) throw new TypeError('Invalid or duplicate service kind');
    seen.add(record.kind);
    const distanceKm = record.distanceKm === undefined || record.distanceKm === null ? null : record.distanceKm;
    const dueAt = record.dueAt === undefined || record.dueAt === null ? null : record.dueAt;
    if (distanceKm !== null && (!Number.isInteger(distanceKm) || distanceKm < -100000 || distanceKm > 100000)) throw new RangeError('Invalid service distance');
    if (dueAt !== null && (!Number.isFinite(dueAt) || dueAt < 0)) throw new RangeError('Invalid due date');
    if (distanceKm === null && dueAt === null) throw new TypeError('Service record has no verified due information');
    const overdue = (distanceKm !== null && distanceKm <= 0) || (dueAt !== null && dueAt <= now);
    const warning = !overdue && ((distanceKm !== null && distanceKm <= 2000) || (dueAt !== null && dueAt - now <= 30 * 86400000));
    return Object.freeze({ kind: record.kind, distanceKm, dueAt, status: overdue ? 'due' : warning ? 'soon' : 'ok' });
  });
}
function buildServiceView(records, now = Date.now()) {
  const items = normalizeServiceRecords(records, now);
  return Object.freeze({
    title: 'DBPerformance Service',
    source: 'Verified vehicle data required',
    readOnly: true,
    status: items.length ? 'ready' : 'unavailable',
    message: items.length ? 'Service information · read-only' : 'No verified service information available',
    items
  });
}
module.exports = { KINDS, normalizeServiceRecords, buildServiceView };
