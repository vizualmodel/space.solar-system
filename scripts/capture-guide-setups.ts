// Reproduce the bundled Guide recipes through Solar's authoritative setup functions.
import {writeFileSync} from 'node:fs';
import {defaultSimulationState,validateSimulationState} from '../src/lib/simulation-state';
import {spainEclipseState} from '../src/lib/eclipse-camera';
import {issCloseUp} from '../src/lib/satellite-demo';
import {satelliteSnapshots} from '../src/lib/satellites';
function write(id:string,state:unknown) {
  const recipe={kind:'state',state:validateSimulationState(state),observation:{from:'earth',to:'mars',charts:false}};
  writeFileSync(new URL(`../src/guide/content/${id}/setup.json`,import.meta.url),JSON.stringify(recipe,null,2)+'\n');
}
const iss=defaultSimulationState();
iss.time=satelliteSnapshots.iss.epoch;iss.name='ISS close-up';
write('iss-close-up',issCloseUp(iss,iss.active));
const eclipse=defaultSimulationState();
eclipse.name='Northern Spain eclipse · 12 August 2026';
eclipse.start=Date.parse('2026-08-12T00:00:00Z');eclipse.end=Date.parse('2026-08-13T00:00:00Z');
eclipse.time=eclipse.start;eclipse.speed=1/1440;
const pair=spainEclipseState(eclipse),ground=pair.views[1];
const generatedId=ground.id;ground.id='oviedo';pair.active=ground.id;
if(pair.layout.kind==='split')pair.layout.children=pair.layout.children.map(node=>node.kind==='view'&&node.id===generatedId?{...node,id:ground.id}:node);
write('northern-spain-eclipse',pair);
