'use strict';
// Thin integration with Robert Nisipeanu's original WazeClusterControl.
// The upstream control must be supplied by the real OAP runtime; this module
// does not patch a head unit, open sockets, or simulate vehicle availability.
const {chooseMode,status}=require('./integration');
function read(control){
  if(!control||typeof control.connectedRender!=='function'||typeof control.connectedPatch!=='function'||typeof control.shownOn!=='function')return status(null);
  return status({connected:control.connectedRender()&&control.connectedPatch(),mode:control.shownOn()});
}
function setDisplay(control,mode){
  const choice=chooseMode(mode);
  if(!control||typeof control.canChooseShownOn!=='function'||typeof control.showOn!=='function'||!control.canChooseShownOn()){
    return {accepted:false,reason:'Originalsoftware nicht bereit'};
  }
  control.showOn(choice.mode);
  return {accepted:true,experimental:choice.experimental};
}
module.exports={read,setDisplay};
