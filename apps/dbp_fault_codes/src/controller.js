'use strict';
/* Read-only fault-memory UI navigation. Never performs ECU requests. */
const {apply} = require('./screen-model');
function createController(screenApp) {
  let units = [], ecuIndex = 0, page = 0;
  function selected() { return units[ecuIndex]; }
  function render() { return apply(screenApp, units, selected() && selected().address, page); }
  function updateResults(next) {
    if (!Array.isArray(next)) throw Error('Expected decoded ECU results');
    // Validate a complete snapshot before replacing the visible results.
    if (next.length > 64 || !next.every(u => u && typeof u === 'object' &&
        typeof u.address === 'string' && u.address.length <= 16 &&
        typeof u.name === 'string' && u.name.length <= 80 &&
        Array.isArray(u.faults) && u.faults.length <= 1024 &&
        u.faults.every(f => f && typeof f.code === 'string' &&
          typeof f.status === 'string'))) throw Error('Invalid decoded ECU snapshot');
    units = next.map(u => Object.assign({},u,{faults:u.faults.map(f => Object.assign({},f))})); ecuIndex = 0; page = 0;
    return render();
  }
  function navigate(action) {
    if (typeof action !== 'string') return false;
    if (action === 'nextEcu' || action === 'prevEcu') {
      if (!units.length) return false;
      const step = action === 'nextEcu' ? 1 : -1;
      ecuIndex = (ecuIndex + step + units.length) % units.length;
      page = 0; render(); return true;
    }
    if (action === 'nextPage' || action === 'prevPage') {
      if (!units.length || !Array.isArray(selected().faults)) return false;
      const pages = Math.max(1, Math.ceil(selected().faults.length / 4));
      const next = page + (action === 'nextPage' ? 1 : -1);
      if (next < 0 || next >= pages) return false;
      page = next; render(); return true;
    }
    return false;
  }
  return {updateResults, navigate, render, state: () => ({ecuIndex,page,ecuCount:units.length})};
}
module.exports = {createController};
