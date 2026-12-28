import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SpacecraftPool, SpacecraftView, type CraftManifest } from './loader';
import type { CraftId, Level, Vec3m } from './lod';
import './inspector.css';
import {fetchInspectionAsset} from './existing-observatories';

const craftIds=['jwst','roman','hubble','iss'] as const;
const craftTitles:Record<CraftId,string>={jwst:'James Webb Space Telescope',roman:'Nancy Grace Roman Space Telescope',hubble:'Hubble Space Telescope',iss:'International Space Station'};
const existingModel=(id:CraftId)=>id==='hubble'||id==='iss';
function estimateModelTextureBytes(object:THREE.Object3D){
  const textures=new Set<THREE.Texture>();
  object.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);});
  return [...textures].reduce((sum,t)=>sum+(t.image?.width??0)*(t.image?.height??0)*4*(t.generateMipmaps?4/3:1),0);
}

const download=(name:string,data:Blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
const percentile=(v:number[],p:number)=>v.length?[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))]:0;
export interface InspectorOptions {
  craft?:CraftId;
  embedded?:boolean;
  onClose?:()=>void;
  signal?:AbortSignal;
}
export async function startInspector(host: HTMLElement,options:InspectorOptions={}):Promise<()=>void> {
  if(options.signal?.aborted)return ()=>{};
  if(!options.embedded)document.title='Observatories · Spacecraft inspection';
  host.innerHTML=`<div class="craft-inspector"><aside><a class="craft-back" href="/">← Solar Observatory</a><p class="craft-eyebrow">ASSET LAB / 01</p><h1>Observatories</h1><p class="craft-intro">Space observatories and orbital spacecraft.</p><label>Observatory<select id="craft"><option value="jwst">James Webb</option><option value="roman">Nancy Grace Roman</option><option value="hubble">Hubble</option><option value="iss">International Space Station</option></select></label><p class="craft-note" id="craft-model-note"></p><div class="craft-rule"></div><p class="craft-label">VIEWPOINT</p><div class="craft-presets">${['Reset','Front','Rear','Profile','Three-quarter','Optics detail','Structure detail'].map(n=>`<button data-preset="${n}">${n}</button>`).join('')}</div><label>Level of detail<select id="lod"><option value="auto">Automatic</option><option value="0">LOD 0 · inspection</option><option value="1">LOD 1 · structure</option><option value="2">LOD 2 · silhouette</option><option value="marker">Marker only</option></select></label><label>Lighting<select id="lighting"><option value="studio">Neutral inspection + Sun</option><option value="sun">Sun only / black space</option></select></label><label class="craft-check"><input id="wire" type="checkbox">Wireframe</label><label class="craft-check"><input id="split" type="checkbox">Two independent views</label><label class="craft-check"><input id="ortho" type="checkbox">Orthographic active view</label><label class="craft-check"><input id="offset" type="checkbox">Synthetic origin at 1 AU</label><label class="craft-check"><input id="orbit" type="checkbox">Slow orbit</label><div class="craft-rule"></div><button id="benchmark">Measure 30-second orbit</button><button id="cycles">Run 10 switch / zoom cycles</button><button id="save-image">Save current view</button><button id="report">Download diagnostics</button><p class="craft-note">Synthetic poses. No mission position or historical pointing.<br><br>Studio mode adds artificial fill and neutral reflections for construction inspection. Sun-only mode preserves shaded optics.</p><a href="/models/spacecraft/credits.json" target="_blank">Sources & credits ↗</a></aside><main><header><div><span class="craft-eyebrow">SPACECRAFT / DEVELOPMENT REVIEW</span><h2 id="craft-title">James Webb Space Telescope</h2></div><span class="craft-badge">METRES · SYNTHETIC POSE</span></header><div class="craft-views"></div><footer><span>Drag to orbit · right-drag to pan · scroll to zoom · click a construction part to identify it</span><span id="craft-picked">Select either view</span></footer><div id="craft-warnings" role="status"></div></main></div>`;
  if(options.embedded){
    host.querySelector('.craft-inspector')!.classList.add('craft-embedded');
    host.querySelector('.craft-back')!.outerHTML='<button class="craft-back" type="button">← Back to model</button>';
    host.querySelector<HTMLButtonElement>('.craft-back')!.onclick=options.onClose??null;
    host.querySelector('aside > .craft-eyebrow')!.textContent='SOLAR OBSERVATORY';
    host.querySelector('header .craft-eyebrow')!.textContent='SPACECRAFT / INSPECTION';
  }
  const entries=await Promise.all(craftIds.map(async id=>{try{const response=await fetch(`/models/spacecraft/${id}/manifest.json`,{signal:options.signal});return response.ok&&response.headers.get('content-type')?.includes('json')?[id,await response.json()] as const:undefined;}catch{return undefined;}}));
  if(options.signal?.aborted)return ()=>{};
  const manifests=Object.fromEntries(entries.filter((e):e is NonNullable<typeof e>=>!!e)) as Record<CraftId,CraftManifest>;
  const available=craftIds.filter(id=>manifests[id]);
  if(!available.length)throw Error('Spacecraft metadata is unavailable. Please try again.');
  if(options.craft&&!manifests[options.craft])throw Error(`${craftTitles[options.craft]} metadata is unavailable. Please try again.`);
  for(const id of craftIds)if(!manifests[id])host.querySelector<HTMLOptionElement>(`#craft option[value="${id}"]`)!.disabled=true;
  const params=new URLSearchParams(options.embedded?'':location.search);
  const pool=new SpacecraftPool(url=>fetchInspectionAsset(params.get('missing')==='0'&&url.endsWith('-lod0.glb')?'/models/spacecraft/intentionally-missing.glb':url));
  host.querySelector('#save-image')!.insertAdjacentHTML('beforebegin','<button id="capture-set">Capture six review angles · 1920 × 1080</button><button id="capture-lods">Capture LOD comparisons</button><button id="zoom-video">Record slow zoom · 24 seconds</button>');
  const requested=options.craft??params.get('craft') as CraftId;
  let craft:CraftId=available.includes(requested)?requested:available[0],active=0,studio=true,wire=false,offset=false,slow=false,split=false,forced:Level|undefined=params.get('level')==='marker'?'marker':undefined;
  const views:ReturnType<typeof makeView>[]=[];
  const errors:string[]=[];
  const warnings=host.querySelector<HTMLElement>('#craft-warnings')!;
  const warn=(message:string)=>{errors.push(message);warnings.textContent=message;console.warn(message);};
  const viewHost=host.querySelector<HTMLElement>('.craft-views')!;
  let benchmark:{start:number;frames:number[];render:number[];craft:CraftId;maxCalls:number;maxTriangles:number}|undefined;
  const results:unknown[]=[];
  let firstVisible=0,fullDetail=0,selectionStarted=performance.now();
  let zoomDemo:{start:number;distance:number;direction:THREE.Vector3;target:THREE.Vector3;recorder:MediaRecorder;stream:MediaStream;chunks:Blob[]}|undefined;
  let alive=true,raf=0;
  function dispose(){
    if(!alive)return;alive=false;cancelAnimationFrame(raf);
    window.removeEventListener('pagehide',dispose);options.signal?.removeEventListener('abort',dispose);
    if(zoomDemo){zoomDemo.recorder.onstop=null;if(zoomDemo.recorder.state!=='inactive')zoomDemo.recorder.stop();zoomDemo.stream.getTracks().forEach(t=>t.stop());zoomDemo=undefined;}
    views.forEach(v=>v.dispose());pool.dispose();host.replaceChildren();
  }
  function makeView(index:number) {
    const pane=document.createElement('section');pane.className='craft-pane';pane.innerHTML=`<div class="craft-view-id">0${index+1} / INDEPENDENT CAMERA</div><div class="craft-stats"></div>`;viewHost.append(pane);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,logarithmicDepthBuffer:true,preserveDrawingBuffer:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x03070b,1);
    // Same sRGB, no tone mapping, exposure 1 and logarithmic depth as SolarRenderer.
    // These preview-only shadows and inspection reflections do not affect the model.
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    pane.append(renderer.domElement);renderer.domElement.setAttribute('aria-label',`Spacecraft inspection view ${index+1}`);
    const scene=new THREE.Scene();
    const perspective=new THREE.PerspectiveCamera(45,1,.005,100000);
    const orthographic=new THREE.OrthographicCamera(-15,15,15,-15,.005,100000);
    let camera:THREE.PerspectiveCamera|THREE.OrthographicCamera=perspective;
    perspective.up.set(0,craft==='jwst'?-1:1,0);orthographic.up.copy(perspective.up);
    function makeControls(){const c=new OrbitControls(camera,renderer.domElement);c.enableDamping=true;c.dampingFactor=.1;c.minDistance=.12;c.maxDistance=100000;return c;}
    let controls=makeControls();
    const pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();const env=pmrem.fromScene(room,.04);room.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.55;
    const fill=new THREE.DirectionalLight(0xdde8ff,1.8);fill.position.set(-5,-10,15);
    const ambient=new THREE.AmbientLight(0xffffff,.25);
    const sun=new THREE.DirectionalLight(0xfff7e9,3);sun.position.set(0,40,0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;sun.shadow.camera.near=.1;sun.shadow.camera.far=90;sun.shadow.normalBias=.007;sun.shadow.bias=-.00003;
    scene.add(sun,sun.target,fill,ambient);
    const instance=new SpacecraftView(manifests,pool,warn);scene.add(instance.object);
    const wireMaterial=new THREE.MeshBasicMaterial({color:0x9de0ef,wireframe:true});
    let width=1,height=1;
    const observer=new ResizeObserver(()=>{const box=pane.getBoundingClientRect();width=Math.max(1,box.width);height=Math.max(1,box.height);renderer.setSize(width,height);perspective.aspect=width/height;perspective.updateProjectionMatrix();orthographic.left=-15*width/height;orthographic.right=15*width/height;orthographic.updateProjectionMatrix();});observer.observe(pane);
    const raycaster=new THREE.Raycaster();let down=new THREE.Vector2();
    renderer.domElement.addEventListener('pointerdown',e=>{active=index;views.forEach((v,i)=>v.pane.classList.toggle('active',i===active));down.set(e.clientX,e.clientY);syncCameraCheckbox();});
    renderer.domElement.addEventListener('pointerup',e=>{if(down.distanceTo(new THREE.Vector2(e.clientX,e.clientY))>5)return;const rect=renderer.domElement.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const hit=raycaster.intersectObject(instance.object,true)[0];host.querySelector('#craft-picked')!.textContent=hit?hit.object.name:'No part selected';});
    const stats=pane.querySelector<HTMLElement>('.craft-stats')!;
    const frames:number[]=[];
    let last=0;
    function preset(name:string) {
      const meta=manifests[craft],center=new THREE.Vector3(...meta.bounds.sphere.center),radius=meta.bounds.sphere.radius;
      const up=craft==='jwst'?-1:1;
      if(camera.up.y!==up){controls.dispose();camera.up.set(0,up,0);controls=makeControls();}
      let direction=new THREE.Vector3(1,-.7,1.3),distance=radius*2.7,target=center;
      if(name==='Front')direction.set(0,0,1);if(name==='Rear')direction.set(0,0,-1);if(name==='Profile')direction.set(1,0,0);
      if(name==='Optics detail'||name==='Structure detail'){target=new THREE.Vector3(...meta.anchors[name==='Optics detail'?'detail_a':'detail_b']);distance=craft==='jwst'?3.5:2.8;direction.set(.5,-.4,1);}
      if(name==='Structure detail'&&craft==='roman'){target.set(.5,-.2,2.1);distance=4.2;direction.set(1,-.4,-.7);}
      if(name.includes('detail')&&craft==='hubble')distance=5;
      if(name.includes('detail')&&craft==='iss'){distance=name==='Optics detail'?18:35;direction.set(.8,.6,1.3);}
      controls.target.copy(target);camera.position.copy(target).add(direction.normalize().multiplyScalar(distance));camera.zoom=1;
      if(camera instanceof THREE.OrthographicCamera)camera.zoom=30/(name.includes('detail')?4:radius*2.3);
      camera.lookAt(target);camera.updateProjectionMatrix();controls.update();
    }
    function setOrtho(value:boolean){const previous=camera;camera=value?orthographic:perspective;camera.position.copy(previous.position);camera.quaternion.copy(previous.quaternion);camera.up.copy(previous.up);controls.object=camera;if(value){const h=2*camera.position.distanceTo(controls.target)*Math.tan(perspective.getEffectiveFOV()*Math.PI/360);camera.zoom=30/h;}camera.updateProjectionMatrix();controls.update();}
    function frame(time:number) {
      const visible=index===0||split;if(!visible)return;
      if(last)frames.push(time-last);last=time;if(frames.length>300)frames.shift();
      controls.autoRotate=!!benchmark||slow;controls.autoRotateSpeed=benchmark?2:.4;controls.update();
      if(index===0&&zoomDemo){const t=Math.min(1,(time-zoomDemo.start)/24000);camera.position.copy(zoomDemo.target).addScaledVector(zoomDemo.direction,zoomDemo.distance*Math.pow(1500,t));camera.lookAt(zoomDemo.target);controls.target.copy(zoomDemo.target);if(t===1){zoomDemo.recorder.stop();zoomDemo=undefined;warnings.textContent='Slow zoom complete; WebM downloaded.';}}
      const d=camera.position.distanceTo(controls.target);camera.near=Math.max(.001,d*.00003);camera.far=Math.max(100,d*4+100);camera.updateProjectionMatrix();
      const origin:Vec3m=offset?[1,0,0]:[0,0,0];
      instance.update({craft,pose:{positionAu:origin,quaternion:[0,0,0,1]},originAu:origin,camera,viewport:{width,height},forcedLevel:forced});
      const radius=manifests[craft].bounds.sphere.radius,shadowExtent=Math.max(22,radius*1.2);
      sun.position.y=Math.max(40,radius*2);sun.shadow.camera.left=-shadowExtent;sun.shadow.camera.right=shadowExtent;sun.shadow.camera.top=shadowExtent;sun.shadow.camera.bottom=-shadowExtent;sun.shadow.camera.far=sun.position.y+radius*2;sun.shadow.camera.updateProjectionMatrix();
      scene.environment=studio?env.texture:null;fill.visible=ambient.visible=studio;scene.overrideMaterial=wire?wireMaterial:null;
      const start=performance.now();renderer.render(scene,camera);const renderMs=performance.now()-start;
      if(index===0&&instance.currentLevel!=='marker'){if(!firstVisible)firstVisible=time-selectionStarted;if(instance.currentLevel===0&&!fullDetail)fullDetail=time-selectionStarted;}
      if(index===0&&benchmark&&time-benchmark.start>=5000){benchmark.frames.push(frames.at(-1)??0);benchmark.render.push(renderMs);benchmark.maxCalls=Math.max(benchmark.maxCalls,renderer.info.render.calls);benchmark.maxTriangles=Math.max(benchmark.maxTriangles,renderer.info.render.triangles);}
      if(Math.floor(time/250)!==Math.floor((time-(frames.at(-1)??0))/250))stats.textContent=`${instance.currentLevel==='marker'?'MARKER':existingModel(craft)?'EXISTING MODEL':`LOD ${instance.currentLevel}`} → ${instance.requestedLevel} · ${Number.isFinite(instance.projectedPixels)?instance.projectedPixels.toFixed(0):'inside'} CSS px\n${renderer.info.render.triangles.toLocaleString()} tris · ${renderer.info.render.calls} calls\n${(instance.diagnostics.loadedBytes/1048576).toFixed(2)} MiB · p50 ${percentile(frames,.5).toFixed(1)} ms / p95 ${percentile(frames,.95).toFixed(1)} ms\n${camera.type} · ${studio?'ARTIFICIAL FILL + STUDIO REFLECTIONS':'SUN ONLY'}${offset?' · 1 AU origin':''}`;
    }
    function diagnostics(){const gl=renderer.getContext();const debug=gl.getExtension('WEBGL_debug_renderer_info');return {view:index,size:[width,height],pixelRatio:renderer.getPixelRatio(),gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unavailable',camera:camera.type,position:camera.position.toArray(),target:controls.target.toArray(),...instance.diagnostics,textureBytesEstimate:estimateModelTextureBytes(instance.object),memory:{...renderer.info.memory},drawCalls:renderer.info.render.calls,renderedTriangles:renderer.info.render.triangles,medianFrameMs:percentile(frames,.5),p95FrameMs:percentile(frames,.95),firstVisibleMs:firstVisible,fullDetailMs:fullDetail};}
    async function capture(name:string,keepPose=false){
      if(!alive)return;
      if(!keepPose)preset(name);frame(performance.now());
      for(let i=0;i<150&&alive&&instance.diagnostics.pending;i++)await new Promise(r=>setTimeout(r,40));
      if(!alive)return;
      const ratio=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(1920,1080,false);
      if(camera instanceof THREE.PerspectiveCamera)camera.aspect=1920/1080;
      else {camera.left=-15*1920/1080;camera.right=15*1920/1080;}
      camera.updateProjectionMatrix();renderer.render(scene,camera);
      const blob=await new Promise<Blob|null>(resolve=>renderer.domElement.toBlob(resolve));if(!alive)return;if(blob)download(`${craft}-${name.toLowerCase().replaceAll(' ','-')}.png`,blob);
      renderer.setPixelRatio(ratio);renderer.setSize(width,height);perspective.aspect=width/height;perspective.updateProjectionMatrix();orthographic.left=-15*width/height;orthographic.right=15*width/height;orthographic.updateProjectionMatrix();
    }
    function recordZoom(){if(zoomDemo)return;preset('Optics detail');const stream=renderer.domElement.captureStream(24),chunks:Blob[]=[];const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:6000000});const id=craft;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{if(alive)download(`${id}-slow-zoom.webm`,new Blob(chunks,{type:'video/webm'}));stream.getTracks().forEach(t=>t.stop());};recorder.start(1000);zoomDemo={start:performance.now(),distance:camera.position.distanceTo(controls.target),direction:camera.position.clone().sub(controls.target).normalize(),target:controls.target.clone(),recorder,stream,chunks};}
    function comparisonSize(pixels:number){preset('Three-quarter');const radius=manifests[craft].bounds.sphere.radius;const direction=camera.position.clone().sub(controls.target).normalize();if(camera instanceof THREE.PerspectiveCamera)camera.position.copy(controls.target).addScaledVector(direction,1080*radius/(pixels*Math.tan(camera.getEffectiveFOV()*Math.PI/360)));else camera.zoom=30*pixels/(2*radius*1080);camera.updateProjectionMatrix();controls.update();}
    preset(index?'Rear':'Three-quarter');
    return {pane,renderer,instance,preset,frame,diagnostics,capture,recordZoom,comparisonSize,setOrtho,isOrtho:()=>camera instanceof THREE.OrthographicCamera,dispose(){observer.disconnect();controls.dispose();instance.dispose();env.dispose();wireMaterial.dispose();renderer.dispose();renderer.forceContextLoss();pane.remove();}};
  }
  try {views.push(makeView(0));views.push(makeView(1));}catch(error){dispose();throw error;}
  views[0].pane.classList.add('active');views[1].pane.hidden=true;
  function syncCameraCheckbox(){host.querySelector<HTMLInputElement>('#ortho')!.checked=views[active].isOrtho();}
  function setCraft(id:CraftId){
    craft=id;firstVisible=fullDetail=0;selectionStarted=performance.now();host.querySelector('#craft-title')!.textContent=craftTitles[id];
    host.querySelector('#craft-picked')!.textContent='Select either view';
    const single=existingModel(id);
    host.querySelector('#craft-model-note')!.textContent=options.embedded?'Illustrative deployed configuration. Drag to orbit and scroll to zoom.':single?'Existing bundled model. Full geometry at all mesh distances; zoom out to a marker. Configuration and pointing are illustrative.':'Three authored levels of detail. Synthetic deployed pose.';
    const lod=host.querySelector<HTMLSelectElement>('#lod')!;
    lod.querySelector<HTMLOptionElement>('[value="0"]')!.textContent=single?'Full detail · existing asset':'LOD 0 · inspection';
    for(const level of ['1','2'])lod.querySelector<HTMLOptionElement>(`[value="${level}"]`)!.disabled=single;
    host.querySelector<HTMLButtonElement>('#capture-lods')!.disabled=single;
    if(single&&(forced===1||forced===2))setForced(undefined);
    host.querySelector<HTMLButtonElement>('[data-preset="Optics detail"]')!.textContent=id==='iss'?'Modules detail':id==='hubble'?'Aperture detail':'Optics detail';
    views.forEach((v,i)=>v.preset(i?'Rear':'Three-quarter'));
  }
  setCraft(craft);host.querySelector<HTMLSelectElement>('#craft')!.value=craft;
  if(params.get('view')==='structure')views[0].preset('Structure detail');
  function setForced(level:Level|undefined){forced=level;host.querySelector<HTMLSelectElement>('#lod')!.value=level===undefined?'auto':String(level);}
  setForced(forced);
  host.querySelector<HTMLSelectElement>('#craft')!.onchange=e=>setCraft((e.target as HTMLSelectElement).value as CraftId);
  host.querySelector<HTMLSelectElement>('#lod')!.onchange=e=>{const value=(e.target as HTMLSelectElement).value;forced=value==='auto'?undefined:value==='marker'?'marker':Number(value) as Level;};
  host.querySelector<HTMLSelectElement>('#lighting')!.onchange=e=>studio=(e.target as HTMLSelectElement).value==='studio';
  for(const button of host.querySelectorAll<HTMLButtonElement>('[data-preset]'))button.onclick=()=>views[active].preset(button.dataset.preset!);
  host.querySelector<HTMLInputElement>('#wire')!.onchange=e=>wire=(e.target as HTMLInputElement).checked;
  host.querySelector<HTMLInputElement>('#offset')!.onchange=e=>offset=(e.target as HTMLInputElement).checked;
  host.querySelector<HTMLInputElement>('#orbit')!.onchange=e=>slow=(e.target as HTMLInputElement).checked;
  host.querySelector<HTMLInputElement>('#ortho')!.onchange=e=>views[active].setOrtho((e.target as HTMLInputElement).checked);
  host.querySelector<HTMLInputElement>('#split')!.onchange=e=>{split=(e.target as HTMLInputElement).checked;views[1].pane.hidden=!split;viewHost.classList.toggle('split',split);if(!split)active=0;syncCameraCheckbox();};
  host.querySelector<HTMLButtonElement>('#benchmark')!.onclick=()=>{if(!firstVisible)selectionStarted=performance.now();setForced(0);slow=false;wire=false;split=false;views[1].pane.hidden=true;viewHost.classList.remove('split');const ratio=views[0].renderer.getPixelRatio();viewHost.style.width=`${1920/ratio}px`;viewHost.style.height=`${1080/ratio}px`;viewHost.style.alignSelf='center';viewHost.style.justifySelf='center';views[0].preset('Three-quarter');benchmark={start:performance.now(),frames:[],render:[],craft,maxCalls:0,maxTriangles:0};warnings.textContent='1920 × 1080 render. Warming up 5 seconds, then measuring a repeatable 30-second orbit…';};
  host.querySelector<HTMLButtonElement>('#save-image')!.onclick=()=>views[active].renderer.domElement.toBlob(b=>{if(b)download(`${craft}-view${active+1}.png`,b);});
  host.querySelector<HTMLButtonElement>('#capture-set')!.onclick=async()=>{const previous=forced;setForced(0);slow=false;warnings.textContent='Capturing six matching browser views at 1920 × 1080…';for(const name of ['Front','Rear','Profile','Three-quarter','Optics detail','Structure detail']){if(!alive)return;await views[0].capture(name);}if(!alive)return;views[0].preset('Three-quarter');setForced(previous);warnings.textContent='Six review angles downloaded.';};
  host.querySelector<HTMLButtonElement>('#capture-lods')!.onclick=async()=>{const previous=forced;slow=false;for(const [size,levels] of [[500,[0,1]],[150,[0,2]]] as const){if(!alive)return;views[0].comparisonSize(size);for(const level of levels){if(!alive)return;setForced(level);await views[0].capture(`lod${level}-at${size}`,true);}}if(!alive)return;setForced(previous);views[0].preset('Three-quarter');warnings.textContent='Matching 500 px and 150 px LOD comparisons downloaded.';};
  host.querySelector<HTMLButtonElement>('#zoom-video')!.onclick=()=>{setForced(undefined);slow=false;views[0].recordZoom();warnings.textContent='Recording a slow zoom from optics to marker. WebM downloads after 24 seconds.';};
  function report(){return {date:new Date().toISOString(),userAgent:navigator.userAgent,devicePixelRatio,assetRevisions:Object.fromEntries(Object.entries(manifests).map(([id,m])=>[id,{revision:m.revision,lods:m.lods.map(l=>({level:l.level,sha256:l.sha256}))}])),renderer:{antialias:true,logarithmicDepthBuffer:true,output:'sRGB',toneMapping:'None',exposure:1,shadows:'preview-only PCFSoft 2048',studio},syntheticOriginAu:offset?[1,0,0]:[0,0,0],views:views.filter((_,i)=>!i||split).map(v=>v.diagnostics()),pool:pool.diagnostics,errors,measurements:results,requests:performance.getEntriesByType('resource').map(e=>e.name),textureMemoryEstimateFormat:'RGBA8 including mipmaps, excluding preview environment/shadows; see per-view textureBytesEstimate'};}
  host.querySelector<HTMLButtonElement>('#report')!.onclick=()=>download(`${craft}-diagnostics.json`,new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}));
  host.querySelector<HTMLButtonElement>('#cycles')!.onclick=async()=>{const samples=[];for(let i=0;i<10;i++){if(!alive)return;setCraft(available[i%available.length]);host.querySelector<HTMLSelectElement>('#craft')!.value=craft;setForced(0);await new Promise(r=>setTimeout(r,700));if(!alive)return;setForced('marker');await new Promise(r=>setTimeout(r,300));if(!alive)return;samples.push({cycle:i,pool:pool.diagnostics,views:views.map(v=>v.diagnostics().memory)});}results.push({switchCycles:samples});warnings.textContent='Completed 10 switch / zoom cycles. Download diagnostics for resource counts.';setForced(undefined);};
  if(options.embedded){
    for(const id of ['lod','wire','offset'])host.querySelector(`#${id}`)!.closest('label')!.classList.add('craft-development');
    for(const id of ['benchmark','cycles','report','capture-set','capture-lods','zoom-video'])host.querySelector(`#${id}`)!.classList.add('craft-development');
  }
  function animate(time:number){if(!alive)return;views.forEach(v=>v.frame(time));if(benchmark&&time-benchmark.start>=35000){results.push({craft:benchmark.craft,warmupSeconds:5,orbitSeconds:30,samples:benchmark.frames.length,medianFrameMs:percentile(benchmark.frames,.5),p95FrameMs:percentile(benchmark.frames,.95),medianRenderSubmissionMs:percentile(benchmark.render,.5),maxDrawCalls:benchmark.maxCalls,maxRenderedTriangles:benchmark.maxTriangles,diagnostics:views[0].diagnostics()});benchmark=undefined;viewHost.removeAttribute('style');warnings.textContent='Orbit measurement complete. Download diagnostics for measured results.';}raf=requestAnimationFrame(animate);}
  raf=requestAnimationFrame(animate);
  window.addEventListener('pagehide',dispose,{once:true});
  options.signal?.addEventListener('abort',dispose,{once:true});
  if(options.signal?.aborted)dispose();
  return dispose;
}
