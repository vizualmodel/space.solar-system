import type {CraftId} from './lod';

export const observatories:readonly {id:CraftId;label:string;title:string;description:string}[]=[
  {id:'jwst',label:'James Webb',title:'James Webb Space Telescope',description:'Segmented mirror and five-layer sunshield'},
  {id:'roman',label:'Nancy Grace Roman',title:'Nancy Grace Roman Space Telescope',description:'Telescope, aperture cover and solar shield'},
  {id:'hubble',label:'Hubble',title:'Hubble Space Telescope',description:'Telescope body and solar arrays'},
  {id:'iss',label:'International Space Station',title:'International Space Station',description:'Station modules, truss and solar arrays'},
];
