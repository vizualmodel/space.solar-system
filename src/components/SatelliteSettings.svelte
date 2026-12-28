<script lang="ts">
 import { updateView } from '../lib/store';
 import type { ViewConfig } from '../lib/simulation-state';
 import {population,populationGroups,populationLabels,populationCounts,populationMatches,populationFetchedAt} from '../lib/population';
 let {view}:{view:ViewConfig}=$props();
 const enabled=$derived(view.populationGroups??[]);
 const count=$derived(population.filter(row=>populationMatches(row,enabled)).length);
 let search=$state('');
 const matches=$derived(search.trim()?population.filter(row=>populationMatches(row,enabled)&&(row.name.toLowerCase().includes(search.trim().toLowerCase())||String(row.id).includes(search.trim()))).slice(0,8):[]);
 function toggleGroup(group:typeof populationGroups[number]){updateView(view.id,{populationGroups:enabled.includes(group)?enabled.filter(g=>g!==group):[...enabled,group],populationSelection:null});}
</script>

<h4>Satellite populations</h4>
{#each populationGroups as group}
 <div class="body-row"><label><input type="checkbox" checked={enabled.includes(group)} onchange={()=>toggleGroup(group)}/>{populationLabels[group]} <strong>{populationCounts[group].toLocaleString('en-GB')}</strong></label></div>
{/each}
<p class="hint">{count.toLocaleString('en-GB')} unique satellites enabled · {population.length.toLocaleString('en-GB')} in cache. Filters combine; Starlink is included in LEO and GPS in navigation.</p>
{#if enabled.length}
 <label class="search-label" for={`satellite-search-${view.id}`}>Find an enabled satellite</label>
 <input class="satellite-search" id={`satellite-search-${view.id}`} type="search" placeholder="Name or NORAD ID" bind:value={search}/>
 {#if search.trim()}
  <div class="search-results">{#each matches as row}<button onclick={()=>updateView(view.id,{populationSelection:row.id})}>{row.name} <small>#{row.id}</small></button>{:else}<p class="hint">No matching satellite in the enabled layers.</p>{/each}</div>
 {/if}
{/if}
<p class="hint">CelesTrak OMM cache · {new Date(populationFetchedAt).toISOString().slice(0,10)}. LEO: active catalogue, apogee ≤2,000 km. Navigation: GNSS orbits between 2,000 and 35,786 km. Dots use physical distances. Click a dot for its orbit and details. Beyond ±3 days of its epoch, the orbit is illustrative, including satellites not yet launched at the displayed date.</p>

<style>
 .body-row{align-items:flex-start;}.body-row label{font-size:10px;line-height:1.5;min-width:0;}
 .search-label{display:block;font-size:11px;margin:10px 0 5px;}.satellite-search{box-sizing:border-box;width:100%;padding:7px;background:var(--panel,#101920);color:inherit;border:1px solid #3b505b;border-radius:4px;}.search-results{display:flex;flex-direction:column;gap:3px;margin:6px 0;}.search-results button{text-align:left;font-size:11px;padding:6px;}.search-results small{color:#a1afbe;}
</style>
