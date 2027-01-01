'use strict';
const mgu=require('./kit/mgu');
const G=require('./kit/gauges');
const {Canvas}=require('./kit/canvas');
const {Diag,replyTo}=require('./kit/diag');
const {Control,readOnlyRequest}=require('./xdrive');
const UI=require('./ui');
mgu.run({start});
async function start(ctx){
 const {ui,settings,log}=ctx;
 let panicked=false,diag=null,initializing=false,loop=null,nextPoll=0;
 const shown=()=>!panicked&&ui.isVisible('MAIN');
 const scope=Object.create(ctx.signals);
 scope.call=(proxy,method,params,timeout)=>{
  const d=Array.from(params.udsData||[]);
  if(method!=='sendTasuRequest'||!shown()||!readOnlyRequest(params.targetAddress,params.serviceID,d))
   return Promise.reject(Error('DBP: nur Steuergeräte-Identifikation erlaubt'));
  return ctx.signals.call(proxy,method,params,timeout);
 };
 async function exchange(ecu,sid,data){
  if(!shown()||!diag||!diag.available||!readOnlyRequest(ecu,sid,data))throw Error('Lesediagnose nicht bereit');
  return diag.physical(ecu,sid,data,2200,replyTo(sid,data),{maxRetries:0,callTimeoutMs:1800,hardTimeoutMs:4000,pendingTimeoutMs:1800});
 }
 const control=new Control(exchange);
 const repaint=()=>{if(loop)loop.kick();};
 async function init(){
  if(initializing||diag||!shown())return;
  initializing=true;
  try{
   diag=await new Diag(scope,log).init();diag.quiet=true;
   diag.on('available',on=>{control.clear();nextPoll=0;repaint();});
  }catch(e){diag=null;nextPoll=Date.now()+10000;}
  finally{initializing=false;repaint();}
 }
 if(ctx.signals.holdPolls)ctx.signals.holdPolls(()=>!shown());
 function sync(){
  control.setActive(shown());
  if(shown()&&!diag&&Date.now()>=nextPoll)init();
 }
 function poll(){
  sync();if(!shown()||!diag||!diag.available||control.busy||Date.now()<nextPoll)return;
  nextPoll=Date.now()+15000;
  control.poll().then(repaint,repaint);
 }
 function refresh(){if(shown()&&!control.busy){control.clear();nextPoll=0;poll();repaint();}}
 const view=()=>({now:Date.now(),dsc:control.dsc,lmv:control.lmv,active:shown(),
   busy:initializing||control.busy,connected:!!(diag&&diag.available)});
 loop=ctx.loop('MAIN',8,async()=>{poll();const cv=ctx.canvas(UI.W,UI.H)||new Canvas(UI.W,UI.H);UI.draw(cv,G,ctx.theme(),view(),{refresh});await ui.image('MAIN_GFX',cv);return 200;});
 if(ctx.hideButton)ctx.hideButton('BTN_REFRESH');
 ui.onClick('BTN_REFRESH',refresh);
 ctx.onTab(repaint);
 ui.onVisible((n,on)=>{if(n==='MAIN'){sync();if(on){nextPoll=0;repaint();}}});
 settings.onChange(repaint);
 ctx.onPanic(on=>{panicked=on;sync();repaint();});
 sync();
}
