'use strict';
const L=require('./look');
const {W,H,WHITE,DIM,ORANGE}=L;
const TABS=['xDrive'];
const MODES=['4WD','4WD Sport','2WD'];
const t=(cv,s,x,y,z,c,max)=>L.text(cv,s,x,y,z,c,{lit:true,max,bold:true});
function draw(cv,G,theme,v){
 L.stage(cv,theme);
 t(cv,'Antriebsmodus',40,83,34,WHITE,1450);
 const pos=MODES.indexOf(v.mode);
 const items=MODES.map((a,i)=>({k:'xd_'+i,a,lit:true,run:null}));
 L.rows(cv,items,40,105,1520,225,{pos:pos<0?0:pos,show:pos<0?0:1,s:v.now/1000,send:null,untold:pos<0});
 t(cv,pos<0?'BMW-Fahrmodus nicht bestätigt':'Aktiver Modus laut BMW',40,365,23,pos<0?ORANGE:DIM,1450);
 t(cv,'Umschalten im originalen M xDrive-Menü',40,395,22,DIM,1450);
 const raw=Array.isArray(v.dscFields)?v.dscFields:[];
 t(cv,'DSC: '+(raw.length?'Rohsignal (nicht verifiziert)':'kein bestätigtes Statussignal'),40,425,22,ORANGE,1450);
 raw.slice(0,2).forEach((s,i)=>t(cv,s,40,452+i*25,18,DIM,1450));
 G.frame(cv,theme,TABS,0,[{text:pos>=0?'LIVE':v.connecting?'…':'–',color:pos>=0?'#3ddc84':'#ffb43a'}]);
 return cv;
}
module.exports={draw,W,H,TABS};
