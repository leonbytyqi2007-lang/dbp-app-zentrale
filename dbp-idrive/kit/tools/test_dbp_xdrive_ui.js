'use strict';
const assert=require('assert'),Module=require('module'),path=require('path');
const real=Module._load;
const appDir=path.resolve(__dirname,'../../apps/dbp_xdrive_control');
Module._load=function(name,parent,isMain){
 if(parent&&parent.filename.startsWith(appDir)){
  if(name==='./pics')return {points:{}};
  if(name==='./kit/i18n')return {t:s=>s};
 }
 return real.apply(this,arguments);
};
const UI=require('../../apps/dbp_xdrive_control/ui');Module._load=real;
const drawn=[],targets=[];
const cv={w:1600,h:520,clear(){},fillRect(){},roundRect(){},line(){},polyline(){},circle(){},arc(){},textWidth(s,z){return String(s).length*z*0.5;},text(s){drawn.push(s);},target(x,y,w,h,fn,key){targets.push(key);assert(x>=0&&y>=0&&x+w<=1600&&y+h<=520);}};
const G={frame(c,t,tabs,sel){assert.deepStrictEqual(tabs,['xDrive']);assert.strictEqual(sel,0);}};
const theme={bg:'#04060a'};
for(const mode of ['4WD','4WD Sport','2WD',null]){
 drawn.length=0;targets.length=0;
 UI.draw(cv,G,theme,{now:1,mode});
 assert.strictEqual(targets.length,0);
 ['4WD','4WD Sport','2WD','Umschalten im originalen M xDrive-Menü'].forEach(s=>assert(drawn.includes(s),s));
 assert(drawn.includes(mode?'Aktiver Modus laut BMW':'BMW-Fahrmodus nicht bestätigt'));
}
console.log('Single read-only page and unconfirmed status passed');

drawn.length=0;targets.length=0;
UI.draw(cv,G,theme,{now:1,mode:'4WD',dscFields:['statusDsc: OFF']});
assert.strictEqual(targets.length,0);
assert(drawn.includes('DSC: Rohsignal (nicht verifiziert)'));
assert(drawn.includes('statusDsc: OFF'));
console.log('Unverified DSC display remains read-only');
