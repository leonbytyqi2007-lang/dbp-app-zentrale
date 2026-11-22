'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {attachHost} = require('../src/rhmi-host');
test('ID7 host shows selected clip and navigates locally without recorder commands',()=>{
 let now=10000;
 const values=new Map(), events={};
 const screen={
   bindHosts:()=>{},
   set:(key,options)=>values.set(key,options.text),
   on:(key,callback)=>{events[key]=callback;}
 };
 const rhmi={openState:()=>{},closeState:()=>{}};
 const host=attachHost(screen,rhmi,{id:1},{clock:()=>now,maxAgeMs:1000});
 host.connect();
 host.accept({sequence:1,receivedAt:now,status:'idle',clips:[
   {id:'older',createdAt:1,durationSeconds:10},
   {id:'newer',createdAt:2,durationSeconds:20}
 ]});
 assert.equal(host.selectedClip().selected.id,'newer');
 assert.match(values.get('notice'),/Aufnahme 1\/2/);
 assert.equal(host.nextClip().selected.id,'older');
 assert.match(values.get('notice'),/Aufnahme 2\/2/);
 assert.equal(host.previousClip().selected.id,'newer');
 assert.equal(host.startRecording,undefined);
 events.closed();
 assert.equal(host.selectedClip().selected,null);
 assert.match(values.get('notice'),/Keine Fahrzeugdaten/);
});
