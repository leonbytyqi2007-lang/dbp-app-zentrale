'use strict';
// DBPerformance xDrive. Protocol evidence: cauliflowermossgrape/idrive7-apps
// issue #28 / #64 and MIT apps/live_adjustments/xdrive.js. No coding, flashing or security access.
const DSC=0x29, LMV=0x19;
const KNOWN={'0F2510':{lmv:['0F2180'],running:false,on:false},
 '0F2850':{lmv:['0F29E0'],running:true,on:true}};
const FRESH=1500, CONFIRM=6000;
const valid=(r,d)=>Array.isArray(r)&&r[0]===0x62&&r[1]===d[0]&&r[2]===d[1];
const index=r=>valid(r,[0xf1,0x50])&&r.length>=6?r.slice(3,6).map(b=>('0'+b.toString(16)).slice(-2)).join('').toUpperCase():null;
const signed=(a,b)=>((a<<8|b)<<16>>16)/4;
function readMode(r){
 if(!valid(r,[0xdb,0x32])||r.length<11)return null;
 const q=(r[9]<<8)|r[10];
 return {mode:q===0xe8?'RWD':q===0x20||q===0x21?'AWD':null,actual:signed(r[3],r[4]),requested:signed(r[7],r[8]),qualifier:q};
}
class Control {
 constructor(exchange,now){this.exchange=exchange;this.now=now||Date.now;this.s={};this.active=false;this.dsc=null;this.lmv=null;this.mode=null;this.modeAt=-Infinity;this.busy=false;this.arm=null;this.note='Diagnose noch nicht verbunden';this.armed=false;}
 signal(k,v){this.s[k]={value:v,at:this.now()};}
 value(k){const fresh=n=>{const s=this.s[n];return s&&this.now()-s.at<=FRESH?s.value:null;};const a=fresh(k);if(k!=='stage'&&k!=='condition')return a;const b=fresh(k+'Alt');return a!==null&&b!==null&&a!==b?null:a!==null?a:b;}
 setActive(on){this.active=on;if(!on){this.armed=false;this.arm=null;this.mode=null;this.modeAt=-Infinity;this.s={};}}
 allowed(on){
  const p=KNOWN[this.dsc];if(!p||!p.lmv.includes(this.lmv))return 'DSC/LMV-Kombination nicht verifiziert';
  if(on&&!p.on)return 'AWD nur nach Zündungswechsel';
  if(!this.active||!this.armed)return 'Prüfstandbetrieb nicht bestätigt';
  if(!this.currentMode())return 'LMV-Modus nicht bestätigt';
  if(this.value('speed')!==0||this.value('stage')!=='P')return 'Stillstand und P nicht bestätigt';
  if(this.value('brake')!==true)return 'Parkbremse nicht bestätigt';
  const rpm=this.value('rpm'), c=this.value('condition');
  if(rpm===null||c===null||rpm<0)return 'Motor/Zündung unbekannt';
  if(p.running? !(c===10&&rpm>=500) : !(c===7&&rpm<50))return p.running?'Motor muss im Stand laufen':'Motor aus, Zündung an';
  return null;
 }
 async read(ecu,d){return this.exchange(ecu,0x22,d);}
 async identify(){this.dsc=null;this.lmv=null;this.dsc=index(await this.read(DSC,[0xf1,0x50]));this.lmv=index(await this.read(LMV,[0xf1,0x50]));}
 async updateMode(){this.mode=null;this.modeAt=-Infinity;this.mode=readMode(await this.read(LMV,[0xdb,0x32]));if(this.mode)this.modeAt=this.now();return this.mode;}
 async poll(){if(!this.active||this.busy)return;this.busy=true;try{if(!this.dsc||!this.lmv)await this.identify();if(this.active){const m=await this.updateMode();if(this.note==='Diagnose noch nicht verbunden'||this.note.indexOf('Diagnosefehler:')===0)this.note=m&&m.mode?'Modus vom Verteilergetriebe gemeldet':'Antriebsmodus nicht eindeutig';}}catch(e){this.mode=null;this.note='Diagnosefehler: '+e.message;}finally{this.busy=false;}}
 armBench(on){this.armed=on===true&&this.active;this.arm=null;this.note=this.armed?'Prüfstandbetrieb bestätigt':'Prüfstandbetrieb aus';}
 currentMode(){return this.active&&this.now()-this.modeAt<4000&&this.mode?this.mode.mode:null;}
 async press(on){
  if(typeof on!=='boolean'||this.busy)return;
  const bad=this.allowed(on);if(bad){this.arm=null;this.note=bad;return;}
  if(!this.arm||this.arm.on!==on||this.now()>this.arm.until){this.arm={on,until:this.now()+CONFIRM};this.note='Erneut drücken zur Bestätigung';return;}
  this.arm=null;this.busy=true;
  try{
   // Re-identify and refresh directly before transmitting; no retry, no fallback to another ECU.
   await this.identify();await this.updateMode();
   const why=this.allowed(on);if(why)throw Error(why);
   if(!this.currentMode())throw Error('Verteilergetriebe meldet keinen eindeutigen Modus');
   if(this.currentMode()===(on?'AWD':'RWD')){this.note='Modus bereits gemeldet';return;}
   const r=await this.exchange(DSC,0x2e,[0xdb,0xe1,on?1:0]);
   if(!Array.isArray(r)||r[0]!==0x6e||r[1]!==0xdb||r[2]!==0xe1)throw Error('DSC hat Umschaltung nicht bestätigt');
   this.mode=null;this.modeAt=-Infinity;
   const m=await this.updateMode();
   this.note=m&&m.mode===(on?'AWD':'RWD')?'Modus vom Verteilergetriebe gemeldet':'DSC akzeptiert; Antriebsmodus nicht bestätigt';
  }catch(e){this.mode=null;this.note=String(e.message||e);}finally{this.busy=false;this.armed=false;}
 }
}
module.exports={Control,readMode,index,KNOWN};
