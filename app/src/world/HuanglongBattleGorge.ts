import * as T from 'three';
import type {Collider} from '../types';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';
import {dressStone} from './HuanglongPatina';
import {addHuanglongPass} from './HuanglongPass';
import {attachWestShelves} from './HuanglongWestShelves';
import {foldFarSaddles,HorizonBands} from './HuanglongFarSaddle';
import {cliffBody,cliffPines,exposedCliffMaterial} from './HuanglongCliffArt';

type Terrain=(x:number,z:number)=>number;
type Face=Readonly<{x:number;z:number;wide:number;long:number;high:number;angle:number;seed:number}>;
const {sin,cos,PI,abs,max,min}=Math;
const flank=(x:number,z:number,wide:number,long:number,high:number,angle:number,seed:number):Face=>
 ({x,z,wide,long,high,angle,seed});

// The ascent on stone and the later aerial encounter share these world
// coordinates. Nothing in the guarded air space is a floor or new target.
export const HUANGLONG_GORGE={
 approach:{x0:-5.08,x1:5.08,z0:-29.4,z1:0},
 clear:{x0:-6.7,x1:7.1,y0:44.8,y1:51.5,z0:-37.2,z1:-21.3},
} as const;

const shelf=[
 flank(-10.36,-14.05,2.59,3.17,2.52,.11,926),
 flank(9.63,-15.05,2.12,3.21,2.13,-.28,942),
 flank(-12.83,-19.39,4.74,5.49,4.44,-.24,125),
 flank(11.60,-23.17,3.70,6.68,3.84,.27,798),
 flank(-12.72,-30.88,4.05,4.74,4.90,.10,497),
 flank(15.25,-35.1,5.07,5.24,4.02,-.31,654),
 flank(8.31,-32.62,1.22,3.16,2.36,.17,764),
] as const;

// Broken ledges make the valley read as a cut out of the flank of the
// mountain rather than an isolated platform in empty sky.
const shoulders=[
 flank(-38.9,-17.92,8.12,15.40,14.61,-.13,911),
 flank(-46.3,-27.37,8.71,11.69,18.9,.49,835),
 flank(-33.5,-36.22,8.16,14.78,15.53,-.28,512),
 flank(-45.2,-48.3,9.31,11.76,16.27,.49,968),
 flank(35.1,-19.51,8.16,13.8,13.02,.38,864),
 flank(44.4,-29.10,10.69,15.93,17.84,.47,354),
 flank(36.7,-46.61,8.31,11.58,16.90,-.26,471),
 flank(51.3,-47.4,6.85,9.57,15.81,-.40,373),
] as const;

// West rear promontories enter the original close thunder camera from
// across the ravine. Nothing is moved into the duel or its flight route.
const reverse=[
 flank(-42.6,23.9,10.96,9.62,16.7,.12,289),
 flank(-50.7,36.4,10.00,13.1,19.9,-.34,382),
] as const;

const mineral=[
 [0x555746,0x535c51,0x6e6d5e,0x495251,0x646a5e,0x78796a,0x525b54],
 [0x50574e,0x48534f,0x6d7165,0x445455,0x68756a,0x7d8071,0x64716a],
 [0x546267,0x4c5b61,0x667373,0x4e6266,0x68777a,0x808f8b,0x58696d],
] as const;
const axes=[.0,.143,.278,.334,.492,.640,.692,.833,.965] as const;
const radial=[1,.94,.76,.816,.662,.520,.554,.373,.178] as const;
function shale(b:StoneBatch,site:Face,terrain:Terrain,low:boolean,tone:0|1|2,terrainBase=true){
 const {x,z,wide,long,high,angle,seed}=site,rng=seeded(seed);
 const loose=high<1.08,n=loose?(low?5:7):low?9:14;
 const strata=loose?[0,2,5,8]:low?[0,1,2,3,5,6,7,8]:axes.map((_v,k)=>k);
 const fade=terrainBase?terrain(x,z):10+(seed%7)*.40;
 const core=[.24+.37*rng(),rng()-.56,rng()-.62],lean=(rng()-.47)*2;
 const [c,s]=[cos(angle),sin(angle)];
 const color=mineral[tone];
 const detail=Array.from({length:n},(_,k)=>{
  const a=k*2*PI/n;
  return {a,r:.79+.25*rng()+.056*cos(a*3),breaks:.77+.36*rng(),shade:.87+.29*rng(),
   thrust:(rng()-.45)*.16,clutter:rng()};
 });
 const p=(j:number,k:number,ex=0):Point=>{
  const k0=k%n,{a,r,breaks,thrust}=detail[k0];
  const h=axes[j],fold=sin(a*2.23+h*2.9+core[0]),level=radial[j];
  const u=wide*(cos(a)*r*(level+ex+thrust*h)+h*core[1]*.55+h*h*lean*.21);
  const v=long*(sin(a)*r*(level+ex+thrust*h)+h*core[2]*.48-h*h*lean*.21);
  const u0=x+u*c-v*s,v0=z+u*s+v*c;
  const bed=terrainBase?terrain(u0,v0):fade-2.2+.48*sin(a*2.+angle);
  const y=(1-h)*bed+h*fade-.24+h*high*(.88+.16*breaks)+h*fold*(.035*high);
  return [u0,y,v0];
 };
 for(let i=1;i<strata.length;i++){
  const j=strata[i],i0=strata[i-1];
  for(let k=0;k<n;k++){
   const d=detail[k],flat=.67+.21*(.5+.5*sin(d.a-.52))+.11*d.shade;
   const cliff=j===3||j===6,weather=(j===7&&d.clutter>.24)||d.clutter>.88;
   const k0=weather?color[6]:color[cliff?5:j%5];
   const u=p(i0,k),v=p(i0,k+1),t=p(j,k+1),s=p(j,k);
   b.quad(u,v,t,s,k0,flat,flat*(cliff?1.08:1.18));
   if(!low&&!loose&&!cliff&&d.clutter>.45){
    const a=T.MathUtils.lerp(d.a,detail[(k+1)%n].a,.46);
    // Small fractured flakes sit inside the face's strata, not floating
    // decals. No global shader noise scale or scene lights are changed.
    const f:[number,number,number]=[lpt(u[0],t[0],.34)+.032*cos(a),lpt(u[1],t[1],.36),lpt(u[2],t[2],.34)+.032*sin(a)];
    const a0:[number,number,number]=[lpt(u[0],s[0],.4)+.038*cos(a),lpt(u[1],s[1],.4),lpt(u[2],s[2],.4)+.038*sin(a)];
    const b0:[number,number,number]=[lpt(u[0],s[0],.71)+.031*cos(a),lpt(u[1],s[1],.71),lpt(u[2],s[2],.71)+.031*sin(a)];
    b.tri(a0,f,b0,color[0],flat*.84,flat*.68,flat*1.04);
   }
  }
 }
 const cap=axes.length-1;
 const crown:Point=[x+wide*core[1]*.64,fade+high*1.025,z+long*core[2]*.50];
 for(let k=0;k<n;k++)b.tri(p(cap,k+1),p(cap,k),crown,color[6],.75,1.08,1.20);
}
const lpt=T.MathUtils.lerp;
function fitCore(colliders:Collider[],terrain:Terrain,site:Face,fx:number,fz:number,height:number){
 const {x,z,wide,long,high}=site;
 const wx=wide*fx,wz=long*fz;
 let floor=terrain(x,z);
 // Fill from the downhill floor, not just the centre's height. Otherwise
 // a runner at a low shoulder could pass beneath the rendered stone.
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  floor=min(floor,terrain(x+i*(wx+.56)*.5,z+j*(wz+.56)*.5));
 }
 const box=new T.Box3(new T.Vector3(x-wx,floor-.40,z-wz),
  new T.Vector3(x+wx,terrain(x,z)+high*height,z+wz));
 colliders.push({box,climbable:false});
}
function addNearby(t:T.Group,colliders:Collider[],terrain:Terrain,m:T.Material,green:StoneBatch,low:boolean){
 const st=new StoneBatch();
 for(const u of shelf){
  if(!cliffBody(st,u,terrain,low))shale(st,u,terrain,low,0);
  const {x,z,wide,long,seed,angle}=u,rng=seeded(seed+9000);
  // Broad stone cores only. The rectangle fits inside the low rock, well
  // beyond the existing rail. Loose outer flakes are not a walk blocker.
  fitCore(colliders,terrain,u,.36,.38,.63);
  const fan=wide<2.0?0:low?2:3;
  for(let j=0;j<fan;j++){
   const a=(j+rng()*.63)*2*PI/fan+angle;
   const xx=x+wide*(.86+.21*rng())*cos(a),zz=z+long*(.86+.16*rng())*sin(a);
   if(abs(xx)<6.75||zz> -5.6)continue;
   const scale=.18+rng()*.47;
   shale(st,flank(xx,zz,scale*1.36,scale*.96,.34+.51*rng(),a,seed+16*j),
    terrain,true,1);
  }

 }
 const b=st.finish(t,'阵坡 · 断层石鼻',m);
 cliffPines(green,b,shelf,low,terrain);
 return b;
}
export function buildHuanglongBattleGorge(t:T.Group,colliders:Collider[],terrain:Terrain,m:T.Material,sky:T.Material,low:boolean){
 const bank=new StoneBatch(),far=new HorizonBands(),green=new StoneBatch();
 const stone=exposedCliffMaterial(m,low);
 for(const u of shoulders){
  if(!cliffBody(bank,u,terrain,low))shale(bank,u,terrain,true,1);
  const {x,z,wide,long,high,angle,seed}=u;
  // Overlapping folds on one flank, separated from both actual combat
  // bounds and the legal retreated path down the centre.
  shale(bank,flank(x+.32*wide,z+long*.56,wide*.60,long*.68,high*.64,angle-.2,seed+781),
   terrain,true,1);
  fitCore(colliders,terrain,u,.39,.36,.58);

 }
 for(const u of reverse){
  if(!cliffBody(bank,u,terrain,low))shale(bank,u,terrain,true,1);
  fitCore(colliders,terrain,u,.35,.34,.57);
 }
 foldFarSaddles(far,low);
 const foreground=addNearby(t,colliders,terrain,stone.mat,green,low);
 addHuanglongPass(bank,green,terrain,low);
 const rim=bank.finish(t,'外阵 · 山脊层崖',stone.mat);
 cliffPines(green,rim,[...shoulders,...reverse],low,terrain);
 attachWestShelves(green,rim,'bank',low);
 attachWestShelves(green,foreground,'nose',low);
 const trees=green.finish(t,'阵坡 · 风向松',m);
 dressStone(trees,2.64);
 const crest=far.finish(t,'外阵 · 远天覆岭',sky);
 crest.receiveShadow=false;
 const meshes=[foreground,trees,rim,crest] as const;
 return {meshes,dispose(){for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();}stone.dispose();}};
}
