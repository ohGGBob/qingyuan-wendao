import * as T from 'three';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';

const {PI,sin,cos}=Math;
const {clamp,lerp,smootherstep:s}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const usable=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
export const THOUSAND_PEAK={height:18.9,handSize:.246,hoverAbove:8.86} as const;
const profile=[
 [.019,1], [.078,.99], [.15,.848], [.20,.883], [.29,.733], [.39,.621],
 [.45,.683], [.55,.562], [.64,.526], [.73,.394], [.82,.318], [.90,.265], [.967,.106],
] as const;
const rock=[0x1a2025,0x20252b,0x2c3438,0x394044,0x494e50,0x5d605e,0x303737] as const;

// Physically solid, a small object first and then a mountain, not a flat
// picture, ground crater, tracked projectile or one of the ridge meshes.
function schist(compact:boolean,parent:T.Group,stone:T.Material){
 const b=new StoneBatch(),rng=seeded(74052),n=compact?15:26;
 const faces=compact?[0,1,3,4,6,7,9,10,12]:profile.map((_,i)=>i);
 const clues=Array.from({length:n},(_,i)=>({
  a:2*PI*i/n,w:.88+.18*rng()+.08*cos(3*i*2*PI/n),height:rng()-.5,grain:rng(),
 }));
 const at=(i:number,j:number,g=0):Point=>{
  const f=clues[(j+n)%n],[h,r]=profile[i];
  const f0=cos(f.a*.8-1.03)+.48*sin(2.71*f.a-.63);
  const fold=.018*sin(f.a*2.38+i*.76)+.016*cos(f.a*3.11+i*.61+f0);
  const layer=(i%4===2?.067:.0)*sin(i*.59+f.a*3.2);
  const x=cos(f.a),z=sin(f.a);
  const reach=r*f.w+fold+layer+g;
  const a0=.166*x*reach-.044*h+.016*h*sin(h*7.75);
  const c=.136*z*(reach+.027*sin(f.a*3+h*5.3))+.021*h+.023*h*h*sin(h*5.1);
  const y=i===0?.016+.009*sin(f.a*2.7)+.011*f.grain:
   h+f.height*.026*(1-h)+.016*fold+.014*cos(f.a*2.2+i)*sin(h*PI*2.0);
  return [a0,y,c];
 };
 for(let i=1;i<faces.length;i++){
  const j=faces[i],k0=faces[i-1];
  for(let k=0;k<n;k++){
   const f=clues[k],a=at(k0,k),q=at(k0,k+1),c=at(j,k+1),d=at(j,k);
   const h=.72+.19*f.grain+.21*(.5+.5*cos(f.a-.42));
   const edge=j===3||j===6||j===10;
   const ink=rock[edge?4:(j+k)%7===0?3:j%3];
   b.quad(a,q,c,d,ink,h,h*(edge?1.13:1.05));
   if(!compact&&edge&&f.grain>.36){
    const p=(x:number,z:number)=>at(x,z,.009);
    b.tri(p(j,k+1),p(j,k),p(j-1,k+1),rock[5],h*.54,h*.68,h*.33);
   }
  }
 }
 // A single known, actual bottom vertex marks contact. The ragged skirt
 // starts just above it; nothing protrudes below the honest collision point.
 const crown:Point=[-.050,1,.014],toe:Point=[0,0,0];
 for(let k=0;k<n;k++){
  b.tri(at(12,k+1),at(12,k),crown,rock[3],.90,.84,1.07);
  b.tri(at(0,k),at(0,k+1),toe,rock[0],.57,.62,.52);
 }
 const mesh=b.finish(parent,'千重峰 · 黑色叠峰实体',stone);
 mesh.castShadow=false;mesh.receiveShadow=false;mesh.raycast=()=>{};
 return mesh;
}

export type PeakPhase='off'|'held'|'raise'|'poised'|'press'|'stop';
export type PeakCue=Readonly<{phase:PeakPhase;progress:number;clock:number;departed?:boolean}>;
const empty=()=>({raised:false,grown:false,pressing:false,contact:false,stopped:false,height:0});
const stageNames=['held','raise','poised','press','stop'];

export class HuanglongPeakProp {
 readonly root=new T.Group();
 private readonly stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:true,
  emissive:0x222730,emissiveIntensity:.26});
 private readonly prop;
 private readonly castFrom=v(NaN,NaN,NaN);
 private readonly oldVeil=v(NaN,NaN,NaN);
 private readonly pin=v();
 private current=empty();
 private previous:PeakPhase='off';
 private dead=false;

 constructor(parent:T.Object3D,private reduced:boolean,compact:boolean){
  this.root.name='千重峰 · 只压留影';
  this.root.visible=false;
  parent.add(this.root);
  this.prop=schist(compact,this.root,this.stone);
 }
 get receipt(){return this.current}
 base(out:T.Vector3){
  if(this.dead||!this.root.visible)return out.set(NaN,NaN,NaN);
  return this.root.localToWorld(out.set(0,0,0));
 }
 apex(out:T.Vector3){
  if(this.dead||!this.root.visible)return out.set(NaN,NaN,NaN);
  return this.root.localToWorld(out.set(-.050,1,.014));
 }

 update(cue:PeakCue,hand:T.Vector3,haloTop:T.Vector3){
  if(this.dead)return;
  const {phase,clock}=cue;
  if(!stageNames.includes(phase)||!Number.isFinite(cue.progress+clock)){
   this.hide();return;
  }
  const p=clamp(cue.progress,0,1),held=phase==='held';
  // Latch the real launch hand and the old *shadow*, not the escaping
  // caster. A later actor pose cannot redirect the peak.
  if(held||this.previous==='off'){
   if(!usable(hand)){this.hide();return;}
   this.castFrom.copy(hand);
   if(usable(haloTop))this.oldVeil.copy(haloTop);
  }
  if(!held&&!usable(this.oldVeil)&&usable(haloTop))this.oldVeil.copy(haloTop);
  if(!usable(this.castFrom)||!held&&!usable(this.oldVeil)){this.hide();return;}
  this.previous=phase;
  const base=this.pin.copy(this.castFrom),target=this.oldVeil;
  const hover=target.y+THOUSAND_PEAK.hoverAbove;
  let height:number=THOUSAND_PEAK.handSize,pressing=false;
  if(phase==='raise'){
   const airborne=s(p,.02,1),cross=s(p,.15,1),gain=s(p,.21,.955);
   base.x=lerp(this.castFrom.x,target.x,cross);
   base.z=lerp(this.castFrom.z,target.z,cross)+.77*sin(PI*cross);
   base.y=lerp(this.castFrom.y,hover,airborne)+.74*sin(PI*airborne);
   height=lerp(THOUSAND_PEAK.handSize,THOUSAND_PEAK.height,gain);
  }else if(!held){
   height=THOUSAND_PEAK.height;base.copy(target);base.y=hover;
   pressing=(phase==='press'||phase==='stop')&&cue.departed===true;
   if(pressing)base.y=lerp(hover,target.y,phase==='stop'?1:p**1.54);
  }
  const parent=this.root.parent;
  if(parent)parent.worldToLocal(base);
  this.root.position.copy(base);
  this.root.rotation.set(0,.28+(this.reduced?0:.26)*(1-s(p,0,1))*(phase==='raise'?1:0),0);
  this.root.scale.setScalar(height);
  this.root.visible=true;
  this.root.updateMatrixWorld(true);
  const baseWorld=this.base(this.pin),heightWorld=this.apex(v()).y-baseWorld.y;
  const contact=pressing&&baseWorld.distanceToSquared(target)<1e-9;
  this.current={
   raised:baseWorld.y-this.castFrom.y>1.62&&heightWorld>.44,
   grown:heightWorld>THOUSAND_PEAK.height-.03,
   pressing,contact,
   stopped:contact&&(phase==='stop'||p>=.99995),
   height:heightWorld,
  };
 }

 hide(){
  this.root.visible=false;
  this.previous='off';this.castFrom.set(NaN,NaN,NaN);this.oldVeil.set(NaN,NaN,NaN);
  this.current=empty();
 }
 dispose(){
  if(this.dead)return;this.dead=true;this.hide();this.prop.geometry.dispose();this.stone.dispose();
  this.root.removeFromParent();this.root.clear();
 }
}
