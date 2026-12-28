import {AU,type DeepSpaceId} from '../catalog';
import {DAY,type Vec3} from '../ephemeris';

/** Dates and destinations: ESA Webb fact sheet and NASA Roman launch/FAQ.
 * Halo phase, amplitudes and transfer curves below are authored illustrations. */
export const deepSpaceMissions={
  jwst:{launch:Date.parse('2021-12-25T12:20:00Z'),source:'https://esawebb.org/about/general/fact-sheet/',transferDays:30,phase:0,periodDays:180,alongKm:100000,acrossKm:400000,verticalKm:200000},
  roman:{launch:Date.parse('2026-08-30T11:26:00Z'),source:'https://science.nasa.gov/mission/roman-space-telescope/roman-launch/',transferDays:90,phase:2.1,periodDays:180,alongKm:80000,acrossKm:300000,verticalKm:150000},
} as const;
export function isDeepSpaceId(id:string):id is DeepSpaceId{return id==='jwst'||id==='roman';}
export function deepSpaceAvailable(id:DeepSpaceId,time:number){return Number.isFinite(time)&&time>=deepSpaceMissions[id].launch;}
/** Physical J2000 ecliptic AU, independent of body magnification/moon spread.
 * A smooth outward transfer joins an illustrative moving halo near Sun–Earth L2.
 * No navigation ephemeris, manoeuvres or deployment sequence is reconstructed. */
export function deepSpacePosition(id:DeepSpaceId,time:number,earth:Vec3,sun:Vec3=[0,0,0]):Vec3|null{
  if(!deepSpaceAvailable(id,time))return null;
  const m=deepSpaceMissions[id],elapsed=(time-m.launch)/DAY;
  const radial=earth.map((v,i)=>v-sun[i]),length=Math.hypot(...radial);
  if(!Number.isFinite(length)||length<1e-9)return null;
  const r=radial.map(v=>v/length),horizontal=Math.hypot(r[0],r[1]);
  const t=horizontal>1e-9?[-r[1]/horizontal,r[0]/horizontal,0]:[1,0,0];
  const n=[r[1]*t[2]-r[2]*t[1],r[2]*t[0]-r[0]*t[2],r[0]*t[1]-r[1]*t[0]];
  const phase=2*Math.PI*elapsed/m.periodDays+m.phase;
  const progress=Math.min(1,elapsed/m.transferDays),blend=progress*progress*(3-2*progress);
  // Begin above the surface so the deployed illustrative model is never inside Earth.
  const distance=7000+(1500000+m.alongKm*Math.cos(phase)-7000)*blend;
  return earth.map((v,i)=>v+(distance*r[i]+blend*(m.acrossKm*Math.sin(phase)*t[i]+m.verticalKm*Math.sin(2*phase)*n[i]))/AU) as Vec3;
}
export function withDeepSpacePositions(positions:Record<string,Vec3>,time:number){
  if(!positions.earth)return positions;
  let result=positions;
  for(const id of ['jwst','roman'] as const){
    const position=deepSpacePosition(id,time,positions.earth,positions.sun);
    if(position){if(result===positions)result={...positions};result[id]=position;}
    else if(id in result){if(result===positions)result={...positions};delete result[id];}
  }
  return result;
}
