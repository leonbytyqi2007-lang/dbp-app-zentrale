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
const packageJson=JSON.parse(fs.readFileSync(path.join(root,'package/package.json'),'utf8'));
if(packageJson.name!==manifest.id||packageJson.version!==manifest.version)throw Error('Manifest/package identity mismatch');
console.log('PASS: upstream Navigation source archive '+path.basename(archive)+' ('+members.length+' members)');
