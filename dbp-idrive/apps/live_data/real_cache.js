'use strict';
// Historical demo scans must never enter the real-data runtime.
function units(saved) {
    return saved && !saved.demo && Array.isArray(saved.units) ? saved.units : [];
}
function scan(saved, index) {
    return saved && !saved.demo && saved.index === index ? saved : null;
}
module.exports = { units, scan };
