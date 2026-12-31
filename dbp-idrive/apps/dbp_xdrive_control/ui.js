'use strict';
// Native DBP layout: same canvas, stage, accent, open rows, neutral status panels and frame as DBP Adjustments.
const L=require('./look');
const {W,H,WHITE,DIM,SOFT,GREEN,ORANGE,BLUE}=L;
const TABS=['xDrive'];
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
 const armed=ready&&v.armed;
 t(cv,'Antriebsmodus',40,83,34,WHITE,1450);
 const items=[
  {k:'xd_awd',a:'4WD',b:v.confirm==='on'?'Erneut bestätigen':'Allrad',lit:true,blit:true,run:armed&&!v.onReason?act.awd:null},
  {k:'xd_rwd',a:'2WD',b:v.confirm==='off'?'Erneut bestätigen':'Hinterrad',lit:true,blit:true,run:armed&&!v.offReason?act.rwd:null},
  {k:'xd_sport',a:'4WD Sport',b:'Nicht unterstützt',lit:true,blit:true,run:null}
 ];
 L.rows(cv,items,40,105,900,225,{pos:mode==='RWD'?1:0,show:known?1:0,s,send:null,untold:!known});
 L.tile(cv,980,105,570,225);
 t(cv,'Aktiver Modus',1005,148,24,DIM,520);
 t(cv,known?(mode==='AWD'?'4WD':'2WD'):'Unbekannt',1005,220,48,known?GREEN:ORANGE,520);
 t(cv,'LMV-Rückmeldung',1005,274,23,DIM,520);
 L.button(cv,G,40,348,900,48,v.armed?'Prüfstandmodus beenden':'Prüfstandbetrieb bestätigen',ready?act.arm:null,'xd_arm',{main:!v.armed,busy:!ready});
 L.button(cv,G,980,348,570,48,'Aktualisieren',ready?act.refresh:null,'xd_refresh',{busy:!ready});
 t(cv,v.busy?'Diagnose läuft …':v.offReason||v.onReason||v.note||'Nur im Stillstand umschalten',40,438,23,v.offReason||v.onReason?ORANGE:DIM,1500);
 t(cv,'Nur auf geeignetem Prüfstand · Keine Freigabe für den Strassenbetrieb',40,480,20,DIM,1500);
 G.frame(cv,theme,TABS,0,[{text:v.connected?'DIAG':'OFFLINE',color:v.connected?'#3ddc84':'#ffb43a'}]);
 return cv;
}
module.exports={draw,W,H,TABS};
