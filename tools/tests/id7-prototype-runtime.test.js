'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createPrototypeRuntime}=require('../id7-prototype-runtime');
for(const [appId,state] of [['dbp_seats','seats'],['dbp_drive_recorder','recorder']]){
 test(appId+' startup uses ID7 host, read-only adapter and disconnect lifecycle',()=>{
  let options,screen,adapter,exposed,connected=0,disconnected=0,closed=0;
  class GPU {connect(){connected++}close(){disconnected++}}
  class Screen {constructor(gpu,design,opts){screen=this;assert.equal(opts.view,'id7');assert.equal(design.screens[0].name,state);this.events={}}on(n,cb){this.events[n]=cb}}
  const rhmi={closeState:()=>{closed++;return Promise.resolve()}};
  const host={id:1};
  createPrototypeRuntime({appId,packageRoot:path.join(__dirname,'../../apps',appId),createHost:o=>(options=o),RenderClient:GPU,ScreenApp:Screen,onAdapter:a=>{exposed=a},attachHost:(s,r,h)=>{assert.equal(h,host);adapter={disconnect:()=>{disconnected++}};return adapter}});
  assert.deepEqual(options.states,[state]);
  options.onReady(rhmi,{[state]:host});assert.equal(connected,1);assert.equal(exposed,adapter);
  assert.throws(()=>options.onReady(rhmi,{[state]:host}),/already initialized/);
  screen.events.closed('hmi');assert.equal(closed,0);
  options.onHidden();assert.equal(disconnected,1);
  options.onShutdown();assert.equal(disconnected,3);
  options.onShutdown();assert.equal(disconnected,3);
  options.onReady(rhmi,{[state]:host});assert.equal(connected,1);
 });
}
test('rejects unrecognized apps and missing SDK dependencies',()=>{
 assert.throws(()=>createPrototypeRuntime({appId:'unknown'}),/Unknown/);
 assert.throws(()=>createPrototypeRuntime({appId:'dbp_seats'}),/required/);
});

test('host never connects transport without verified external owner',()=>{
 let options, connected=false;
 class GPU {connect(){connected=true}}
 class Screen {on(){} }
 createPrototypeRuntime({appId:'dbp_seats',packageRoot:path.join(__dirname,'../../apps/dbp_seats'),createHost:o=>(options=o),RenderClient:GPU,ScreenApp:Screen,attachHost:()=>({connect(){throw Error('should not auto-connect')},disconnect(){}})});
 options.onReady({closeState:()=>Promise.resolve()},{seats:{}});
 assert.equal(connected,true);
});

test('startup failure closes renderer and disconnects read-only adapter',()=>{
 let options, closed=0, disconnected=0;
 class GPU {connect(){throw Error('renderer unavailable')} close(){closed++}}
 class Screen {on(){}}
 createPrototypeRuntime({appId:'dbp_seats',packageRoot:path.join(__dirname,'../../apps/dbp_seats'),
   createHost:o=>(options=o),RenderClient:GPU,ScreenApp:Screen,
   attachHost:()=>({disconnect(){disconnected++}})});
 assert.throws(()=>options.onReady({closeState:()=>Promise.resolve()},{seats:{}}),/renderer unavailable/);
 assert.equal(closed,1);assert.equal(disconnected,1);
 options.onShutdown();
 assert.equal(closed,1);assert.equal(disconnected,1);
});
test('invalid transport owner callback rejected before SDK host is created',()=>{
 assert.throws(()=>createPrototypeRuntime({appId:'dbp_seats',
   packageRoot:path.join(__dirname,'../../apps/dbp_seats'),createHost:()=>{throw Error('should not create')},
   RenderClient:class {},ScreenApp:class {},attachHost:()=>{},onAdapter:true}),/onAdapter callback required/);
});
