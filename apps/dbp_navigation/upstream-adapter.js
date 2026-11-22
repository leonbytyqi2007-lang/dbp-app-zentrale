'use strict';
// DBPerformance wrapper around Robert Nisipeanu's WazeClusterControl.
// No native patching, no new sockets, no assumed support for a particular car.
const {chooseMode,status}=require('./integration');
function read(control){
  if(!control||typeof control.connectedRender!=='function'||typeof control.connectedPatch!=='function'||typeof control.shownOn!=='function')return status(null);
  return status({connected:control.connectedRender()&&control.connectedPatch(),mode:control.shownOn()});
}
function setDisplay(control,mode){
  const choice=chooseMode(mode);
  if(!control||typeof control.canChooseShownOn!=='function'||typeof control.showOn!=='function'||typeof control.shownOn!=='function'||!control.canChooseShownOn()){
    return {accepted:false,reason:'Originalsoftware nicht bereit'};
  }
  if(choice.experimental&&typeof control.hudDisabled==='function'&&control.hudDisabled()){
    return {accepted:false,reason:'HUD durch Originalsoftware deaktiviert'};
  }
  if(control.shownOn()===choice.mode){
    return {accepted:true,unchanged:true,experimental:choice.experimental};
  }
  control.showOn(choice.mode);
  // This confirms only that the request was handed to the upstream control,
  // not that the vehicle or the HUD actually displayed a map.
  return {accepted:true,unchanged:false,experimental:choice.experimental};
}
module.exports={read,setDisplay};
