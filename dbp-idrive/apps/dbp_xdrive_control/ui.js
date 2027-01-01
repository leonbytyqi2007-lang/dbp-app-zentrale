'use strict';
const L=require('./look');
const {W,H,WHITE,DIM,GREEN,ORANGE}=L;
const TABS=['xDrive'];
const t=(cv,s,x,y,z,c,max)=>L.text(cv,s,x,y,z,c,{lit:true,max,bold:true});
function draw(cv,G,theme,v,act){
 L.stage(cv,theme);
 t(cv,'Antriebsmodus',40,83,34,WHITE,900);
 const items=['4WD','4WD Sport','2WD'].map((a,i)=>({k:'xd_'+i,a,lit:true,run:null}));
 L.rows(cv,items,40,105,900,300,{pos:0,show:0,s:v.now/1000,send:null,untold:true});
 L.tile(cv,980,105,570,245);
 t(cv,'Steuergeräte-Identifikation',1005,145,25,WHITE,520);
 t(cv,'DSC',1005,198,23,DIM,520);
 t(cv,v.dsc||'Keine Antwort',1005,236,33,v.dsc?GREEN:DIM,520);
 t(cv,'LMV / Verteilergetriebe',1005,278,23,DIM,520);
 t(cv,v.lmv||'Keine Antwort',1005,316,33,v.lmv?GREEN:DIM,520);
 const ready=v.active&&!v.busy;
 L.button(cv,G,980,364,570,48,'Aktualisieren',ready?act.refresh:null,'xd_refresh',{busy:!ready});
 t(cv,v.busy?'Steuergeräte werden gelesen …':(v.dsc&&v.lmv?'Kennungen erfasst – Foto speichern':'Auf Steuergeräte-Antwort warten'),40,443,23,DIM,1500);
 t(cv,'Nur Lesediagnose · Fahrmoduswechsel gesperrt',40,480,22,ORANGE,1500);
 G.frame(cv,theme,TABS,0,[{text:v.connected?'DIAG':'OFFLINE',color:v.connected?'#3ddc84':'#ffb43a'}]);
 return cv;
}
module.exports={draw,W,H,TABS};
