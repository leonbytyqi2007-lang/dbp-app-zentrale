'use strict';
const assert=require('assert');
const EventEmitter=require('events');
const {createController}=require('../src/controller');
const {bindRenderer}=require('../src/renderer-binding');
const {udsUnit}=require('../src/diagnostic-view');
const design=require('../renderer/screens.json');
const names=['ecuPrev','ecuNext','pagePrev','pageNext'];
for(const name of names){
 const c=design.screens[1].components.find(c=>c.name===name);
 assert(c && c.gpu==='teleSeg' && c.opts.sel===-1);
 assert(c.x>=0 && c.y>=0 && c.x+c.w<=2880 && c.y+c.h<=960);
}
const events=new EventEmitter(), updates={};
events.set=(name,value)=>{updates[name]=value;};
const controller=createController(events);
const a=udsUnit(0x12,[0x59,0x02,0xFF,0x12,0x34,0x56,0x09],'Engine');
const b=udsUnit(0x13,[0x59,0x02,0xFF,1,2,3,1,1,2,4,2,1,2,5,3,1,2,6,4,1,2,7,5],'Gearbox');
controller.updateResults([a,b]);
bindRenderer(events,controller);
events.emit('change','ecuNext',{sel:0});
assert.strictEqual(updates.ecuTitle.text,'Gearbox');
events.emit('change','pageNext',{sel:0});
assert(updates.dtcPlaceholder.text.includes('010207'));
events.emit('change','pagePrev',{sel:0});
events.emit('change','ecuPrev',{sel:0});
assert.strictEqual(updates.ecuTitle.text,'Engine');
assert.strictEqual(updates.ecuPrev.sel,-1);
const before=controller.state();
for(const [name,opts] of [['ecuNext',{sel:1}],['pageNext',{sel:-1}],['clearFaults',{sel:0}],['ecuNext',{sel:'0'}]])
 events.emit('change',name,opts);
assert.deepStrictEqual(controller.state(),before);
console.log('PASS: Fault Codes renderer touches navigate read-only results');
