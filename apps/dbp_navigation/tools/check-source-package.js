'use strict';
// Validates the upstream build output without installing it on a vehicle.
const fs=require('fs');
const path=require('path');
const cp=require('child_process');
const root=path.resolve(process.argv[2]||'dist/dbp-navigation-upstream/apps/robertn_waze_cluster');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'mgu-app.json'),'utf8'));
if(manifest.id!=='robertn_waze_cluster')throw Error('Unexpected upstream app ID');
const archive=path.join(root,manifest.id+'@'+manifest.version+'.src.tgz');
if(!fs.existsSync(archive))throw Error('Missing built source archive: '+archive);
const members=cp.execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).split('\n').filter(Boolean);
const required=['mgu-app.json','package/package.json','package/LICENSE','src/waze_cluster_control.js'];
for(const file of required){
  if(!members.some(m=>m.replace(/^\.\//,'')===file))throw Error('Missing archive member: '+file);
}
const iconMember='package/rhmiData/variantGroups/Common/images/robertn_waze_cluster_icon.png';
if(!members.some(m=>m.replace(/^\.\//,'')===iconMember))throw Error('Missing DBPerformance tile icon in archive');
const expectedIcon=fs.readFileSync(path.resolve('design/assets/dbperformance-logo.png'));
const packedIcon=cp.execFileSync('tar',['-xOzf',archive,iconMember]);
if(!packedIcon.equals(expectedIcon))throw Error('Archived app icon does not match official DBPerformance logo');
const rhmiMember='package/rhmiData/variantGroups/Common/texts/en_GB.json';
if(!members.some(m=>m.replace(/^\.\//,'')===rhmiMember))throw Error('Missing English RHMI texts in archive');
const rhmi=JSON.parse(cp.execFileSync('tar',['-xOzf',archive,rhmiMember],{encoding:'utf8'}));
if(rhmi.SID_WOC_TITLE!=='DBPerformance Navigation')throw Error('Archived app title is not branded');
const uiMember='package/rhmiData/uiDescriptions/ID7/uiDescription.json';
const ui=JSON.parse(cp.execFileSync('tar',['-xOzf',archive,uiMember],{encoding:'utf8'}));
const components=Object.values(ui.containers['1'].components);
for(const [name,value] of [['wocHeadGeneral','DBPerformance · General'],['wocHeadHud','DBPerformance · HUD']]){
  const item=components.find(x=>x.name===name);
  if(!item||item.rows?.[0]?.Text?.value!==value)throw Error('Archived RHMI heading mismatch: '+name);
}
const packageJson=JSON.parse(fs.readFileSync(path.join(root,'package/package.json'),'utf8'));
if(packageJson.name!==manifest.id||packageJson.version!==manifest.version)throw Error('Manifest/package identity mismatch');
console.log('PASS: upstream Navigation source archive '+path.basename(archive)+' ('+members.length+' members)');
