import type {Mesh,BufferAttribute} from 'three';
import {type Point,type StoneBatch} from './HuanglongGeometry';

type Side='bank'|'nose';
type Tri=readonly [a:Point,b:Point,c:Point];
type Range=readonly [number,number,number,number,number,number];
type Plate=readonly [z:number,y:number,zr:number,yr:number,prominence:number,slope:number,variant:number];
const extents:Record<Side,Range>={bank:[-45,-22,25,38,-42,-22],nose:[-17.4,-8.2,22,27,-35.4,-26.9]};
const plates:Record<Side,readonly Plate[]>={
  // Joint-bounded, overlapping schist beds; not continuous painted stripes.
  bank:[[-32.2,32.05,2.04,.74,.80,.12,2],[-29.5,29.85,2.04,.74,.80,.12,2],[-33.02,32.45,1.58,.63,.61,.19,1]],
  nose:[[-31.6,24.98,1.28,.378,.3968,.10,2],[-30.92,24.41,1.02,.352,.3812,.10,2]]
};
const {abs,max,min,sin,cos,PI}=Math;
const inside=(v:number,a:number,b:number)=>v>=a&&v<=b;

// Intersect only the local, already finished triangles. Rock fingers can be
// wider than the collider or overhang it; sampling the player height or
// AABB here puts the edging in the air. All work is at scene construction.
function localFaces(mesh:Mesh,box:Range):Tri[]{
 const p=mesh.geometry.getAttribute('position') as BufferAttribute|undefined,out:Tri[]=[];
 if(!p)return out;
 const index=mesh.geometry.index,ix=(i:number)=>index?index.getX(i):i;
 const get=(i:number):Point=>[p.getX(ix(i)),p.getY(ix(i)),p.getZ(ix(i))];
 const n=index?index.count:p.count;
 for(let i=0;i+2<n;i+=3){
  const t=ix(i),u=ix(i+1),v=ix(i+2),a=p.getX(t),b=p.getX(u),c=p.getX(v);
  if(max(a,b,c)<box[0]||min(a,b,c)>box[1])continue;
  if(max(p.getY(t),p.getY(u),p.getY(v))<box[2]||min(p.getY(t),p.getY(u),p.getY(v))>box[3])continue;
  if(max(p.getZ(t),p.getZ(u),p.getZ(v))<box[4]||min(p.getZ(t),p.getZ(u),p.getZ(v))>box[5])continue;
  out.push([get(i),get(i+1),get(i+2)]);
 }
 return out;
}
function surface(tris:readonly Tri[],along:0|1,u:number,z:number,limits:Range){
 const i=along===0?1:0;let hi=-Infinity;
 for(const [a,b,c] of tris){
  const dy=b[i]-a[i],dz=b[2]-a[2],ey=c[i]-a[i],ez=c[2]-a[2],den=dy*ez-dz*ey;
  if(abs(den)<1e-7)continue;
  const t=((u-a[i])*ez-(z-a[2])*ey)/den,v=(dy*(z-a[2])-dz*(u-a[i]))/den;
  if(t<-.00001||v<-.00001||t+v>1.00001)continue;
  const h=a[along]+t*(b[along]-a[along])+v*(c[along]-a[along]);if(inside(h,limits[along*2],limits[along*2+1]))hi=max(hi,h);
 }
 return hi;
}
const outline=[
 [-1,-.11],[-.76,-.62],[-.28,-.91],[.32,-.72],[.85,-.50],[1,-.04],[.69,.59],[.27,.79],[-.35,.60],[-.77,.35]
] as const;
function formPlate(b:StoneBatch,tris:Tri[],side:Side,v:Plate,low:boolean){
 const [z,y,rz,ry,reach,tilt,seed]=v,box=extents[side];
 const f=(u:number,w:number,h:number)=>{const zz=z+u*rz,yy=y+w*ry+tilt*u*rz;const x=surface(tris,0,yy,zz,box);
  return Number.isFinite(x)?[x+h,yy,zz] as Point:undefined;};
 const root=f(.04,.10,reach*.97);if(!root)return 0;
 const hull=low?outline.filter((_,i)=>i!==2&&i!==4&&i!==8):outline;
 const edges=hull.map(([u,v],i)=>{
  const k=.84+.10*sin(i*2.87+seed);
  // Rim lies a few centimetres inside the original rock. Crest and flank
  // converge at broken corners, giving the field a face, a heel and a shadow.
  const toe=f(u,v,-.047),facet=f(u*k+.06,v*(.63+.12*cos(i+seed))+.12,reach*(.46+.17*u+.22*sin(i*1.71+seed)));
  return {toe,facet};
 });
 const skin=side==='bank'?0x686e61:0x616b5b,inner=side==='bank'?0x697361:0x646e60;
 // All sampled corners must belong to ONE continuous support surface.
 // An edge at the silhouette can hit the next ridge six metres away, even
 // when the two crest samples are neighbours. Rendering only the 'good'
 // fan triangles there leaves a hairline hanging across the valley.
 const maxEdge=side==='bank'?3.25:2.10,ok=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<=maxEdge;
 for(let i=0;i<edges.length;i++){
  const a=edges[i],c=edges[(i+1)%edges.length];if(!a.toe||!c.toe||!a.facet||!c.facet)return 0;
  if(!ok(a.toe,a.facet)||!ok(a.toe,c.toe)||!ok(a.facet,c.toe)||!ok(a.facet,c.facet)||!ok(root,a.facet))return 0;
  if(abs(a.facet[0]-c.facet[0])>rz*1.04+.36||abs(root[0]-(a.facet[0]+c.facet[0])*.5)>rz*1.18+.72)return 0;
 }
 let n=0;
 for(let i=0;i<edges.length;i++){
  const a=edges[i],b0=edges[(i+1)%edges.length];if(!a.toe||!b0.toe||!a.facet||!b0.facet)continue;
  const f=.86+.10*sin(2*i+.45*seed),upper=.5+.5*Math.min(1,Math.max(-1,(a.facet[1]+b0.facet[1]-2*y)/(2*ry)));
  // All three faces share a rock hue; dryness follows exposure, not a uniform
  // cream-coloured cap. Large facets carry the form even under the battle fog.
  b.tri(a.toe,a.facet,b0.toe,skin,f*.90,f*(.94+.15*upper),f*.92);
  b.tri(a.facet,b0.facet,b0.toe,skin,f*(.94+.15*upper),f*(.94+.13*upper),f*.91);
  b.tri(a.facet,root,b0.facet,inner,f*(.93+.16*upper),1.04,f*(.93+.16*upper));n+=3;
 }
 return n;
}
// One low, asymmetric patch on the outside of the nearest crest. Roots
// lie on actual bedrock; it is deliberately below the two airborne actors.
function hardyGrowth(b:StoneBatch,tris:Tri[],side:Side,low:boolean){
 const box=extents[side],spots=side==='bank'?[[-33.75,-30.2,.95],[-32.05,-31.7,.61]]:[[-13.8,-32.1,.68],[-11.82,-30.98,.41]];
 let rooted=0;
 for(const [idx,[x,z,scale]] of spots.entries()){
  if(low&&idx===1)continue;
  const top=surface(tris,1,x,z,box);
  if(!Number.isFinite(top)||(side==='bank'&&top<32)||(side==='nose'&&(top<24.1||top>26.8)))continue;
  const root:Point=[x,top-.042,z];
  const sprouts=low?3:5;
  for(let i=0;i<sprouts;i++){
   const a=i*2.4+idx*.35,dx=.69*cos(a)+.52,dz=.5*sin(a)-.20,h=(.50+.11*i)*scale;
   const bend:Point=[x+dx*scale*.26,top+h*.48,z+dz*scale*.26];
   const end:Point=[x+dx*scale*.77,top+h*.82,z+dz*scale*.64];
   b.beam(root,bend,.033*scale,0x4a4739,.024*scale,3);
   b.beam(bend,end,.024*scale,0x554e3c,.007*scale,3);
   const wide=scale*(.30+.032*i);
   const rim:Point[]=Array.from({length:4},(_,k)=>[end[0]+wide*cos(.55+k*PI/2),end[1],end[2]+.64*wide*sin(.55+k*PI/2)]);
   const tip:Point=[end[0]+wide*.28,end[1]+wide*.37,end[2]-wide*.13],under:Point=[end[0],end[1]-wide*.26,end[2]];
   for(let k=0;k<4;k++){b.tri(rim[k],rim[(k+1)%4],tip,side==='bank'?0x52634b:0x52634d,.83,.90,1.19);b.tri(rim[(k+1)%4],rim[k],under,0x354235,.82,.77,.66);}
  }
  rooted++;
 }
 return rooted;
}
export function attachWestShelves(b:StoneBatch,mesh:Mesh,side:Side,low:boolean){
 const tris=localFaces(mesh,extents[side]);
 const cuts=plates[side].slice(0,low?2:undefined);
 let faces=0;for(const cut of cuts)faces+=formPlate(b,tris,side,cut,low);
 return {stoneFaces:faces,rooted:hardyGrowth(b,tris,side,low),sampleFaces:tris.length};
}
