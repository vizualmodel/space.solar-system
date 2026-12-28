import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const validator=require(process.env.GLTF_VALIDATOR_MODULE??'C:/dev/spacecraft-authoring/validation-deps/node_modules/gltf-validator');
const reports=[];
await mkdir('validation/spacecraft',{recursive:true});
for(const craft of process.argv.slice(2).length?process.argv.slice(2):['jwst','roman']){
  const manifest=JSON.parse(await readFile(`public/models/spacecraft/${craft}/manifest.json`,'utf8'));
  for(const lod of manifest.lods){
    const file='public'+lod.path,bytes=await readFile(file);
    if(createHash('sha256').update(bytes).digest('hex')!==lod.sha256)throw Error(`Hash mismatch ${file}`);
    const report=await validator.validateBytes(new Uint8Array(bytes),{uri:lod.path,maxIssues:2000,externalResourceFunction:async uri=>{throw Error(`Non-embedded resource: ${uri}`);}});
    await writeFile(`validation/spacecraft/${craft}-lod${lod.level}-validator.json`,JSON.stringify(report,null,2));
    reports.push({craft,level:lod.level,errors:report.issues.numErrors,warnings:report.issues.numWarnings,infos:report.issues.numInfos,triangles:lod.triangles,bytes:lod.bytes,codes:[...new Set(report.issues.messages.map(m=>m.code))]});
  }
}
await writeFile('validation/spacecraft/validator-summary.json',JSON.stringify(reports,null,2));
console.log(JSON.stringify(reports,null,2));if(reports.some(r=>r.errors))process.exitCode=1;
