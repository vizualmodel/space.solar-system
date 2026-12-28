/** Geometry-only audit of existing bundled models. Image decoding is stubbed by
 * the existing test helper; browser review remains authoritative for materials.
 * Run: node --import tsx tools/spacecraft/existing-metadata.ts
 */
import {readFileSync,writeFileSync,mkdirSync}from'node:fs';
import{createHash}from'node:crypto';
import * as THREE from 'three';
import{loadSatelliteAsset}from'../../tests/helpers/satellite-asset';
import{prepareExistingObservatory}from'../../src/dev/existing-observatories';
import{assetFromObject,disposeAsset}from'../../src/lib/spacecraft/loader';
for(const id of ['hubble','iss'] as const){
  const bytes=readFileSync(`public/models/${id}.glb`);
  const asset=assetFromObject(prepareExistingObservatory((await loadSatelliteAsset(id)).scene,id),bytes.length);
  const box=new THREE.Box3().setFromObject(asset.object,true),dimensions=box.getSize(new THREE.Vector3()),sphere=box.getBoundingSphere(new THREE.Sphere());
  const path=`/models/${id}.glb`,hash=createHash('sha256').update(bytes).digest('hex');
  const anchors=id==='hubble'?{optical_axis:[0,0,6.2],sun_reference:[0,1,0],bus:[0,0,0],detail_a:[0,0,5.3],detail_b:[3,0,-1]}:{optical_axis:[0,0,0],sun_reference:[0,1,0],bus:[0,0,0],detail_a:[0,-3,10],detail_b:[33,0,20]};
  const manifest={id,revision:'existing-1',units:'metres',pivot:'Existing model bounding-box centre; not a measured centre of mass',axes:id==='hubble'?{note:'Existing normalized model rotated +90 degrees about X to put the barrel along Z; illustrative pointing'}:{note:'Existing ISS frame: truss X, thickness Y, modules Z; no telescope boresight'},bounds:{min:box.min.toArray(),max:box.max.toArray(),dimensions:dimensions.toArray(),sphere:{center:sphere.center.toArray(),radius:sphere.radius}},anchors,sunNormal:[0,1,0],lods:[0,1,2].map(level=>({level,path,bytes:bytes.length,sha256:hash,triangles:asset.triangles,meshes:asset.object.children.length})),representation:'One existing detailed asset shared at all mesh distances; no new reduced LODs',normalization:'src/lib/satellite-model.ts + preview-only Hubble rotation',sourceReferences:[id==='iss'?'https://science.nasa.gov/3d-resources/international-space-station-iss-b/':'https://science.nasa.gov/3d-resources/hubble-space-telescope-a/'],approximations:['Existing illustrative spacecraft configuration and materials; no historical assembly or pointing claim','Synthetic local Sun direction; ISS array articulation is not simulated']};
  const directory=`public/models/spacecraft/${id}`;mkdirSync(directory,{recursive:true});writeFileSync(directory+'/manifest.json',JSON.stringify(manifest,null,2));
  console.log(id,JSON.stringify({dimensions:dimensions.toArray(),triangles:asset.triangles,bytes:bytes.length,sha256:hash}));disposeAsset(asset);
}
