'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {attachHost} = require('../src/rhmi-host');
test('ID7 host binds one read-only state and discards disconnected data',async()=>{
 let now=10000;const values=new Map(),events={},opened=[];
 const screen={bindHosts:(states,nav)=>{assert.deepEqual(Object.keys(states),['seats']);screen.nav=nav;},set:(name,o)=>values.set(name,o.text),on:(name,cb)=>events[name]=cb};
 const rhmi={openState:n=>opened.push(n),closeState:n=>opened.push('close:'+n)};
 const host=attachHost(screen,rhmi,{id:3000},{clock:()=>now,maxAgeMs:1000});
 assert.equal(values.get('value0'),'--');
 await screen.nav.open('seats');assert.deepEqual(opened,['seats']);
 await assert.rejects(screen.nav.open('unknown'),/Unknown/);
 host.connect();assert.equal(host.accept({sequence:1,receivedAt:now,seats:[{side:'driver',heating:2}]}),true);
 assert.equal(values.get('value0'),'Heat 2');assert.equal(host.accept({sequence:1,receivedAt:now,seats:[]}),false);
 now+=1001;events.show();assert.equal(values.get('value0'),'--');
 host.disconnect();assert.equal(values.get('value0'),'--');
 assert.equal(events.change,undefined);
});
