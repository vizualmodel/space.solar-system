import test from 'node:test';
import assert from 'node:assert/strict';
import {mountInspector} from '../src/lib/spacecraft/mount-inspector';
import {observatories} from '../src/lib/spacecraft/catalog';

const host={} as HTMLElement;
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(r=>resolve=r);return {promise,resolve};}

test('Observatories offers all four spacecraft with distinct accessible names',()=>{
  assert.deepEqual(observatories.map(c=>c.id),['jwst','roman','hubble','iss']);
  assert.equal(new Set(observatories.map(c=>c.title)).size,4);
  for(const entry of observatories)assert.ok(entry.label&&entry.title&&entry.description);
});

test('closing before the lazy import resolves does not create a renderer',async()=>{
  let starts=0;
  const module=deferred<{startInspector():Promise<()=>void>}>();
  const mounted=mountInspector(host,{},()=>module.promise);
  mounted.dispose();module.resolve({startInspector:async()=>{starts++;return ()=>{};}});
  await mounted.ready;assert.equal(starts,0);
});

test('closing during initialization aborts loading and disposes a late renderer once',async()=>{
  const initialization=deferred<()=>void>();let disposals=0,signal:AbortSignal|undefined;
  const mounted=mountInspector(host,{craft:'roman'},async()=>({startInspector:async(received,options)=>{
    assert.equal(received,host);assert.equal(options?.craft,'roman');signal=options?.signal;
    return initialization.promise;
  }}));
  await Promise.resolve();assert.ok(signal);assert.equal(signal.aborted,false);
  mounted.dispose();assert.equal(signal.aborted,true);
  initialization.resolve(()=>disposals++);await mounted.ready;mounted.dispose();assert.equal(disposals,1);
});

test('closing an initialized inspector releases it once',async()=>{
  let disposals=0;
  const mounted=mountInspector(host,{},async()=>({startInspector:async()=>()=>disposals++}));
  await mounted.ready;mounted.dispose();mounted.dispose();assert.equal(disposals,1);
});

test('initialization errors reach the dialog without preventing close',async()=>{
  const mounted=mountInspector(host,{},async()=>({startInspector:async()=>{throw Error('WebGL unavailable');}}));
  await assert.rejects(mounted.ready,/WebGL unavailable/);assert.doesNotThrow(()=>mounted.dispose());
});
