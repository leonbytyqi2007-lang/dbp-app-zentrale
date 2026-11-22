'use strict';
// Read-only ISO 14229 UDS ReadDTCInformation (0x19), positive response 0x59.
// Supported subfunction 0x02: reportDTCByStatusMask.
// Payload layout: 59 02 availabilityMask [DTC high, mid, low, status]...
// BMW-specific fault text and mappings require vehicle-specific databases.
function parseReportByStatus(bytes) {
  if (!Array.isArray(bytes) || bytes.length < 3 || bytes[0] !== 0x59 || bytes[1] !== 0x02)
    throw Error('Not a positive UDS 0x19/0x02 response');
  if (bytes.length > 4099) throw Error('Too many UDS DTC records');
  if (!bytes.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) throw Error('Invalid UDS response byte');
  if ((bytes.length - 3) % 4 !== 0) throw Error('Truncated UDS DTC records');
  const availableStatusMask = bytes[2], records = [];
  for (let i=3;i<bytes.length;i+=4) {
    const raw = bytes.slice(i,i+3).map(n => {
      if (!Number.isInteger(n) || n<0 || n>255) throw Error('Invalid DTC byte');
      return n.toString(16).toUpperCase().padStart(2,'0');
    }).join('');
    const status = bytes[i+3];
    if (!Number.isInteger(status)||status<0||status>255) throw Error('Invalid status');
    records.push({ code: raw, status });
  }
  return { availableStatusMask, records };
}
module.exports = { parseReportByStatus };
