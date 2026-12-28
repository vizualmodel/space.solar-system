import {writable} from 'svelte/store';
// Transient UI only: never part of SimulationState or a saved session.
export const inspectionVisible=writable(false);
