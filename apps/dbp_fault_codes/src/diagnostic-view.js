'use strict';
// Pure presentation model. Never initiates diagnostic requests.
const {parseReportByStatus}=require('./uds-dtc');
const {parseMode03}=require('./dtc');
function hexByte(n){return '0x'+n.toString(16).toUpperCase().padStart(2,'0');}
function udsUnit(address,reply,label) {
  if(!Number.isInteger(address)||address<0||address>255) throw Error('Invalid ECU address');
  const data=parseReportByStatus(reply);
  return {address:hexByte(address),name:label||('ECU '+hexByte(address)),availableStatusMask:data.availableStatusMask,
    faults:data.records.map(r=>({code:r.code,status:hexByte(r.status),description:'Description not available',source:'UDS'}))};
}
function obdEngine(reply) {
  return {address:'OBD',name:'Engine / emissions (OBD-II)',
    faults:parseMode03(reply).map(code=>({code,status:'Stored',description:'Description not available',source:'OBD-II'}))};
}
function summarize(units) {
  if(!Array.isArray(units)) throw Error('Expected units array');
  return {unitCount:units.length,faultCount:units.reduce((n,u)=>n+u.faults.length,0),units:units};
}
module.exports={udsUnit,obdEngine,summarize};
