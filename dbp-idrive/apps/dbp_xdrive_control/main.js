'use strict';
const mgu=require('./kit/mgu');
const G=require('./kit/gauges');
const {Canvas}=require('./kit/canvas');
const {Diag,replyTo}=require('./kit/diag');
const {Control}=require('./xdrive');
const UI=require('./ui');
const CDS='de.bmw.infotainment.vehicle.CDS';
const VEH='de.bmw.infotainment.vehicle.Vehicle2';
const INFO='de.bmw.infrastructure.VehicleInformation';
const COND='de.bmw.infrastructure.VehicleCondition';
const scale=(v,k)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<65535?v*k:null;
const stage=v=>({P:'P',R:'R',N:'N',D:'D',1:'P',2:'R',3:'N',4:'D'})[v]||null;
const selection=v=>({P:'P',R:'R',N:'N',3:'P',2:'R',1:'N'})[v]||((typeof v==='number'&&v>=5&&v<=13)||/^_[1-9]$/.test(String(v))?'D':null);
const condition=v=>typeof v==='number'&&[1,2,3,5,7,8,10,12].includes(v)?v:({PRUEFEN_ANALYSE_DIAGNOSE:7,FAHREN:10,WOHNEN:5})[v]||null;
const brake=v=>v===2||v==='HANDBREMSE_ANGEZOGEN'?true:v===1||v==='HANDBREMSE_GELOEST'?false:null;
const reads=[
 [CDS,'statusEngineSpeed2','rpm',v=>scale(v.actualValueRPMEngineCrankshaft,0.25)],
 [CDS,'statusHandBrake','brake',v=>brake(v.statusContactHandBrake)],
 [VEH,'statusCarSpeed2','speed',v=>scale(v.speedVehicleCentreOfGravity,1/64)],
 [INFO,'statusGearboxDrive','stage',v=>stage(v.statusActualStageDrive)],
 [INFO,'DataPowerTrain2','stageAlt',v=>selection(v.statusGearSelectionDrive)],
 [COND,'VehicleCondition','condition',v=>condition(v.statusConditionVehicle)],
 [COND,'vehicleConditionNoCrc','conditionAlt',v=>condition(v.statusConditionVehicle)]
];
mgu.run({start});
async function start(ctx){
 const {ui,settings,log}=ctx;
 let page=0,panicked=false,diag=null,initializing=false,loop=null,nextPoll=0,watchers=[];
 const shown=()=>!panicked&&ui.isVisible('MAIN');
 const writeSafe=on=>shown()&&page===0&&control.active&&control.busy&&!control.allowed(on)&&control.currentMode()!==null;
 const scope=Object.create(ctx.signals);
 // Restrict the transport itself, not only the UI. No write retries, sessions, programming, coding or resets.
 scope.call=(proxy,method,params,timeout)=>{
  const d=Array.from(params.udsData||[]),id=params.targetAddress,sid=params.serviceID;
  if(method!=='sendTasuRequest'||!shown())return Promise.reject(Error('Diagnose nicht aktiv'));
  const read=sid===0x22&&d.length===2&&(((id===0x29||id===0x19)&&d[0]===0xf1&&d[1]===0x50)||(id===0x19&&d[0]===0xdb&&d[1]===0x32));
  const write=sid===0x2e&&id===0x29&&d.length===3&&d[0]===0xdb&&d[1]===0xe1&&(d[2]===0||d[2]===1)&&writeSafe(d[2]===1);
  if(!read&&!write)return Promise.reject(Error('DBP Sicherheitsprüfung: Anfrage gesperrt'));
  return ctx.signals.call(proxy,method,params,timeout);
 };
 async function exchange(ecu,sid,data){
  if(!shown()||!diag||!diag.available)throw Error('Diagnoseverbindung nicht bereit');
  if(sid===0x2e&&!writeSafe(data[2]===1))throw Error('Sicherheitsprüfung fehlgeschlagen');
  return diag.physical(ecu,sid,data,2200,replyTo(sid,data),{maxRetries:0,callTimeoutMs:1800,hardTimeoutMs:4000,pendingTimeoutMs:1800});
 }
 const control=new Control(exchange);
 const repaint=()=>{if(loop)loop.kick();};
 async function init(){
  if(initializing||diag||!shown())return;initializing=true;
  try{
   const groups=Array.from(new Set(reads.map(r=>r[0])));
   for(const iface of groups){
    const handlers={};
    reads.filter(r=>r[0]===iface).forEach(r=>{handlers[r[1]]=v=>{if(shown()){let x=null;try{x=r[3](v);}catch(e){}control.signal(r[2],x);}};});
    watchers.push(await ctx.signals.watch(iface,'1',handlers,log,{pollMs:400}));
   }
   diag=await new Diag(scope,log).init();diag.quiet=true;
   diag.on('available',on=>{if(!on){control.armBench(false);control.mode=null;control.modeAt=-Infinity;control.note='Diagnose getrennt';}nextPoll=0;repaint();});
  }catch(e){control.note='Diagnoseverbindung: '+String(e.message||e);watchers.forEach(w=>{if(w&&w.shutdown)w.shutdown();});watchers=[];}
  finally{initializing=false;repaint();}
 }
 if(ctx.signals.holdPolls)ctx.signals.holdPolls(()=>!shown());
 function sync(){
  if(shown()){if(!control.active){control.setActive(true);control.note='Diagnose noch nicht verbunden';nextPoll=0;}if(!diag)init();}
  else if(control.active)control.setActive(false);
 }
 function poll(){
  sync();if(!shown()||!diag||!diag.available||control.busy)return;
  if(Date.now()<nextPoll)return;nextPoll=Date.now()+3000;
  control.poll().then(repaint,e=>{control.note=String(e.message||e);repaint();});
 }
 function go(i){if(i!==0&&i!==1)return;if(page!==i){control.armBench(false);page=i;}repaint();}
 function arm(){if(shown()&&page===0&&!control.busy){control.armBench(!control.armed);repaint();}}
 function press(on){if(shown()&&page===0&&control.armed&&!control.busy){control.press(on).then(repaint,e=>{control.note=String(e.message||e);repaint();});repaint();}}
 function refresh(){if(shown()&&!control.busy){control.dsc=null;control.lmv=null;nextPoll=0;poll();repaint();}}
 const acts={arm,awd:()=>press(true),rwd:()=>press(false),refresh};
 const view=()=>{
  const m=control.mode,mode=control.currentMode(),fresh=m&&Date.now()-control.modeAt<4000;
  return {now:Date.now(),page,mode,dsc:control.dsc,lmv:control.lmv,actual:fresh?m.actual:null,requested:fresh?m.requested:null,
   speed:control.value('speed'),rpm:control.value('rpm'),stage:control.value('stage'),condition:control.value('condition'),brake:control.value('brake'),
   active:control.active&&shown(),busy:initializing||control.busy,connected:!!(diag&&diag.available),
   armed:control.armed,confirm:control.arm&&Date.now()<=control.arm.until?(control.arm.on?'on':'off'):null,
   offReason:control.allowed(false),onReason:control.allowed(true),note:control.note,colour:settings.get('carColour')};
 };
 loop=ctx.loop('MAIN',8,async()=>{poll();const cv=ctx.canvas(UI.W,UI.H)||new Canvas(UI.W,UI.H);UI.draw(cv,G,ctx.theme(),view(),acts);await ui.image('MAIN_GFX',cv);return 200;});
 ['BTN_ARM','BTN_AWD','BTN_RWD','BTN_REFRESH'].forEach(n=>ctx.hideButton&&ctx.hideButton(n));
 ui.onClick('BTN_ARM',arm);ui.onClick('BTN_AWD',acts.awd);ui.onClick('BTN_RWD',acts.rwd);ui.onClick('BTN_REFRESH',refresh);
 ui.onClick('BTN_PAGE',()=>go(1-page));ctx.onTab(go);
 ui.onVisible((n,on)=>{if(n==='MAIN'){sync();if(on)repaint();}});
 settings.onChange(repaint);
 ctx.onPanic(on=>{panicked=on;sync();repaint();});
 sync();
}
