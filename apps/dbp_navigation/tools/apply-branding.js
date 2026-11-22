'use strict';
// Cosmetic DBPerformance branding of a disposable upstream source checkout.
// Preserve upstream app ID, services, patches, copyright and license files.
// Usage: node apps/dbp_navigation/tools/apply-branding.js <upstream checkout>
const fs=require('fs');
const path=require('path');
const root=path.resolve(process.argv[2]||'dist/dbp-navigation-upstream');
const app=path.join(root,'apps/robertn_waze_cluster');
const dir=path.join(app,'locales');
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json'));
let changed=0;
for(const file of files){
  const full=path.join(dir,file);
  const data=JSON.parse(fs.readFileSync(full,'utf8'));
  if(!data.words||!Object.prototype.hasOwnProperty.call(data.words,'Maps on cluster'))throw Error('Missing upstream title translation: '+file);
  data.words['Maps on cluster']='DBPerformance Navigation';
  fs.writeFileSync(full,JSON.stringify(data,null,2)+'\n');
  changed++;
}
if(!changed)throw Error('No locales to brand');
const pkgPath=path.join(app,'package/package.json');
const pkg=JSON.parse(fs.readFileSync(pkgPath,'utf8'));
if(pkg.name!=='robertn_waze_cluster')throw Error('Unexpected upstream package');
pkg.description='DBPerformance Navigation — Maps on cluster by Robert Nisipeanu. Original map services and attribution retained.';
fs.writeFileSync(pkgPath,JSON.stringify(pkg,null,2)+'\n');
const genPath=path.join(app,'tools/gen_locales.js');
let gen=fs.readFileSync(genPath,'utf8');
const oldTitle="SID_WOC_TITLE: 'Maps on cluster'";
if(!gen.includes(oldTitle))throw Error('Upstream RHMI title generator changed');
gen=gen.replace(oldTitle,"SID_WOC_TITLE: 'DBPerformance Navigation'");
fs.writeFileSync(genPath,gen);
const logoPath=path.resolve('design/assets/dbperformance-logo.png');
const logo=fs.readFileSync(logoPath);
if(logo.length<1000||!logo.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Official DBPerformance logo is not a valid PNG');
const width=logo.readUInt32BE(16),height=logo.readUInt32BE(20);
if(width<128||height<128||width>2048||height>2048)throw Error('Logo dimensions outside expected bounds');
const iconPath=path.join(app,'package/rhmiData/variantGroups/Common/images/robertn_waze_cluster_icon.png');
if(!fs.existsSync(iconPath))throw Error('Upstream app icon missing');
fs.copyFileSync(logoPath,iconPath);
// Add a small, vehicle-neutral DBPerformance heading to the existing RHMI page.
// Preserve all original controls, labels, states, and native map services.
const pagePath=path.join(app,'src/robertn_waze_cluster.js');
let page=fs.readFileSync(pagePath,'utf8');
const generalHeading="[HEAD_GENERAL_NAME, t('General')]";
if(!page.includes(generalHeading))throw Error('Upstream main page heading changed');
page=page.replace(generalHeading,"[HEAD_GENERAL_NAME, 'DBPerformance · ' + t('General')]");
const hudHeading="[HEAD_HUD_NAME, t('HUD')]";
if(!page.includes(hudHeading))throw Error('Upstream HUD heading changed');
page=page.replace(hudHeading,"[HEAD_HUD_NAME, 'DBPerformance · ' + t('HUD')]");
fs.writeFileSync(pagePath,page);
// Brand the initial RHMI page description too, before dynamic labels arrive.
// BMW ID7 owns the LT_State_Wide layout, fonts and theme; don't fake unsupported styling.
const uiPath=path.join(app,'package/rhmiData/uiDescriptions/ID7/uiDescription.json');
const ui=JSON.parse(fs.readFileSync(uiPath,'utf8'));
const components=ui.containers?.['1']?.components;
if(!components)throw Error('Upstream ID7 RHMI main state changed');
for(const [name,label] of [['wocHeadGeneral','DBPerformance · General'],['wocHeadHud','DBPerformance · HUD']]){
  const item=Object.values(components).find(x=>x.name===name);
  if(!item||item.type!=='label'||!item.rows?.[0]?.Text)throw Error('Missing RHMI heading '+name);
  item.rows[0].Text.value=label;
}
fs.writeFileSync(uiPath,JSON.stringify(ui,null,2)+'\\n');
console.log('Branded '+changed+' locale titles. Original upstream app ID and native services unchanged.');
