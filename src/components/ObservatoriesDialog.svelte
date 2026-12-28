<script lang="ts">
 import {onMount,tick} from 'svelte';
 import {mountInspector} from '../lib/spacecraft/mount-inspector';
 import {inspectionVisible} from '../lib/spacecraft/inspection-ui';
 import type {CraftId} from '../lib/spacecraft/lod';
 let {craft,onclose}:{craft:CraftId;onclose():void}=$props();
 let dialog:HTMLDialogElement,host:HTMLDivElement;
 let loading=$state(true),error=$state('');
 onMount(()=>{
  let active=true;
  const returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  dialog.showModal();inspectionVisible.set(true);
  const mount=mountInspector(host,{craft,embedded:true,onClose:()=>dialog.close()});
  void mount.ready.then(async()=>{if(!active)return;loading=false;await tick();if(active)host.querySelector<HTMLElement>('.craft-back')?.focus();}).catch(cause=>{if(active){loading=false;error=`Could not open the spacecraft view: ${(cause as Error).message}`;}});
  return()=>{active=false;mount.dispose();inspectionVisible.set(false);if(dialog.open)dialog.close();returnFocus?.focus({preventScroll:true});};
 });
</script>

<dialog class="observatories-dialog" aria-label="Observatories" bind:this={dialog} onclose={onclose}>
 <div class="observatories-host" bind:this={host}></div>
 {#if loading||error}
  <div class="observatory-message">
   <h1>Observatories</h1><p role={error?'alert':'status'}>{error||'Preparing spacecraft inspection…'}</p>
   <button onclick={()=>dialog.close()}>Back to model</button>
  </div>
 {/if}
</dialog>

<style>
 .observatories-dialog{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#050a10;color:#dbe5ed;overflow:hidden;}
 .observatories-dialog::backdrop{background:#050a10;}
 .observatories-host{width:100%;height:100%;}
 .observatory-message{position:absolute;inset:0;z-index:1100;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:15px;background:#050a10;padding:30px;text-align:center;}
 h1{font-size:25px;font-weight:450;}p{max-width:520px;line-height:1.6;}
</style>
