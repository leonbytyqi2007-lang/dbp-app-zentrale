'use strict';
// DBPerformance OEM+ presentation only. No vehicle status is fabricated.
const {OPTIONS}=require('./integration');
const {read}=require('./upstream-adapter');
const THEME=Object.freeze({
  background:'#050607',panel:'#14171B',panelRaised:'#1D2228',
  primary:'#E2E5E9',secondary:'#A5AAB2',divider:'#9EA4AD',
  mBlue:'#54A9DE',mNavy:'#193B81',mRed:'#C43C4B'
});
function viewModel(control){
  const connection=read(control);
  const ready=Boolean(control&&typeof control.canChooseShownOn==='function'&&control.canChooseShownOn());
  const hudDisabled=Boolean(control&&typeof control.hudDisabled==='function'&&control.hudDisabled());
  return {
    brand:'DBPerformance',title:'Navigation',subtitle:'Maps on cluster',
    attribution:'Kartenübertragung: Robert Nisipeanu',
    logoReady:false,theme:THEME,connection,
    options:OPTIONS.map(option=>({
      id:option.id,label:option.label,experimental:option.experimental,
      selected:connection.connected&&connection.mode===option.id,
      enabled:ready&&!(hudDisabled&&(option.id==='hud'||option.id==='both'))
    })),
    notice:!connection.connected?'Originalsoftware nicht verbunden':hudDisabled?'HUD derzeit nicht verfügbar':null
  };
}
module.exports={THEME,viewModel};
