import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {relativeMetres,projectedDiameter,selectLevel,type Level,type CraftId} from '../src/lib/spacecraft/lod';
import {SpacecraftPool,SpacecraftView,localSunDirection,disposeAsset,type Asset,type CraftManifest,type ViewInput} from '../src/lib/spacecraft/loader';

test('spacecraft LOD first selection, exact thresholds, hysteresis and direct jumps',()=>{
  for(const [px,level] of [[0,'marker'],[9.99,'marker'],[10,2],[149.99,2],[150,1],[499.99,1],[500,0],[Infinity,0]] as [number,Level][])assert.equal(selectLevel(px),level);
  assert.equal(selectLevel(550,1),1);assert.equal(selectLevel(550.01,1),0);
  assert.equal(selectLevel(450,0),0);assert.equal(selectLevel(449.99,0),1);
  assert.equal(selectLevel(165,2),2);assert.equal(selectLevel(165.01,2),1);
  assert.equal(selectLevel(135,1),1);assert.equal(selectLevel(134.99,1),2);
  assert.equal(selectLevel(11,'marker'),'marker');assert.equal(selectLevel(11.01,'marker'),2);
  assert.equal(selectLevel(9,2),2);assert.equal(selectLevel(8.99,2),'marker');
  assert.equal(selectLevel(600,'marker'),0);assert.equal(selectLevel(2,0),'marker');
});
test('projected diameter handles effective FOV, orthographic zoom, near/inside, behind and resize in CSS pixels',()=>{
  const base={radius:2,depth:10,height:1000,distance:10,near:.01,fovDegrees:90};
  assert.ok(Math.abs(projectedDiameter(base)-200)<1e-10);
  assert.ok(Math.abs(projectedDiameter({...base,height:500})-100)<1e-10);
  assert.equal(projectedDiameter({...base,visibleWorldHeight:20}),200);
  assert.equal(projectedDiameter({...base,visibleWorldHeight:10}),400);
  assert.equal(projectedDiameter({...base,distance:1}),Infinity);
  assert.equal(projectedDiameter({...base,depth:.02}),Infinity);
  assert.equal(projectedDiameter({...base,depth:-10}),0);
  assert.equal(projectedDiameter({...base,height:0}),0);
  assert.equal(projectedDiameter({...base,depth:NaN}),0);
});
test('AU subtraction preserves centimetre camera motion at a synthetic 1 AU offset',()=>{
  const origin:[number,number,number]=[1,.23,-.5],position:[number,number,number]=[1+1/149597870700,.23,-.5];
  assert.ok(Math.abs(relativeMetres(position,origin)[0]-1)<.00004);
  const moved:[number,number,number]=[position[0]+.01/149597870700,...position.slice(1)] as [number,number,number];
  assert.ok(Math.abs(relativeMetres(moved,origin)[0]-relativeMetres(position,origin)[0]-.01)<.00004);
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2);
  assert.ok(localSunDirection([1,0,0],[0,0,0],q).distanceTo(new THREE.Vector3(0,1,0))<1e-12);
});

const testManifest=(id:CraftId):CraftManifest=>({id,revision:'test',units:'metres',bounds:{min:[-1,-1,-1],max:[1,1,1],dimensions:[2,2,2],sphere:{center:[0,0,0],radius:1}},anchors:{optical_axis:[0,0,0]},sunNormal:[0,1,0],lods:[0,1,2].map(level=>({level,path:`/${id}/${level}`,bytes:1,sha256:'test',triangles:1,meshes:1}))});
const manifests={jwst:testManifest('jwst'),roman:testManifest('roman'),hubble:testManifest('hubble'),iss:testManifest('iss')};
function asset():Asset {const object=new THREE.Group();object.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()));return {object,bytes:100,triangles:12};}
test('evicting an asset releases shared decoded bitmap storage once across material maps',()=>{
  const a=asset(),mesh=a.object.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  let closed=0,geometryDisposed=0,textureDisposed=0;
  const image={width:512,height:512,close(){closed++;}},color=new THREE.Texture(image as unknown as HTMLImageElement),normal=color.clone();
  mesh.material.map=color;mesh.material.normalMap=normal;
  a.object.add(mesh.clone());
  mesh.geometry.addEventListener('dispose',()=>geometryDisposed++);
  color.addEventListener('dispose',()=>textureDisposed++);normal.addEventListener('dispose',()=>textureDisposed++);
  disposeAsset(a);assert.equal(closed,1);assert.equal(geometryDisposed,1);assert.equal(textureDisposed,2);
});
function deferred<T>(){let resolve!:(t:T)=>void,reject!:(e:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function input(craft:CraftId='jwst',forcedLevel:Level='marker'):ViewInput {const camera=new THREE.PerspectiveCamera(45,1,.01,10000);camera.position.z=10;return {craft,pose:{positionAu:[1,0,0],quaternion:[0,0,0,1]},originAu:[1,0,0],camera,viewport:{width:1000,height:1000},forcedLevel};}
test('marker startup makes no requests; concurrent views deduplicate resources and own transforms',async()=>{
  let calls=0;const pool=new SpacecraftPool(async()=>{calls++;return asset();},0);
  const a=new SpacecraftView(manifests,pool),b=new SpacecraftView(manifests,pool);
  a.update(input());b.update(input());assert.equal(calls,0);
  a.update(input('jwst',0));b.update(input('jwst',0));await flush();assert.equal(calls,1);
  assert.equal(a.currentLevel,0);assert.equal(b.currentLevel,0);assert.notEqual(a.object.children[1],b.object.children[1]);
  a.object.position.x=5;assert.equal(b.object.position.x,0);
  a.dispose();assert.equal(pool.diagnostics.references,1);b.dispose();assert.equal(pool.diagnostics.entries,0);pool.dispose();
});
test('stale completions cannot replace a newer craft and disposal while loading releases resources',async()=>{
  const loads=new Map<string,ReturnType<typeof deferred<Asset>>>();
  const pool=new SpacecraftPool(url=>{const d=deferred<Asset>();loads.set(url,d);return d.promise;},0);
  const view=new SpacecraftView(manifests,pool);
  view.update(input('jwst',0));view.update(input('roman',1));
  loads.get('/roman/1')!.resolve(asset());await flush();assert.equal(view.diagnostics.craft,'roman');assert.equal(view.currentLevel,1);
  loads.get('/jwst/0')!.resolve(asset());await flush();assert.equal(view.currentLevel,1);assert.equal(pool.diagnostics.entries,1);
  view.update(input('roman',0));view.dispose();const late=asset();let disposed=0;late.object.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.addEventListener('dispose',()=>disposed++);});
  loads.get('/roman/0')!.resolve(late);await flush();assert.equal(disposed,1);assert.equal(pool.diagnostics.references,0);assert.equal(pool.diagnostics.entries,0);pool.dispose();
});
test('failed close GLB falls back to coarser representation, reports once and retains resident while loading',async()=>{
  const warnings:string[]=[];const pending=deferred<Asset>();let failures=0;
  const pool=new SpacecraftPool(async url=>{if(url.endsWith('/0')){failures++;throw Error('missing');}if(url.endsWith('/1'))return pending.promise;return asset();});
  const view=new SpacecraftView(manifests,pool,m=>warnings.push(m));
  view.update(input('jwst',2));await flush();assert.equal(view.currentLevel,2);
  view.update(input('jwst',0));await flush();assert.equal(view.currentLevel,2);assert.equal(warnings.length,1);
  pending.resolve(asset());await flush();assert.equal(view.currentLevel,1);
  view.update(input('jwst',2));view.update(input('jwst',0));await flush();assert.equal(failures,1);assert.equal(warnings.length,1);
  view.dispose();pool.dispose();
});
test('independent split views select different levels after resize and orthographic zoom',async()=>{
  const pool=new SpacecraftPool(async()=>asset());const a=new SpacecraftView(manifests,pool),b=new SpacecraftView(manifests,pool);
  const close=input();delete close.forcedLevel;close.camera.position.z=3;
  const far=input();delete far.forcedLevel;far.camera.position.z=1000;
  a.update(close);b.update(far);await flush();assert.equal(a.currentLevel,0);assert.equal(b.currentLevel,'marker');
  const ortho=new THREE.OrthographicCamera(-10,10,10,-10,.01,100);ortho.position.z=10;ortho.zoom=10;ortho.updateProjectionMatrix();
  b.update({...far,camera:ortho});await flush();assert.equal(b.currentLevel,0);
  a.dispose();b.dispose();pool.dispose();
});

test('existing single-model observatories share one lazy asset and retain mesh/marker hysteresis',async()=>{
  const single={...testManifest('hubble'),lods:[0,1,2].map(level=>({level,path:'/models/hubble.glb',bytes:1,sha256:'test',triangles:1,meshes:1}))};
  const catalog={...manifests,hubble:single};let calls=0;
  const pool=new SpacecraftPool(async()=>{calls++;return asset();});
  const a=new SpacecraftView(catalog,pool),b=new SpacecraftView(catalog,pool);
  const view=input('hubble');delete view.forcedLevel;
  a.update({...view,forcedLevel:'marker'});assert.equal(calls,0);
  a.update(view);b.update({...view,forcedLevel:2});await flush();
  assert.equal(a.currentLevel,0);assert.equal(b.currentLevel,0);assert.equal(calls,1);
  view.camera.position.z=1000;a.update(view);assert.equal(a.currentLevel,'marker');
  assert.equal(b.currentLevel,0);assert.equal(pool.diagnostics.references,1);
  view.camera.position.z=10;a.update(view);await flush();assert.equal(a.currentLevel,0);assert.equal(calls,1);
  a.dispose();b.dispose();pool.dispose();
});
test('shipping manifest hashes, GLB headers, common anchors and counts are real binary data',()=>{
  for(const id of ['jwst','roman']){
    const root=`public/models/spacecraft/${id}/`;const m=JSON.parse(readFileSync(root+'manifest.json','utf8')) as CraftManifest;
    for(const level of m.lods){const bytes=readFileSync('public'+level.path);assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(8),bytes.length);assert.equal(bytes.length,level.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),level.sha256);const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));assert.ok(!json.cameras);assert.ok(!json.extensionsUsed?.includes('KHR_lights_punctual'));assert.ok(!json.extensionsUsed?.includes('KHR_draco_mesh_compression'));assert.equal(json.meshes.reduce((s:number,mesh:{primitives:{indices:number}[]})=>s+mesh.primitives.reduce((t,p)=>t+json.accessors[p.indices].count/3,0),0),level.triangles);for(const name of Object.keys(m.anchors))assert.ok(json.nodes.some((n:{name:string})=>n.name===name));}
  }
});

test('Roman exports keep an opaque aft cell and mirror backing visible with backface culling at every LOD',()=>{
  for(const level of [0,1,2]){
    const bytes=readFileSync(`public/models/spacecraft/roman/roman-lod${level}.glb`);
    const jsonLength=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+jsonLength)),binaryOffset=28+jsonLength;
    function values(index:number){
      const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],width=a.type==='VEC3'?3:1;
      const size=a.componentType===5126||a.componentType===5125?4:a.componentType===5123?2:1;
      const start=binaryOffset+(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??size*width;
      return Array.from({length:a.count*width},(_,i)=>{const offset=start+Math.floor(i/width)*stride+(i%width)*size;return a.componentType===5126?bytes.readFloatLE(offset):size===4?bytes.readUInt32LE(offset):size===2?bytes.readUInt16LE(offset):bytes.readUInt8(offset);});
    }
    const group=new THREE.Group(),cell:THREE.Mesh[]=[],optics:THREE.Mesh[]=[];
    for(const node of doc.nodes){
      if(node.mesh===undefined||!(/^(Primary cell|Optics)\b/.test(node.name)))continue;
      for(const p of doc.meshes[node.mesh].primitives){
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values(p.attributes.POSITION),3));g.setIndex(values(p.indices));
        const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.FrontSide}));
        if(node.matrix)m.applyMatrix4(new THREE.Matrix4().fromArray(node.matrix));
        group.add(m);(node.name.startsWith('Primary cell')?cell:optics).push(m);
      }
    }
    group.updateMatrixWorld(true);assert.ok(cell.length>0,`LOD ${level} has no rear cell`);
    // The aft surface must actually render from behind, with normal culling.
    for(const x of [.4,.8,1.1]){
      const hit=new THREE.Raycaster(new THREE.Vector3(x,0,1.7),new THREE.Vector3(0,0,1)).intersectObjects(cell)[0];
      assert.ok(hit&&hit.point.z>1.8&&hit.point.z<2.1,`LOD ${level}: invisible rear cell at ${x}`);
    }
    // The optical face remains visible from the aperture and is not covered by
    // the repair. Side walls close the former open barrel/cell junction.
    const front=new THREE.Raycaster(new THREE.Vector3(.7,0,4),new THREE.Vector3(0,0,-1)).intersectObjects(optics)[0];
    assert.ok(front&&Math.abs(front.point.z-3.25)<.02,`LOD ${level}: primary face obscured`);
    const side=new THREE.Raycaster(new THREE.Vector3(2,0,2.4),new THREE.Vector3(-1,0,0)).intersectObjects(cell)[0];
    assert.ok(side&&side.point.x>1.45&&side.point.x<1.6,`LOD ${level}: open cell side wall`);
    for(const m of [...cell,...optics]){m.geometry.dispose();(m.material as THREE.Material).dispose();}
  }
});
