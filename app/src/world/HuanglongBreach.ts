/** Stage coordinates in the compact Huanglong map, not original distances.
 * There is no navmesh change or hidden enemy position in this module. */
export const BREACH_X=3.8;
export const BREACH_Z=[-29,-24,-19,-14,-9,-4] as const;
export const BREACH_RADIUS=2.10;
export const BREACH_FEATHER=.14;
export type BreachRadii=Readonly<[number,number,number,number,number,number]>;

/** An invalid input is a sealed view, not a partial opening or a route. */
export function fillBreachRadii(input:readonly number[]|undefined,out:Float32Array){
 out.fill(0);
 if(!input||input.length!==BREACH_Z.length||!BREACH_Z.every((_z,i)=>Number.isFinite(input[i])))return 0;
 let count=0;
 for(let i=0;i<BREACH_Z.length;i++){
  const r=Math.max(0,Math.min(BREACH_RADIUS,input[i]));
  if(r>1e-4){out[i]=r;count++;}
 }
 return count;
}
