import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {normalizeSatelliteModel} from '../satellite-model';
import {assetFromObject,fetchAsset,type Asset} from './loader';

export type ExistingObservatoryId='hubble'|'iss';
/** Reuse the production model's cleanup and metre calibration. Preview-only
 * Hubble rotation puts the barrel along Z; it is not a flight attitude. */
export function prepareExistingObservatory(model:THREE.Group,id:ExistingObservatoryId){
  const result=normalizeSatelliteModel(model,id);
  if(id==='hubble'){
    const rotation=new THREE.Matrix4().makeRotationX(Math.PI/2);
    result.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.applyMatrix4(rotation);});
  }
  result.traverse(o=>{if(o instanceof THREE.Mesh)o.name=`${id==='iss'?'ISS':'Hubble'} / ${Array.isArray(o.material)?'source materials':o.material.name}`;});
  result.updateMatrixWorld(true);
  return result;
}
export async function fetchInspectionAsset(url:string):Promise<Asset>{
  const id=url==='/models/hubble.glb'?'hubble':url==='/models/iss.glb'?'iss':undefined;
  if(!id)return fetchAsset(url);
  const response=await fetch(url);
  if(!response.ok)throw Error(`${response.status} ${url}`);
  const bytes=await response.arrayBuffer(),header=new DataView(bytes);
  if(bytes.byteLength<20||header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==bytes.byteLength)throw Error(`Invalid GLB: ${url}`);
  // The preview deliberately disallows dynamic WebAssembly compilation in its
  // CSP. Use the already bundled JS decoder without relaxing that policy.
  const decoder=new DRACOLoader().setDecoderPath('/models/draco/').setDecoderConfig({type:'js'});
  try{
    const gltf=await new GLTFLoader().setDRACOLoader(decoder).parseAsync(bytes,'/models/');
    return assetFromObject(prepareExistingObservatory(gltf.scene,id),bytes.byteLength);
  }finally{decoder.dispose();}
}
