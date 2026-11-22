'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {attachHost} = require('../src/rhmi-host');
test('recorder host updates verified metadata and never exposes recording actions',async()=>{
 let now=10000;const values=new Map(),events={};let nav;
 const screen={bindHosts:(states,handlers)=>{assert.deepEqual(Object.keys(states),['recorder']);nav=handlers;},set:(name,o)=>values.set(name,o.text),on:(name,cb)=>events[name]=cb};
 const rhmi={openState:()=>{},closeState:()=>{}};
 const host=attachHost(screen,rhmi,{id:3000},{clock:()=>now,maxAgeMs:1000});
 assert.equal(values.get('value1'),'--');
 host.connect();assert.equal(host.accept({sequence:1,receivedAt:now,status:'idle',clips:[{id:'clip',createdAt:1,durationSeconds:30}]}),true);
 assert.equal(values.get('value1'),'1');assert.equal(values.get('value2'),'0:30 min');
 await assert.rejects(nav.close('other'),/Unknown/);
 events.closed('hmi');assert.equal(values.get('value1'),'--');
 assert.equal(host.accept({sequence:2,receivedAt:now,status:'recording',clips:[]}),false);
 host.disconnect();assert.equal(values.get('value1'),'--');
 assert.equal(events.change,undefined);
 assert.equal(host.startRecording,undefined);
});
