'use strict';
// Native DBP layout: same canvas, stage, accent, open rows, neutral status panels and frame as DBP Adjustments.
const L=require('./look');
const {W,H,WHITE,DIM,SOFT,GREEN,ORANGE,BLUE}=L;
const TABS=['xDrive','Diagnose'];
const t=(cv,s,x,y,z,c,max,opts)=>L.text(cv,s,x,y,z,c,Object.assign({lit:true,max,bold:true},opts||{}));
const val=(v,fn)=>v==null?'--':fn?fn(v):String(v);
function tile(cv,x,y,w,title,value,color){
 L.tile(cv,x,y,w,79);t(cv,title,x+18,y+27,19,DIM,w-34);
 t(cv,value,x+18,y+59,31,color||WHITE,w-34);
}
function draw(cv,G,theme,v,act){
 L.stage(cv,theme);
 const mode=v.mode,known=mode==='AWD'||mode==='RWD',s=v.now/1000;
 const ready=v.active&&!v.busy;
 if(v.page===1){
  t(cv,'Steuergeräte & Freigabe',40,88,36,WHITE,950);
  const checks=[
   ['DSC',v.dsc||'--'],['Verteilergetriebe',v.lmv||'--'],
   ['Geschwindigkeit',val(v.speed,x=>x.toFixed(1)+' km/h')],
   ['Wählhebel',val(v.stage)],['Parkbremse',v.brake===true?'Angezogen':v.brake===false?'Gelöst':'Unbekannt'],
   ['Motordrehzahl',val(v.rpm,x=>Math.round(x)+' rpm')],['Zündung',val(v.condition,x=>x===7?'Ein · Motor aus':x===10?'Fahrbereit':String(x))],
   ['LMV-Modus',mode||'Unbekannt']
  ];
  checks.forEach((q,i)=>tile(cv,40+(i%4)*385,110+Math.floor(i/4)*94,365,q[0],q[1]));
  t(cv,'2WD-Freigabe: '+(v.offReason||'Bereit'),40,325,27,v.offReason?ORANGE:GREEN,1490);
  t(cv,'AWD-Freigabe: '+(v.onReason||'Bereit'),40,367,27,v.onReason?ORANGE:GREEN,1490);
  t(cv,'Unbekannte Steuergeräte bleiben lesend. Keine DSC- oder VTG-Codierung.',40,411,23,DIM,1500);
  L.button(cv,G,40,448,310,45,'Aktualisieren',ready?act.refresh:null,'xd_refresh',{busy:!ready});
 }else{
  t(cv,'Antriebsmodus',40,88,34,WHITE,610);
  t(cv,known?'LMV meldet: '+mode:'LMV-Modus unbekannt',40,125,23,known?GREEN:DIM,680);
  const armed=ready&&v.armed;
  const items=[
   {k:'xd_awd',a:'AWD',b:v.confirm==='on'?'Erneut bestätigen':'Allrad',lit:true,blit:true,run:armed&&!v.onReason?act.awd:null},
   {k:'xd_rwd',a:'2WD',b:v.confirm==='off'?'Erneut bestätigen':'Hinterrad',lit:true,blit:true,run:armed&&!v.offReason?act.rwd:null}
  ];
  L.rows(cv,items,40,145,650,166,{pos:mode==='RWD'?1:0,show:known?1:0,s,send:null,untold:!known});
  L.button(cv,G,40,322,650,47,v.armed?'Prüfstandmodus beenden':'Prüfstandbetrieb bestätigen',ready?act.arm:null,'xd_arm',{main:!v.armed,busy:!ready});
  L.says(cv,40,405,s,v.busy?'Diagnose läuft …':v.note,v.busy?'busy':v.offReason?'warn':'dim',652);
  t(cv,v.armed?(v.offReason||'Nur im Stillstand umschalten'):'Nur auf geeignetem Prüfstand verwenden',40,443,23,v.armed?SOFT:DIM,650);
  t(cv,'Keine Freigabe für den Strassenbetrieb',40,481,20,DIM,650);
  // Report the LMV mode only; no graphic implies that torque is measured or the mode is verified.
  L.tile(cv,770,104,780,272);
  t(cv,'LMV-Rückmeldung',800,150,25,DIM,720);
  t(cv,known?(mode==='AWD'?'AWD':'2WD'):'--',800,242,76,known?WHITE:DIM,720);
  t(cv,known?(mode==='AWD'?'Allrad':'Hinterrad'):'LMV-Modus unbekannt',800,294,30,known?GREEN:ORANGE,720);
  tile(cv,770,402,380,'Vorderachse · Ist',val(v.actual,x=>x.toFixed(1)+' Nm'),BLUE);
  tile(cv,1170,402,380,'Vorderachse · Soll',val(v.requested,x=>x.toFixed(1)+' Nm'),WHITE);
 }
 G.frame(cv,theme,TABS,v.page,[{text:v.connected?'DIAG':'OFFLINE',color:v.connected?'#3ddc84':'#ffb43a'}]);
 return cv;
}
module.exports={draw,W,H,TABS};
