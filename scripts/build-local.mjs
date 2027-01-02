// Build the workshop and run all checks with the same data snapshot as the viewer.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
fs.mkdirSync('_site',{recursive:true});
for(const file of ['index.html','campus.js','academic.mjs','centers.mjs','halls.mjs','quad.mjs','old-centre.mjs','facade.mjs','realism.mjs','sun.mjs','grounds.mjs','sports.mjs','workshop.html','workshop.mjs','survey.html','evidence.html']){
 fs.copyFileSync(file,'_site/'+file);
}
fs.cpSync('textures','_site/textures',{recursive:true});
for(const file of ['campus-data.json','terrain.json','building-evidence.json','imagery-survey.json']){
 const path='_site/'+file;
 if(fs.existsSync(path)&&!process.argv.includes('--refresh'))continue;
 const response=await fetch('https://hambonesoftware.github.io/CentreCraft/'+file);
 if(!response.ok&&file==='imagery-survey.json')continue;
 if(!response.ok)throw Error('Unable to load '+file+' ('+response.status+')');
 const content=await response.text();JSON.parse(content);
 fs.writeFileSync(path,content);
}
// A local survey manifest can point at crops that live on GitHub Pages.
for(const file of ['test-facade','test-geometry','test-grounds','buildings']){
 console.log('Running '+file);
 execFileSync(process.execPath,['scripts/'+file+'.mjs'],{stdio:'inherit'});
}
