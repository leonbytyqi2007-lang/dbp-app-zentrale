'use strict';
const fs=require('fs'),path=require('path');
const someipBuilders=require('oap-sdk/src/someip/someipBuilders');
const {Diag}=require('./diag');
const {createHost}=require('./online-host');
const {Control}=require('./xdrive');
const ID='dbp_xdrive_control',SOURCE=path.join(__dirname,'..'),RENDERER=path.join(SOURCE,'renderer');
const log=(...a)=>console.error('['+ID+']',...a);
let screens, app, diag, control, stopped=false, timer, busy=false;
const proxies={}, subscriptions={};
const definitions=[
 ['de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2','rpm',v=>scale(v.actualValueRPMEngineCrankshaft,0.25)],
 ['de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2','speed',v=>scale(v.speedVehicleCentreOfGravity,1/64)],
 ['de.bmw.infrastructure.VehicleInformation','statusGearboxDrive','stage',v=>({P:'P',R:'R',N:'N',D:'D',1:'P',2:'R',3:'N',4:'D'})[v.statusActualStageDrive]||null],
 ['de.bmw.infrastructure.VehicleInformation','DataPowerTrain2','stageAlt',v=>({P:'P',R:'R',N:'N',3:'P',2:'R',1:'N'})[v.statusGearSelectionDrive]||((typeof v.statusGearSelectionDrive==='number'&&v.statusGearSelectionDrive>=5&&v.statusGearSelectionDrive<=13)||/^_[1-9]$/.test(String(v.statusGearSelectionDrive))?'D':null)],
 ['de.bmw.infrastructure.VehicleCondition','VehicleCondition','condition',v=>condition(v.statusConditionVehicle)],
 ['de.bmw.infrastructure.VehicleCondition','vehicleConditionNoCrc','conditionAlt',v=>condition(v.statusConditionVehicle)]
];
function scale(v,f){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<65535?v*f:null;}
function condition(v){return typeof v==='number'&&[1,2,3,5,7,8,10,12].includes(v)?v:({PRUEFEN_ANALYSE_DIAGNOSE:7,FAHREN:10,WOHNEN:5})[v]||null;}
function visible(){return !stopped&&screens&&screens.st&&!screens.paused;}
async function sample(){
 // One proxy per interface; fresh getter results or fresh notifications only.
 const ifaces=Array.from(new Set(definitions.map(d=>d[0])));
 for(const iface of ifaces){
  if(!visible())return;
  if(!proxies[iface]){
   try{proxies[iface]=await someipBuilders.buildAndInitTypedProxy(iface,'1',{timeoutMs:3000});}
   catch(e){continue;}
  }
  const p=proxies[iface];
  for(const d of definitions.filter(x=>x[0]===iface)){
   const field=d[1],key=d[2],decode=d[3];
   const update=v=>{if(visible()){try{control.signal(key,decode(v));}catch(e){control.signal(key,null);}}};
   if(!p[field])continue;
   if(!subscriptions[key]&&typeof p[field].subscribe==='function'){
    try{await p[field].subscribe(update);subscriptions[key]=true;}catch(e){}
   }
   if(typeof p[field].getValue==='function'){
    try{update(await p[field].getValue());}catch(e){/* notification may still be live */}
   }
  }
 }
}
function allowed(sid,d){
 if(sid===0x22&&d.length===2)return {ok:true};
 if(sid===0x2e&&d.length===3&&d[0]===0xdb&&d[1]===0xe1&&(d[2]===0||d[2]===1)&&visible()&&control.busy&&!control.allowed(d[2]===1))return {ok:true};
 return {ok:false,why:'DBP: request blocked'};
}
async function exchange(ecu,sid,d){
 if(!diag||!visible())throw Error('Diagnose nicht verfügbar');
 if(sid===0x22&&!((ecu===0x29||ecu===0x19)&&d[0]===0xf1&&d[1]===0x50||ecu===0x19&&d[0]===0xdb&&d[1]===0x32))throw Error('Read not allowed');
 if(sid===0x2e){if(ecu!==0x29)throw Error('Target not allowed');await sample();if(!allowed(sid,d).ok)throw Error('Frische Sicherheitsprüfung fehlgeschlagen');}
 if(sid!==0x22&&sid!==0x2e)throw Error('Service not allowed');
 return diag.physical(ecu,sid,d,3000,u=>(u[0]===sid+0x40&&u[1]===d[0]&&u[2]===d[1])||(u[0]===0x7f&&u[1]===sid));
}
control=new Control(exchange);
async function connect(){if(diag)return;const proxy=await someipBuilders.buildAndInitTypedProxy('com.harman.infotainment.systemfunctions.tasu.tasu.InternalTasu','SystemFunctionsInternalTasuInst1',{timeoutMs:10000});const next=new Diag(log,{check:allowed});await next.attach(proxy);diag=next;}
function render(){
 if(!screens)return;
 const m=control.currentMode(),v=control.mode, a=control.value('speed'),rpm=control.value('rpm'),p=control.value('stage');
 screens.set('mode',{text:m||'--',color:m==='RWD'?'#69C9F0':m==='AWD'?'#5bd68a':'#8b9099'});
 screens.set('identity',{text:'DSC '+(control.dsc||'--')+'  |  LMV '+(control.lmv||'--')});
 screens.set('torque',{text:v&&m?('Vorderachse: '+v.actual.toFixed(1)+' Nm   Soll: '+v.requested.toFixed(1)+' Nm'):'Drehmoment: --'});
 screens.set('checks',{text:'Tempo: '+(a===null?'--':a.toFixed(1))+'  |  Motor: '+(rpm===null?'--':Math.round(rpm))+'  |  Wählhebel: '+(p||'--')});
 let why=control.allowed(false);
 screens.set('note',{text:control.busy?'Diagnose läuft …':control.note+' · '+(why||'Prüfstand bereit')});
 screens.set('arm',{sel:control.armed?1:0,disabled:control.busy});
 screens.set('rwd',{sel:-1,disabled:control.busy||!!why});
 screens.set('awd',{sel:-1,disabled:control.busy||!!control.allowed(true)});
}
async function tick(){
 if(!visible()||busy||control.busy)return;
 busy=true;try{await connect();await sample();await control.poll();}catch(e){control.note=String(e.message||e);diag=null;}finally{busy=false;render();}
}
function hidden(){control.setActive(false);render();}
function start(rhmi,hosts){
 app=rhmi;const design=JSON.parse(fs.readFileSync(path.join(RENDERER,'screens.json'),'utf8'));
 const {RenderClient}=require(path.join(RENDERER,'kit/renderd.js'));
 const {ScreenApp}=require(path.join(RENDERER,'screenapp.js'));
 const gpu=new RenderClient(ID,{info:log,warn:log,error:log});
 screens=new ScreenApp(gpu,design,{view:'id7',log:{info:log,warn:log,error:log}});
 screens.bindHosts(hosts,{open:n=>app.openState(n),close:n=>app.closeState(n)});
 screens.on('show',()=>{control.setActive(true);tick();render();});
 screens.on('closed',why=>{hidden();if(why!=='hmi')app.closeState('home').catch(log);});
 screens.on('change',(n,o)=>{
  if(!visible()||busy||control.busy){render();return;}
  if(n==='arm'){control.armed=o.sel===1;control.arm=null;control.note=control.armed?'Nur auf geeignetem Prüfstand verwenden':'Prüfstandbetrieb aus';render();return;}
  if((n==='rwd'||n==='awd')&&o.sel===0)control.press(n==='awd').then(render,log);
  render();
 });
 gpu.connect();timer=setInterval(()=>{if(!visible()){if(control.active)hidden();return;}if(!control.active)control.setActive(true);tick();render();},2500);
 render();
}
createHost({states:['home'],log,onReady:start,onHidden:hidden,onShutdown:()=>{stopped=true;clearInterval(timer);hidden();}});
