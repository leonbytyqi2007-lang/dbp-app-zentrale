'use strict';
// Read-only OEM MDrive status. No diagnostic transport, setters or command path.
// Enum mapping as documented in idrive7-apps/apps/car_vitals/main.js (MIT).
const modes=Object.freeze({_4WD_STANDARD:'4WD',_4WD_ALTERNATIV:'4WD Sport',_2WD:'2WD'});
const FRESH_MS=12000;
function modeFromStatus(v){
 if(!v||v.qualifierFunctionAllWheel!=='FUNKTION_VERFUEGBAR_AKTIV')return null;
 return Object.prototype.hasOwnProperty.call(modes,v.statusAllWheelSetup)?modes[v.statusAllWheelSetup]:null;
}
// Report only candidate OEM DSC fields; do not infer OFF or permit actuation.
function dscFields(v){
 if(!v||typeof v!=='object')return [];
 return Object.keys(v).filter(k=>/dsc|stabili[sz]|traction|dynamic.*control/i.test(k)&&/^[a-zA-Z0-9_]{1,80}$/.test(k)).sort().slice(0,8).reduce((out,k)=>{
  const s=v[k];
  if(typeof s==='boolean'||(typeof s==='number'&&Number.isFinite(s))||(typeof s==='string'&&/^[A-Za-z0-9_ -]{1,80}$/.test(s)))out.push(k+': '+String(s));
  return out;
 },[]);
}
class Control{
 constructor(now){this.now=now||Date.now;this.active=false;this.mode=null;this.at=null;this.dsc=[];}
 clear(){this.mode=null;this.at=null;this.dsc=[];}
 setActive(on){if(this.active!==on){this.active=on;this.clear();}}
 receive(v){if(!this.active)return;this.mode=modeFromStatus(v);this.dsc=dscFields(v);this.at=this.now();}
 fresh(){return this.active&&this.at!==null&&this.now()>=this.at&&this.now()-this.at<=FRESH_MS;}
 current(){return this.fresh()?this.mode:null;}
 currentDsc(){return this.fresh()?this.dsc.slice():[];}
}
module.exports={Control,modeFromStatus,dscFields,FRESH_MS};
