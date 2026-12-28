import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {AU} from '../src/lib/catalog';
import {DAY,positions,type Vec3,type Ephemeris} from '../src/lib/ephemeris';
import {deepSpaceMissions,deepSpacePosition,withDeepSpacePositions} from '../src/lib/spacecraft/positions';
import {sunSafeAttitude} from '../src/lib/spacecraft/attitude';
import {OrbitalObservatoryModel} from '../src/lib/spacecraft/orbital-model';
import {SpacecraftPool,assetFromObject} from '../src/lib/spacecraft/loader';
import {withSatellitePositions} from '../src/lib/satellites';
import {defaultSimulationState,validateSimulationState,MIN_TIME,MAX_TIME} from '../src/lib/simulation-state';
import {displayPosition} from '../src/lib/presentation';
import {observatoryEnabled,observatoryVisibilityPatch} from '../src/lib/spacecraft/visibility';
import {parseControl} from '../model-service/control-schema';
Object.assign(globalThis,{localStorage:{getItem:()=>null,setItem:()=>{}},location:{search:''},window:{dispatchEvent:()=>true}});
const {observatoryFocusPatch}=await import('../src/lib/spacecraft/actions');
const {applyControl}=await import('../model-service/controls');

const data=JSON.parse(readFileSync('public/data/ephemeris.json','utf8')) as Ephemeris;
const distanceKm=(a:Vec3,b:Vec3)=>Math.hypot(...a.map((v,i)=>v-b[i]))*AU;
test('all four visibility choices preserve other objects and round-trip independently per view',()=>{
 const original=defaultSimulationState(),state=structuredClone(original);
 state.views.push({...structuredClone(state.views[0]),id:'other'});state.layout={kind:'split',direction:'row',children:[{kind:'view',id:'primary'},{kind:'view',id:'other'}]};
 const before=structuredClone(state);
 for(const id of ['hubble','iss','jwst','roman'] as const){
  assert.equal(observatoryEnabled(state.views[0],id),true);
  Object.assign(state.views[0],observatoryVisibilityPatch(state.views[0],id,false));
  assert.equal(observatoryEnabled(state.views[0],id),false);
  assert.equal(observatoryEnabled(state.views[1],id),true);
 }
 const saved=validateSimulationState(JSON.parse(JSON.stringify(state)));
 for(const id of ['hubble','iss','jwst','roman'] as const)assert.equal(observatoryEnabled(saved.views[0],id),false);
 assert.deepEqual({...saved,views:before.views},before);
 assert.deepEqual(saved.views[1],before.views[1]);
 for(const id of ['hubble','iss','jwst','roman'] as const){
  const view=structuredClone(saved.views[0]);Object.assign(view,observatoryVisibilityPatch(view,id,true));
  for(const other of ['hubble','iss','jwst','roman'] as const)assert.equal(observatoryEnabled(view,other),other===id,'only the selected checkbox changes');
 }
 assert.equal(original.views[0].observatoryVisibility,undefined,'old sessions do not acquire visibility fields during validation');
 assert.equal(observatoryEnabled({...original.views[0],satellites:['iss']},'hubble'),false,'legacy selection retained');
});
test('camera actions reveal a hidden observatory without changing the other visibility choices',()=>{
 for(const id of ['hubble','iss','jwst','roman'] as const){
  const s=defaultSimulationState();s.time=Date.parse('2027-01-01T00:00:00Z');
  for(const other of ['hubble','iss','jwst','roman'] as const)Object.assign(s.views[0],observatoryVisibilityPatch(s.views[0],other,false));
  Object.assign(s.views[0],observatoryFocusPatch(s.views[0],id,s.time));
  for(const other of ['hubble','iss','jwst','roman'] as const)assert.equal(observatoryEnabled(s.views[0],other),other===id);
 }
});
test('invalid saved visibility values are rejected and partial scene controls preserve other preferences',()=>{
 for(const flags of [null,[],false,{jwst:'false'},{roman:1},{unknown:false},{hubble:false}]){
  const s=defaultSimulationState();(s.views[0] as any).observatoryVisibility=flags;
  assert.throws(()=>validateSimulationState(s),/observatory visibility/);
 }
 const s=defaultSimulationState();s.views[0].observatoryVisibility={jwst:false};
 const params=parseControl('scene',{settings:{observatoryVisibility:{roman:false}}});
 const changed=applyControl(s,'scene',params);
 assert.deepEqual(changed.views[0].observatoryVisibility,{jwst:false,roman:false});
 assert.deepEqual(s.views[0].observatoryVisibility,{jwst:false});
 assert.throws(()=>parseControl('scene',{settings:{observatoryVisibility:{unknown:false}}}));
});
test('Webb and Roman render positions travel with Earth around the Sun across quarterly dates',()=>{
 const start=Date.parse('2027-01-01T00:00:00Z');
 for(const id of ['jwst','roman'] as const){
  let previous:THREE.Vector3|undefined;
  for(let quarter=0;quarter<4;quarter++){
   const time=start+quarter*91*DAY,physical=withSatellitePositions(positions(data,time),time);
   const craft=new THREE.Vector3(...displayPosition(id,physical,1));
   const earth=new THREE.Vector3(...displayPosition('earth',physical,1)),sun=new THREE.Vector3(...displayPosition('sun',physical,1));
   assert.ok(craft.distanceTo(earth)*AU>1300000&&craft.distanceTo(earth)*AU<1800000);
   assert.ok(craft.clone().sub(sun).normalize().dot(earth.clone().sub(sun).normalize())>.9999,'same solar-orbit direction as Earth');
   if(previous)assert.ok(craft.distanceTo(previous)>.9,'moves more than 0.9 AU in a Sun-centred scene over a quarter year');
   previous=craft;
  }
 }
});
for(const id of ['jwst','roman'] as const){
 test(`${id} is absent before launch and follows a continuous illustrative moving L2 path`,()=>{
  const mission=deepSpaceMissions[id],earth:Vec3=[1,0,0];
  assert.equal(deepSpacePosition(id,mission.launch-1,earth),null);
  assert.equal(deepSpacePosition(id,NaN,earth),null);
  assert.ok(Math.abs(distanceKm(deepSpacePosition(id,mission.launch,earth)!,earth)-7000)<1e-5);
  const atTransfer=mission.launch+mission.transferDays*DAY;
  const before=deepSpacePosition(id,atTransfer-1,earth)!,after=deepSpacePosition(id,atTransfer+1,earth)!;
  assert.ok(distanceKm(before,after)<.01,'no jump at transfer/halo join');
  for(let time=atTransfer;time<=MAX_TIME;time+=19*DAY){
   const natural=positions(data,time),p=deepSpacePosition(id,time,natural.earth,natural.sun)!;
   const d=distanceKm(p,natural.earth);assert.ok(d>1300000&&d<1800000,`L2 region: ${d}`);
   const radial=new THREE.Vector3(...natural.earth).sub(new THREE.Vector3(...natural.sun)).normalize();
   const offset=new THREE.Vector3(...p).sub(new THREE.Vector3(...natural.earth)).normalize();
   assert.ok(radial.dot(offset)>.9,'beyond Earth, on the anti-solar side');
   assert.deepEqual(deepSpacePosition(id,time,natural.earth,natural.sun),p,'seeking is deterministic');
  }
 });
}
test('all spacecraft positions coexist without mutating planetary positions; prelaunch seeks remove stale deep-space entries',()=>{
 const time=Date.parse('2027-01-01T00:00:00Z'),natural=positions(data,time),original=structuredClone(natural);
 const combined=withSatellitePositions(natural,time);
 for(const id of ['jwst','roman','hubble','iss'])assert.ok(combined[id]);
 assert.deepEqual(natural,original);
 assert.ok(distanceKm(combined.jwst,combined.roman)>10000,'separate halo phases');
 const earlier=withDeepSpacePositions(combined,MIN_TIME);assert.equal(earlier.jwst,undefined);assert.equal(earlier.roman,undefined);
 for(const id of ['jwst','roman']){
  assert.deepEqual(displayPosition(id,combined,1),displayPosition(id,combined,100),'moon spread does not move observatories');
  assert.ok(displayPosition(id,earlier,100).every(Number.isFinite),'rewinding a tracking view keeps a finite Earth fallback');
 }
});
test('illustrative telescope attitudes keep optics 100 degrees from the Sun and shields sunward, including polar directions',()=>{
 for(const p of [[1,0,0],[0,1,0],[0,0,1],[-1,-1,.1],[.3,-.4,.8]]){
  const position=new THREE.Vector3(...p),sun=new THREE.Vector3(.05,.01,-.02),toward=sun.clone().sub(position).normalize();
  const q=sunSafeAttitude(position,sun),bore=new THREE.Vector3(0,0,1).applyQuaternion(q),shield=new THREE.Vector3(0,1,0).applyQuaternion(q);
  assert.ok(Math.abs(q.length()-1)<1e-12);assert.ok(Math.abs(bore.angleTo(toward)*180/Math.PI-100)<1e-10);
  assert.ok(shield.dot(toward)>.98);
  const hubble=q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2));
  assert.ok(new THREE.Vector3(0,1,0).applyQuaternion(hubble).dot(toward)<0,'Hubble +Y aperture points away as well');
 }
});
test('observatory close-up changes only the chosen view, uses true size and survives session validation',()=>{
 for(const id of ['jwst','roman','hubble','iss'] as const){
  const state=defaultSimulationState();state.time=Date.parse('2027-01-01T00:00:00Z');state.playing=true;
  state.views.push({...structuredClone(state.views[0]),id:'other'});state.layout={kind:'split',direction:'row',children:[{kind:'view',id:'primary'},{kind:'view',id:'other'}]};
  const before=structuredClone(state),patch=observatoryFocusPatch(state.views[0],id,state.time);
  Object.assign(state.views[0],patch);const restored=validateSimulationState(state);
  assert.equal(restored.views[0].satelliteFocus??restored.views[0].focus,id);assert.equal(restored.views[0].follow,true);
  assert.equal(restored.views[0].size,1);assert.ok(Math.hypot(...restored.views[0].camera)*AU*1000<600);
  assert.deepEqual(restored.views[1],before.views[1]);
  assert.deepEqual({...restored,views:before.views},{...before});
  if(id==='iss'||id==='hubble')assert.equal(restored.views[0].satelliteSizes?.[id],1);
  assert.throws(()=>observatoryFocusPatch(state.views[0],id,MIN_TIME),/not launched/);
 }
});
test('standard camera controls accept deep-space focus and reject prelaunch dates',()=>{
 for(const id of ['jwst','roman'] as const){
  const s=defaultSimulationState();s.time=deepSpaceMissions[id].launch;
  assert.equal(applyControl(s,'camera',{settings:{focus:id}}).views[0].focus,id);
  s.time--;assert.throws(()=>applyControl(s,'camera',{settings:{focus:id}}),/not launched/);
 }
});
test('orbital LOD converts camera-relative AU into local metres, shares assets and releases each view independently',async()=>{
 let loads=0,disposals=0;
 const pool=new SpacecraftPool(async()=>{loads++;const object=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1);geometry.addEventListener('dispose',()=>disposals++);object.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial()));return assetFromObject(object,100);},0);
 const a=new OrbitalObservatoryModel('jwst',assert.fail,pool),b=new OrbitalObservatoryModel('jwst',assert.fail,pool);
 const scene=new THREE.Scene();scene.scale.setScalar(1000*AU);scene.add(a,b);a.scale.setScalar(1/(1000*AU));b.scale.copy(a.scale);
 const camera=new THREE.PerspectiveCamera(45,16/9,1e-11,100);
 camera.position.set(0,0,10);camera.lookAt(a.position);camera.updateMatrixWorld(true);a.updateDetail(camera,1920,1080,true);
 assert.equal(loads,0,'distant markers do not download geometry');assert.equal(a.markerOnly,true);
 function inspect(model:OrbitalObservatoryModel,offset:number){
  model.position.set(offset,.1,.2);model.quaternion.copy(sunSafeAttitude(model.position,new THREE.Vector3()));
  scene.updateMatrixWorld(true);
  camera.position.copy(model.position).add(new THREE.Vector3(0,0,100/(1000*AU)).applyQuaternion(model.quaternion));
  camera.lookAt(model.position);camera.updateMatrixWorld(true);model.updateDetail(camera,1920,1080,true);
 }
 inspect(a,1);inspect(b,2);await new Promise(r=>setImmediate(r));
 assert.equal(loads,1);assert.equal(pool.diagnostics.references,2);assert.equal(a.diagnostics.currentLevel,1);
 assert.ok(Math.abs(a.diagnostics.projectedPixels-b.diagnostics.projectedPixels)<.001,'large world translations preserve framing');
 a.updateDetail(camera,1920,1080,false);assert.equal(a.markerOnly,true);a.dispose();assert.equal(pool.diagnostics.references,1);assert.equal(disposals,0);
 b.dispose();assert.equal(pool.diagnostics.references,0);assert.equal(disposals,1);pool.dispose();
});
