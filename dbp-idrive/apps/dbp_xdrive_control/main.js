'use strict';
const mgu=require('./kit/mgu');
const G=require('./kit/gauges');
const {Canvas}=require('./kit/canvas');
const {Control}=require('./xdrive');
const UI=require('./ui');
const MDRIVE='de.bmw.infotainment.misc.MDrive';
mgu.run({start});
async function start(ctx){
 const {ui,settings,log}=ctx;
 let panicked=false,sub=null,initializing=false,loop=null,nextTry=0;
 const control=new Control();
 const shown=()=>!panicked&&ui.isVisible('MAIN');
 const repaint=()=>{if(loop)loop.kick();};
 async function init(){
  if(initializing||sub||!shown()||Date.now()<nextTry)return;
  initializing=true;
  try{
   sub=await ctx.signals.watch(MDRIVE,'1',{statusMSystem:v=>{
    if(shown()){control.receive(v);repaint();}
   }},log,{pollMs:3000});
   if(sub&&sub.error){if(sub.shutdown)await sub.shutdown();sub=null;control.clear();nextTry=Date.now()+10000;}
  }catch(e){sub=null;control.clear();nextTry=Date.now()+10000;}
  finally{initializing=false;repaint();}
 }
 if(ctx.signals.holdPolls)ctx.signals.holdPolls(()=>!shown());
 function sync(){control.setActive(shown());if(shown()&&!sub)init();if(sub&&!sub.available)control.clear();}
 function view(){return {now:Date.now(),mode:control.current(),dscFields:control.currentDsc(),connecting:initializing,connected:!!(sub&&sub.available)};}
 loop=ctx.loop('MAIN',8,async()=>{sync();const cv=ctx.canvas(UI.W,UI.H)||new Canvas(UI.W,UI.H);UI.draw(cv,G,ctx.theme(),view());await ui.image('MAIN_GFX',cv);return 200;});
 ctx.onTab(repaint);
 ui.onVisible((n,on)=>{if(n==='MAIN'){sync();if(on)repaint();}});
 settings.onChange(repaint);
 ctx.onPanic(on=>{panicked=on;sync();repaint();});
 sync();
}
