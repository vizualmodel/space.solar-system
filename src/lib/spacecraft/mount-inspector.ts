import type {InspectorOptions} from './inspector';

type InspectorModule={startInspector(host:HTMLElement,options?:InspectorOptions):Promise<()=>void>};
/** Load the renderer only after an explicit Inspect action. Both import and
 * initialization may finish after the dialog closes; clean up either race. */
export function mountInspector(host:HTMLElement,options:InspectorOptions,load:()=>Promise<InspectorModule>=()=>import('./inspector')){
  const controller=new AbortController();let cleanup:(()=>void)|undefined;
  const ready=load().then(module=>controller.signal.aborted?undefined:module.startInspector(host,{...options,signal:controller.signal})).then(dispose=>{
    if(controller.signal.aborted)dispose?.();else cleanup=dispose;
  });
  return {ready,dispose(){if(controller.signal.aborted)return;controller.abort();cleanup?.();cleanup=undefined;}};
}
