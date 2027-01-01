'use strict';
// Read-only OEM MDrive status. No diagnostic transport, setters or command path.
// Enum mapping as documented in idrive7-apps/apps/car_vitals/main.js (MIT).
const modes=Object.freeze({_4WD_STANDARD:'4WD',_4WD_ALTERNATIV:'4WD Sport',_2WD:'2WD'});
const FRESH_MS=12000;
function modeFromStatus(v){
 if(!v||v.qualifierFunctionAllWheel!=='FUNKTION_VERFUEGBAR_AKTIV')return null;
 return Object.prototype.hasOwnProperty.call(modes,v.statusAllWheelSetup)?modes[v.statusAllWheelSetup]:null;
}
class Control{
 constructor(now){this.now=now||Date.now;this.active=false;this.mode=null;this.at=null;}
 clear(){this.mode=null;this.at=null;}
 setActive(on){if(this.active!==on){this.active=on;this.clear();}}
 receive(v){if(!this.active)return;this.mode=modeFromStatus(v);this.at=this.now();}
 current(){return this.active&&this.at!==null&&this.now()>=this.at&&this.now()-this.at<=FRESH_MS?this.mode:null;}
}
module.exports={Control,modeFromStatus,FRESH_MS};
