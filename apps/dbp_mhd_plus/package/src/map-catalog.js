'use strict';
/**
 * Offline metadata catalog only. No map binaries, downloads, diagnostic writes
 * or claims that a tune is compatible with a real ECU.
 */
const ID = /^[A-Za-z0-9_.-]{1,64}$/;
function validateEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
      !ID.test(entry.id || '') || !ID.test(entry.ecuId || '') ||
      typeof entry.label !== 'string' || !entry.label.trim() ||
      entry.label.length > 80 || entry.label.indexOf('\u0000') >= 0)
    throw new TypeError('Invalid map catalog metadata');
  return Object.freeze({id: entry.id, ecuId: entry.ecuId, label: entry.label.trim()});
}
function createMapCatalog() {
  let entries = [];
  return Object.freeze({
    load: function(list) {
      if (!Array.isArray(list) || list.length > 64) throw new TypeError('Invalid map catalog');
      const next = list.map(validateEntry);
      const seen = Object.create(null);
      next.forEach(function(e) {
        const key = e.ecuId + ':' + e.id;
        if (seen[key]) throw new TypeError('Duplicate map catalog entry');
        seen[key] = true;
      });
      entries = next;
      return entries.length;
    },
    forEcu: function(ecuId) {
      if (typeof ecuId !== 'string' || !ID.test(ecuId)) return Object.freeze([]);
      return Object.freeze(entries.filter(function(e) { return e.ecuId === ecuId; }).slice());
    },
    select: function(ecuId, mapId) {
      const matches = this.forEcu(ecuId).filter(function(e) { return e.id === mapId; });
      if (matches.length !== 1) throw new Error('Map not present in catalog for ECU');
      return matches[0];
    },
    clear: function() { entries = []; }
  });
}
module.exports = {createMapCatalog: createMapCatalog, validateEntry: validateEntry};
