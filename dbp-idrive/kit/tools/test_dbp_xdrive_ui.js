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
const a={refresh(){}},theme={bg:'#04060a'};
const v={now:1,active:true,busy:false,connected:true,dsc:'0F1234',lmv:'0F5678'};
UI.draw(cv,G,theme,v,a);assert.deepStrictEqual(targets,['xd_refresh']);
['4WD','4WD Sport','2WD','0F1234','0F5678','Nur Lesediagnose · Fahrmoduswechsel gesperrt'].forEach(s=>assert(drawn.includes(s),s));
targets.length=0;drawn.length=0;UI.draw(cv,G,theme,Object.assign({},v,{busy:true,dsc:null,lmv:null}),a);
assert.strictEqual(targets.length,0);assert(drawn.includes('Keine Antwort'));
console.log('Single page, disabled mode rows, identifiers, and touch bounds passed');
