import * as THREE from 'three';
import {AU,type DeepSpaceId} from '../catalog';
import {SpacecraftPool,SpacecraftView,type CraftManifest} from './loader';
import type {CraftId} from './lod';
import jwst from '../../../public/models/spacecraft/jwst/manifest.json';
import roman from '../../../public/models/spacecraft/roman/manifest.json';
import hubble from '../../../public/models/spacecraft/hubble/manifest.json';
import iss from '../../../public/models/spacecraft/iss/manifest.json';

const manifests={jwst,roman,hubble,iss} as unknown as Record<CraftId,CraftManifest>;
let sharedPool:SpacecraftPool|undefined,users=0;
/** Metre geometry inside an AU scene. Cameras are converted after subtracting
 * the nearby craft origin, preserving precision. Resources are shared by views. */
export class OrbitalObservatoryModel extends THREE.Group {
  private view:SpacecraftView;
  private localCamera=new THREE.PerspectiveCamera();
  private dead=false;
  constructor(private craft:DeepSpaceId,warn:(message:string)=>void,pool?:SpacecraftPool){
    super();if(!pool){sharedPool??=new SpacecraftPool();users++;}
    this.shared=!pool;this.pool=pool??sharedPool!;
    this.view=new SpacecraftView(manifests,this.pool,warn);this.add(this.view.object);
  }
  private shared:boolean;
  private pool:SpacecraftPool;
  updateDetail(camera:THREE.PerspectiveCamera,width:number,height:number,visible:boolean){
    if(this.dead)return;
    const inverse=this.quaternion.clone().invert();
    this.localCamera.copy(camera);
    this.localCamera.position.copy(camera.position).sub(this.position).multiplyScalar(1000*AU).applyQuaternion(inverse);
    this.localCamera.quaternion.copy(inverse).multiply(camera.quaternion);
    this.localCamera.near=camera.near*1000*AU;this.localCamera.far=camera.far*1000*AU;
    this.localCamera.updateProjectionMatrix();this.localCamera.updateMatrixWorld(true);
    this.view.update({craft:this.craft,pose:{positionAu:[0,0,0],quaternion:[0,0,0,1]},originAu:[0,0,0],camera:this.localCamera,cameraInParentSpace:true,viewport:{width,height},...(!visible?{forcedLevel:'marker' as const}:{})});
    // SolarRenderer owns distance markers and labels; do not draw a second one.
    this.view.marker.visible=false;
  }
  get diagnostics(){return this.view.diagnostics;}
  get markerOnly(){return this.view.currentLevel==='marker';}
  dispose(){if(this.dead)return;this.dead=true;this.view.dispose();if(this.shared&&!--users){sharedPool?.dispose();sharedPool=undefined;}}
}
