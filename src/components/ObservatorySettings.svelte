<script lang="ts">
 import {Camera,Box} from 'lucide-svelte';
 import {observatories} from '../lib/spacecraft/catalog';
 import type {CraftId} from '../lib/spacecraft/lod';
 import type {ViewConfig} from '../lib/simulation-state';
 import {simulationState,updateView} from '../lib/store';
 import {observatoryAvailable,observatoryFocusPatch} from '../lib/spacecraft/actions';
 import {observatoryEnabled,observatoryVisibilityPatch} from '../lib/spacecraft/visibility';
 import ObjectInfoButton from './ObjectInfoButton.svelte';
 let {view,oninspect}:{view:ViewConfig;oninspect(id:CraftId):void}=$props();
</script>

<p class="hint">Visit an observatory in space, learn about it, or inspect its model.</p>
<div class="observatory-list">
 {#each observatories as craft}
  {@const available=observatoryAvailable(craft.id,$simulationState.time)}
  <div class="observatory-entry">
   <label class="observatory-toggle"><input type="checkbox" aria-label={`Show ${craft.title} in this view`} checked={observatoryEnabled(view,craft.id)} onchange={e=>updateView(view.id,observatoryVisibilityPatch(view,craft.id,e.currentTarget.checked))}/><span class="observatory-name"><strong>{craft.label}</strong><small>{craft.description}</small>{#if !available}<small class="not-launched">Not yet launched at this date</small>{/if}</span></label>
   <div class="observatory-actions">
    <button title={available?`Close-up of ${craft.title}`:`${craft.title} has not launched at this date`} aria-label={`Close-up of ${craft.title}`} disabled={!available} onclick={()=>updateView(view.id,observatoryFocusPatch(view,craft.id,$simulationState.time))}><Camera size={14}/></button>
    <ObjectInfoButton id={craft.id}/>
    <button title={`Inspect ${craft.title} model`} aria-label={`Inspect ${craft.title} model`} onclick={()=>oninspect(craft.id)}><Box size={14}/></button>
   </div>
  </div>
 {/each}
</div>
<p class="hint">Checkboxes show or hide spacecraft, labels and paths in this view. The camera icon shows and follows its spacecraft at true size.</p>
<p class="hint">Webb and Roman travel with Earth around the Sun near L2. A tracking camera keeps its spacecraft centred; use a Sun-centred view to see the motion. The model inspector uses an independent pose.</p>

<style>
 .observatory-list{display:grid;gap:7px;}
 .observatory-entry{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:9px 0;gap:6px;border-bottom:1px solid var(--line);}
 .observatory-name{display:grid;gap:4px;min-width:0;}
 .observatory-toggle{display:flex;align-items:flex-start;gap:7px;min-width:0;flex:1;cursor:pointer;}
 .observatory-toggle input{flex-shrink:0;margin:1px 0 0;}
 .observatory-actions{display:flex;align-items:center;flex-shrink:0;gap:1px;}
 .observatory-actions button{padding:5px;}
 strong{font-size:11px;font-weight:500;line-height:1.4;}
 small{font-size:10px;line-height:1.4;color:var(--muted);}
 .not-launched{color:var(--gold);}
 .observatory-entry :global(svg){flex-shrink:0;}
</style>
