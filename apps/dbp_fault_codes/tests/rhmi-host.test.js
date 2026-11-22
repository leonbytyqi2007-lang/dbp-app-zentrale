'use strict';
const assert=require('assert');
const EventEmitter=require('events');
const {attachHost}=require('../src/rhmi-host');
const {udsUnit}=require('../src/diagnostic-view');
const screen=new EventEmitter(), values={},calls=[];
screen.set=(name,opts)=>{values[name]=opts;};
screen.bindHosts=(hosts,nav)=>{calls.push('bind');screen.nav=nav;};
const rhmi={openState:name=>{calls.push('open:'+name);return Promise.resolve();},closeState:name=>{calls.push('close:'+name);return Promise.resolve();}};
const host=attachHost(screen,rhmi,{overview:{},details:{}});
assert.strictEqual(values.ecuCountValue.text,'--');
assert.deepStrictEqual(host.states,['overview','details']);
const a=udsUnit(0x12,[0x59,0x02,0xFF,1,2,3,1],'Engine');
const b=udsUnit(0x13,[0x59,0x02,0xFF,1,2,4,1],'Transmission');
host.updateResults([a,b]);
screen.emit('show','details');
screen.emit('change','ecuNext',{sel:0});
assert.strictEqual(values.ecuTitle.text,'Transmission');
assert.strictEqual(host.state().ecuIndex,1);
assert.strictEqual(values.ecuNext.sel,-1);
Promise.all([screen.nav.open('details'),screen.nav.close('details')]).then(()=>{
 assert(calls.includes('open:details') && calls.includes('close:details'));
 return assert.rejects(screen.nav.open('clearFaults'));
}).then(()=>{
 assert.throws(()=>attachHost(screen,rhmi,{overview:{}}),/Missing/);
 console.log('PASS: read-only Fault Codes renderer/RHMI host adapter (mocked)');
}).catch(e=>{console.error(e);process.exitCode=1;});
