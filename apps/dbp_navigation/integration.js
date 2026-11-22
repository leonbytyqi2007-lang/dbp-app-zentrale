'use strict';
// Vehicle-neutral UI settings model for the upstream Maps on cluster app.
// No socket commands or head-unit patches are issued by this module.
const MODES=Object.freeze({
  CLUSTER:'cluster',
  HUD:'hud',
  BOTH:'cluster-hud',
  OFF:'off'
});
const OPTIONS=Object.freeze([
  {id:MODES.CLUSTER,label:'Tacho',experimental:false},
  {id:MODES.HUD,label:'HUD',experimental:true},
  {id:MODES.BOTH,label:'Tacho + HUD',experimental:true},
  {id:MODES.OFF,label:'Aus',experimental:false}
]);
function chooseMode(mode){
  if(!OPTIONS.some(o=>o.id===mode))throw new TypeError('Unsupported display mode');
  return {mode:mode,experimental:mode===MODES.HUD||mode===MODES.BOTH};
}
function status(upstream){
  if(!upstream||upstream.connected!==true)return {connected:false,label:'Nicht verbunden',mode:null};
  const mode=upstream.mode;
  if(!OPTIONS.some(o=>o.id===mode))return {connected:true,label:'Status unbekannt',mode:null};
  return {connected:true,label:'Verbunden',mode:mode};
}
module.exports={MODES,OPTIONS,chooseMode,status};
