'use strict';
/* Offline-only diagnostic reply intake. The caller supplies already received bytes;
 * this module never sends a diagnostic command or opens a vehicle connection. */
const {udsUnit,obdEngine}=require('./diagnostic-view');
const MAX_BYTES=4096, MAX_UNITS=64;
function bytes(value) {
  if (!Array.isArray(value) && !Buffer.isBuffer(value) && !(value instanceof Uint8Array))
    throw Error('Diagnostic reply must be byte array');
  if (value.length > MAX_BYTES) throw Error('Diagnostic reply too large');
  const out=Array.from(value);
  if (!out.every(n=>Number.isInteger(n)&&n>=0&&n<=255)) throw Error('Invalid diagnostic byte');
  return out;
}
function decodeReports(reports) {
  if (!Array.isArray(reports) || reports.length>MAX_UNITS) throw Error('Invalid diagnostic report collection');
  const seen=new Set();
  return reports.map(report=>{
    if (!report || typeof report!=='object' || Array.isArray(report)) throw Error('Invalid report');
    if (report.kind!=='UDS_19_02' && report.kind!=='OBD_03') throw Error('Unsupported diagnostic response type');
    const address=report.kind==='OBD_03'?'OBD':report.address;
    if (report.kind==='UDS_19_02' && (!Number.isInteger(address) || address<0 || address>255)) throw Error('Invalid ECU address');
    if (seen.has(String(address))) throw Error('Duplicate ECU address');
    seen.add(String(address));
    const reply=bytes(report.reply);
    if (report.kind==='OBD_03') return obdEngine(reply);
    if (report.label!==undefined && (typeof report.label!=='string'||report.label.length>80)) throw Error('Invalid ECU label');
    return udsUnit(report.address,reply,report.label);
  });
}
module.exports={decodeReports};
