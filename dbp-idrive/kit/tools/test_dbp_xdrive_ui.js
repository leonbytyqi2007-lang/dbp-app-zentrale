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
const a={awd(){},rwd(){},arm(){},refresh(){}},theme={bg:'#04060a'};
const v={now:1,page:0,mode:'AWD',active:true,busy:false,armed:true,connected:true,offReason:null,onReason:null,note:'Test',actual:10,requested:15};
UI.draw(cv,G,theme,v,a);assert(targets.includes('xd_awd')&&targets.includes('xd_rwd')&&targets.includes('xd_arm'));
targets.length=0;UI.draw(cv,G,theme,Object.assign({},v,{offReason:'Unbekannt',onReason:'Unbekannt'}),a);assert(!targets.includes('xd_awd')&&!targets.includes('xd_rwd'));
targets.length=0;UI.draw(cv,G,theme,Object.assign({},v,{armed:false,mode:null}),a);assert(targets.includes('xd_refresh')&&!targets.includes('xd_awd')&&!targets.includes('xd_rwd')&&!targets.includes('xd_sport'));
assert(drawn.includes('Unbekannt'));
console.log('DBP look, tabs, touch bounds, mode buttons, unknown-variant and diagnostic screens passed');
