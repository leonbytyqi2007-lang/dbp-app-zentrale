'use strict';
// Pure adapter from decoded diagnostics to renderer element updates.
// No I/O, no scan requests, no ECU writes. No fake vehicle data.
const {summarize}=require('./diagnostic-view');
function safeText(value,max) {
  return String(value===undefined||value===null?'':value).replace(/[\x00-\x1F\x7F]/g,' ').slice(0,max);
}
function view(units,selectedAddress,page) {
  page = Number.isInteger(page) && page >= 0 ? page : 0;
  const data=summarize(units);
  const chosen=data.units.find(u=>u.address===selectedAddress)||data.units[0];
  const faultTotal = chosen && Array.isArray(chosen.faults) ? chosen.faults.length : 0;
  const pages = Math.max(1, Math.ceil(faultTotal / 4));
  const currentPage = Math.min(page, pages - 1);
  const visible = chosen ? chosen.faults.slice(currentPage * 4, (currentPage + 1) * 4) : [];
  const position = chosen ? data.units.indexOf(chosen) + 1 : 0;
  const connected=data.units.length>0;
  const obdOnly = connected && data.units.every(u => u.address === 'OBD');
  const result={
    ecuCountValue:{text:connected?String(data.unitCount):'--'},
    faultCountValue:{text:connected?String(data.faultCount):'--'},
    overviewHint:{text:connected?(obdOnly?'OBD-II emissions diagnostics only · not a full BMW ECU scan':'Decoded diagnostic results · read-only'):'Waiting for a verified diagnostic connection. No ECU requests are sent.'},
    ecuTitle:{text:chosen?safeText(chosen.name,65):'NO CONTROL UNIT SELECTED'},
    ecuStatus:{text:chosen?'Address '+safeText(chosen.address,16)+' · '+faultTotal+' fault(s) · ECU '+position+'/'+data.unitCount+' · Page '+(currentPage+1)+'/'+pages:'Diagnostic connection not established'},
    dtcPlaceholder:{text:chosen?(faultTotal?visible.map(f=>safeText(f.code,12)+'  '+safeText(f.status,12)).join('   |   '):(chosen.address === 'OBD' ? 'No stored, pending or permanent OBD-II codes reported' : 'No stored fault codes in selected result')):'--   No scan results available'}
  };
  return result;
}
function apply(screenApp,units,selectedAddress,page) {
  if(!screenApp||typeof screenApp.set!=='function') throw Error('ScreenApp.set required');
  const updates=view(units,selectedAddress,page);
  Object.keys(updates).forEach(name=>screenApp.set(name,updates[name]));
  return updates;
}
module.exports={view,apply};
