'use strict';
const assert=require('assert');
const {Control,readMode}=require('../../apps/dbp_xdrive_control/xdrive');
const mode=(q)=>[0x62,0xdb,0x32,0xff,0xf8,0,0,0,0,0,q];
assert.strictEqual(readMode(mode(0xe8)).mode,'RWD');
assert.strictEqual(readMode(mode(0x20)).mode,'AWD');
assert.strictEqual(readMode(mode(0x00)).mode,null);
assert.strictEqual(readMode([0x62,0xdb,0x32]),null);
async function rig(opts){
 let time=1000,writes=0,which=0x20,off=opts||{};
 const c=new Control(async (ecu,sid,d)=>{
  if(sid===0x2e){writes++;assert.strictEqual(ecu,0x29);if(off.refuse)return [0x7f,0x2e,0x22];if(!off.noChange)which=d[2]?0x20:0xe8;return [0x6e,0xdb,0xe1];}
  if(d[0]===0xf1)return [0x62,0xf1,0x50,...(ecu===0x29?(off.unknown?[0x0f,0x99,0x99]:off.g22?[0x0f,0x25,0x10]:[0x0f,0x28,0x50]):off.g22?[0x0f,0x21,0x80]:[0x0f,0x29,0xe0])];
  return mode(which);
 },()=>time);
 const live=()=>{c.signal('speed',0);c.signal('brake',true);c.signal('stage','P');c.signal('rpm',off.g22?0:700);c.signal('condition',off.g22?7:10);};
 c.setActive(true);c.armed=true;live();await c.poll();
 return {c,live,writes:()=>writes,advance:n=>{time+=n;}};
}
(async()=>{
 let r=await rig();assert.strictEqual(r.c.currentMode(),'AWD');await r.c.press(false);assert.strictEqual(r.writes(),0);await r.c.press(false);assert.strictEqual(r.writes(),1);assert.strictEqual(r.c.currentMode(),'RWD');
 r.c.armed=true;r.live();await r.c.press(true);await r.c.press(true);assert.strictEqual(r.writes(),2);assert.strictEqual(r.c.currentMode(),'AWD');
 r=await rig({unknown:true});await r.c.press(false);await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig();await r.c.press(false);r.advance(2000);await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig();await r.c.press(false);r.c.signal('speed',1);await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig();await r.c.press(false);r.c.signal('stageAlt','D');await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig();await r.c.press(false);r.c.signal('brake',false);await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig();await r.c.press(false);r.c.setActive(false);await r.c.press(false);assert.strictEqual(r.writes(),0);
 r=await rig({refuse:true});await r.c.press(false);await r.c.press(false);assert.strictEqual(r.writes(),1);assert.strictEqual(r.c.currentMode(),null);
 r=await rig({noChange:true});await r.c.press(false);await r.c.press(false);assert.strictEqual(r.c.currentMode(),'AWD');assert.ok(r.c.note.includes('nicht bestätigt'));
 r=await rig({g22:true});await r.c.press(true);await r.c.press(true);assert.strictEqual(r.writes(),0);await r.c.press(false);await r.c.press(false);assert.strictEqual(r.writes(),1);
 r=await rig();await r.c.press(false);r.advance(7000);r.live();await r.c.press(false);assert.strictEqual(r.writes(),0);
 console.log('xDrive tests passed: mode/unknown/motion/stale/conflicting signals/hidden/NRC/negative readback/one-way/confirmation timeout');
})().catch(e=>{console.error(e);process.exitCode=1;});
