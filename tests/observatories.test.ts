import test from 'node:test';
import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import * as THREE from 'three';
import{loadSatelliteAsset}from'./helpers/satellite-asset';
import{prepareExistingObservatory}from'../src/dev/existing-observatories';
import{assetFromObject,disposeAsset}from'../src/lib/spacecraft/loader';

for(const id of ['hubble','iss'] as const)test(`Observatories ${id} metadata registers the existing normalized model without duplicating assets`,async()=>{
  const manifest=JSON.parse(readFileSync(`public/models/spacecraft/${id}/manifest.json`,'utf8'));
  const bytes=readFileSync(`public/models/${id}.glb`),hash=createHash('sha256').update(bytes).digest('hex');
  assert.equal(manifest.id,id);assert.equal(manifest.units,'metres');
  for(const lod of manifest.lods){assert.equal(lod.path,`/models/${id}.glb`);assert.equal(lod.sha256,hash);assert.equal(lod.bytes,bytes.length);}
  const asset=assetFromObject(prepareExistingObservatory((await loadSatelliteAsset(id)).scene,id),bytes.length);
  const bounds=new THREE.Box3().setFromObject(asset.object,true),size=bounds.getSize(new THREE.Vector3());
  for(let i=0;i<3;i++){assert.ok(Math.abs(size.getComponent(i)-manifest.bounds.dimensions[i])<1e-5);assert.ok(Math.abs(bounds.min.getComponent(i)-manifest.bounds.min[i])<1e-5);}
  assert.ok(bounds.getCenter(new THREE.Vector3()).length()<1e-4);
  assert.equal(asset.triangles,manifest.lods[0].triangles);
  assert.ok(asset.object.children.every(o=>o.name.startsWith(id==='iss'?'ISS / ':'Hubble / ')),'picking identifies the existing material batch');
  if(id==='iss'){assert.equal(asset.triangles,172200);assert.ok(Math.abs(size.x-109)<.001);}
  else assert.ok(Math.abs(size.z-13.2)<.001,'Hubble barrel inspection frame uses Z');
  disposeAsset(asset);
});
