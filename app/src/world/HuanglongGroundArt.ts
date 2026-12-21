import type {Mesh} from 'three';
import {MathUtils} from 'three';

const {sin,cos,abs,max,min}=Math;
const {smoothstep:ramp}=MathUtils;

// The plateau is a single-valued height field, unlike the overhanging cliff
// batches. Selecting a projection per shared vertex blends unrelated axes
// across some of its triangles; the outer bank then turns into long streaks.
// Reuse the existing patina UV and vertex-colour buffers, once at construction.
export function finishGorgeFloor(floor:Mesh,scale:number){
 const {position:p,normal:n,uv,color}=floor.geometry.attributes;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  // Leave the paved apron, walkways and the actors' marks alone.
  const edge=max(ramp(abs(x),24,43),ramp(-z,43,51),ramp(z,39,56));
  if(!edge){
   uv.setXY(i,x/scale,z/scale);
   continue;
  }
  // One continuous XZ chart. Small bounded bends break up the repeated
  // tile without ever sampling a different projection on a steep slope.
  const drift=.29*x+.23*z+.65*sin(.34*z-.17*x);
  const curl=.28*z-.19*x+.59*cos(.15*z+.33*x);
  uv.setXY(i,(x+.46*edge*sin(drift))/scale,(z+.38*edge*cos(curl))/scale);
  const y=p.getY(i),steep=1-min(1,abs(n.getY(i)));
  const vein=1-abs(sin(.42*z+.19*x+.61*y+.7*sin(curl)));
  const cut=ramp(vein,.58,.99),slate=ramp(steep,.025,.46);
  const wash=.5+.24*sin(drift*1.37)+.16*cos(1.6*curl)+.1*sin(.62*x+.73*z);
  // Slate and moss at the mountain foot; warm bands under raking sun
  // should break up against the grain instead of mirroring the ridge.
  const chip=.5+.5*sin(x*2.41+1.57*z+.84*sin(2.71*z));
  const stria=1-abs(sin(.76*x+.46*z+.42*y+.71*sin(.58*z)));
  const breakage=.23+.22*wash+.55*chip+.84*ramp(stria,.63,.94);
  const moss=(1-slate)*ramp(wash,.34,.89);
  const light=breakage*(.64+.31*wash+.61*cut)*(1-.17*slate);
  const patch=edge;
  color.setXYZ(i,
   color.getX(i)*(1-patch)+patch*light*(.124-.071*moss),
   color.getY(i)*(1-patch)+patch*light*(.174+.026*moss),
   color.getZ(i)*(1-patch)+patch*light*(.178-.096*moss));
 }
}

