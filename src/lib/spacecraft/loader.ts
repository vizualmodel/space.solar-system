import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { projectedDiameter, relativeMetres, selectLevel, type CraftId, type Level, type MeshLevel, type Vec3m } from './lod';
export interface CraftManifest {
  id: CraftId; revision: string; units: string;
  bounds: {min: Vec3m; max: Vec3m; dimensions: Vec3m; sphere: {center: Vec3m; radius: number}};
  anchors: Record<string, Vec3m>; sunNormal: Vec3m;
  lods: {level: number; path: string; bytes: number; sha256: string; triangles: number; meshes: number}[];
}
export interface Asset { object: THREE.Group; bytes: number; triangles: number }
export function disposeAsset(asset: Asset) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  asset.object.traverse(o => { if (o instanceof THREE.Mesh) {
    geometries.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      materials.add(m); for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
    }
  }});
  geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
  // ImageBitmap storage is separate from the GPU texture. Cloned material maps
  // can share the bitmap, so release each decoded image only once per asset.
  new Set([...textures].map(t=>t.image)).forEach(image=>{if(typeof image?.close==='function')image.close();});
}
export async function fetchAsset(url: string): Promise<Asset> {
  const response = await fetch(url);
  if (!response.ok) throw Error(`${response.status} ${url}`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(8, true) !== buffer.byteLength) throw Error(`Invalid GLB: ${url}`);
  const gltf = await new GLTFLoader().parseAsync(buffer, url.slice(0, url.lastIndexOf('/') + 1));
  return assetFromObject(gltf.scene, buffer.byteLength);
}
/** Prepare a locally loaded model for shared, per-view inspection. */
export function assetFromObject(object: THREE.Group, bytes: number): Asset {
  let triangles = 0;
  object.traverse(o => { if (o instanceof THREE.Mesh) {
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    o.castShadow = true; o.receiveShadow = true;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.anisotropy = 4;
    }
  }});
  return {object, bytes, triangles};
}
type Entry = {refs: number; used: number; promise: Promise<Asset>; asset?: Asset};
/** Shared immutable GPU resources. Each view clones only nodes and owns its transforms. */
export class SpacecraftPool {
  private entries = new Map<string, Entry>();
  private tick = 0;
  private dead = false;
  constructor(private load = fetchAsset, private maxUnused = 1) {}
  acquire(url: string) {
    if (this.dead) throw Error('Spacecraft pool disposed');
    let entry = this.entries.get(url);
    if (!entry) {
      entry = {refs: 0, used: ++this.tick, promise: Promise.resolve(undefined as unknown as Asset)};
      const current = entry;
      current.promise = this.load(url).then(asset => {
        current.asset = asset;
        if (this.dead) { disposeAsset(asset); this.entries.delete(url); }
        else this.sweep();
        return asset;
      }, error => { if (this.entries.get(url) === current) this.entries.delete(url); throw error; });
      this.entries.set(url, current);
    }
    entry.refs++; entry.used = ++this.tick;
    let released = false;
    return {promise: entry.promise, release: () => { if (!released) { released = true; entry!.refs--; entry!.used = ++this.tick; this.sweep(); } }};
  }
  private sweep() {
    const unused = [...this.entries].filter(([, e]) => e.refs === 0 && e.asset).sort((a,b) => a[1].used-b[1].used);
    while (unused.length > (this.dead ? 0 : this.maxUnused)) { const [url,e] = unused.shift()!; disposeAsset(e.asset!); this.entries.delete(url); }
  }
  get diagnostics() { return {entries: this.entries.size, references: [...this.entries.values()].reduce((s,e)=>s+e.refs,0), bytes: [...this.entries.values()].reduce((s,e)=>s+(e.asset?.bytes??0),0)}; }
  dispose() { this.dead = true; for (const [url,e] of this.entries) if (e.asset) { disposeAsset(e.asset); this.entries.delete(url); } }
}
export interface ViewInput {
  craft: CraftId; pose: {positionAu: Vec3m; quaternion: [number, number, number, number]}; originAu: Vec3m;
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera; viewport: {width: number; height: number}; forcedLevel?: Level;
  /** Camera expressed in the geometry parent's local metre frame, before an
   * outer scene applies AU scaling/translation. Default: world-space camera. */
  cameraInParentSpace?:boolean;
}
export class SpacecraftView {
  readonly object = new THREE.Group();
  readonly marker: THREE.Sprite;
  currentLevel: Level = 'marker';
  requestedLevel: Level = 'marker';
  projectedPixels = 0;
  private desired?: Level;
  private craft?: CraftId;
  private dead = false;
  private generation = 0;
  private pending?: {release: ()=>void};
  private resident?: {object: THREE.Group; asset: Asset; release: ()=>void};
  private failures = new Set<string>();
  constructor(private manifests: Record<CraftId, CraftManifest>, private pool: SpacecraftPool, private warn: (message: string)=>void = console.warn) {
    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({color:0xb8deff,depthTest:false,sizeAttenuation:false}));
    this.marker.name = 'Selectable spacecraft marker'; this.object.add(this.marker);
  }
  get bounds() { const m=this.craft&&this.manifests[this.craft]; return m ? new THREE.Sphere(new THREE.Vector3(...m.bounds.sphere.center),m.bounds.sphere.radius) : undefined; }
  get anchors() { return this.craft ? this.manifests[this.craft].anchors : {}; }
  get diagnostics() { return {craft:this.craft,currentLevel:this.currentLevel,requestedLevel:this.requestedLevel,projectedPixels:this.projectedPixels,triangles:this.currentLevel==='marker'?0:this.resident?.asset.triangles??0,loadedBytes:this.resident?.asset.bytes??0,pending:!!this.pending,failures:[...this.failures]}; }
  update(input: ViewInput) {
    if (this.dead) return;
    if (this.craft !== input.craft) { this.clear(); this.craft = input.craft; this.desired=undefined; }
    const manifest=this.manifests[input.craft];
    this.object.position.fromArray(relativeMetres(input.pose.positionAu,input.originAu));this.object.quaternion.fromArray(input.pose.quaternion);
    if(input.cameraInParentSpace)this.object.updateMatrix();else this.object.updateMatrixWorld(true);
    const sphere=new THREE.Sphere(new THREE.Vector3(...manifest.bounds.sphere.center),manifest.bounds.sphere.radius).applyMatrix4(input.cameraInParentSpace?this.object.matrix:this.object.matrixWorld);
    input.camera.updateMatrixWorld(true);
    const center=sphere.center.clone().applyMatrix4(input.camera.matrixWorldInverse);
    this.projectedPixels=projectedDiameter({radius:sphere.radius,depth:-center.z,height:input.viewport.height,distance:center.length(),near:input.camera.near,
      ...(input.camera instanceof THREE.PerspectiveCamera?{fovDegrees:input.camera.getEffectiveFOV()}:{visibleWorldHeight:(input.camera.top-input.camera.bottom)/input.camera.zoom})});
    let next=input.forcedLevel??selectLevel(this.projectedPixels,this.desired);
    // A catalog entry may reuse one existing model rather than offer reduced
    // geometry. Keep mesh/marker hysteresis without inventing different LODs.
    if(next!=='marker'&&manifest.lods.every(l=>l.path===manifest.lods[0].path))next=0;
    this.requestedLevel=next;
    this.marker.position.fromArray(manifest.bounds.sphere.center);this.marker.scale.setScalar(8/Math.max(1,input.viewport.height));
    this.marker.visible=this.projectedPixels>0&&(next==='marker'||!this.resident);
    if(this.resident)this.resident.object.visible=next!=='marker'&&this.projectedPixels>0;
    if (next !== this.desired) {
      this.desired=next;this.generation++;this.pending?.release();this.pending=undefined;
      if(next==='marker'){this.resident?.release();this.resident?.object.removeFromParent();this.resident=undefined;this.currentLevel='marker';}
      else if(this.currentLevel!==next||!this.resident)void this.request(next,this.generation);
    }
  }
  private async request(level: MeshLevel, generation: number): Promise<void> {
    const url=this.manifests[this.craft!].lods[level].path;
    if(this.failures.has(url)){if(level<2)await this.request((level+1) as MeshLevel,generation);return;}
    const lease=this.pool.acquire(url);this.pending=lease;
    try {
      const asset=await lease.promise;
      if(this.dead||generation!==this.generation){lease.release();return;}
      const object=asset.object.clone(true);this.resident?.object.removeFromParent();this.resident?.release();
      this.resident={object,asset,release:lease.release};this.object.add(object);this.currentLevel=level;this.pending=undefined;
    } catch(error) {
      lease.release();if(this.dead||generation!==this.generation)return;
      this.pending=undefined;if(!this.failures.has(url)){this.failures.add(url);this.warn(`Spacecraft asset unavailable: ${url}: ${error}`);}
      if(level<2)await this.request((level+1) as MeshLevel,generation);
    }
  }
  private clear(){this.generation++;this.pending?.release();this.pending=undefined;this.resident?.object.removeFromParent();this.resident?.release();this.resident=undefined;this.currentLevel='marker';}
  dispose(){if(this.dead)return;this.dead=true;this.clear();this.marker.material.dispose();this.object.removeFromParent();}
}
/** Actual scene Sun direction for a later integration adapter; attitude remains caller-owned. */
export function localSunDirection(craftAu: Vec3m, sunAu: Vec3m, attitude: THREE.Quaternion) {
  return new THREE.Vector3(...relativeMetres(sunAu,craftAu)).normalize().applyQuaternion(attitude.clone().invert());
}
