import { startInspector } from './spacecraft-inspector';
const host = document.getElementById('app')!;
void startInspector(host).catch(error => {host.textContent=`Spacecraft inspection could not start: ${error}`;console.error(error);});
