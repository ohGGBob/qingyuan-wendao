import {lightningSteps,type LightningStage} from './HuanglongLightningRules';
import * as T from 'three';
import {duelSteps,type DuelStage} from './HuanglongDuelRules';
import type {HuanglongFirstDuelStage} from '../combat/HuanglongFirstDuelSense';

export type SkyStage=Extract<HuanglongFirstDuelStage,'fogGate'|'flight'|'challenge'>|DuelStage|LightningStage;
export const skySteps={fogGate:'雾海外',flight:'七道遁光',challenge:'阵前邀战',...duelSteps,...lightningSteps} as const satisfies Record<SkyStage,string>;
export function isSkyStage(stage:string):stage is SkyStage{return Object.hasOwn(skySteps,stage)}
export type SkyProof={stage:string;page:number;companions:number;passed:number;arrived:number;above:boolean};
export const makeSkyProof=():SkyProof=>({stage:'',page:0,companions:0,passed:0,arrived:0,above:false});
const {clamp,smootherstep:s}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const palette=[0x78ece3,0xf4da8f,0xa7ceff,0xcab0f3,0xdcdfa0,0x6dddc2,0xa5c6fc] as const;

// This is the seven-light sortie, not the reception party or a total of
// everyone who stood in the hall. Slot zero is the playable character.
export const airCast=[-1,0,5,6,3,8,9] as const;
export const marks=[
 v(1.18,39.4,-23.53),v(-1.14,39.53,-23.94),v(-3.68,39.24,-23.13),v(3.62,39.29,-23.12),
 v(0,38.73,-20.68),v(2.61,38.47,-20.72),v(-2.63,38.5,-20.79)
];
export const aerialSeat=(index:number,out:T.Vector3,clock:number,reduced=false)=>{
 const at=out.copy(marks[index]);
 at.y+=reduced?0:.049*Math.sin(clock*1.59+index*1.27);
 return at;
};
const tracks=marks.map((m,i)=>{
 const lane=(i%2===0?1:-1)*(.46+.42*Math.floor(i*.5)),base=25.52+.44*(i%3);
 // The tips go through the passage before banking and rising. They
 // must not first appear above the mist or approach from outside.
 const curve=new T.CatmullRomCurve3([
  v(lane*.64,base-1.04,-4.25),v(lane*.84,base,-9),v(lane,base+.61,-13.9),
  v(lane*1.03,base+2.45,-18.03),v(lane*1.64,base+5.59,-23.2),
  v(m.x*.59+3.28,m.y-4.15,-27.69+.31*i),v(m.x+3.77,m.y-1.23,-26.14+.40*i),
  v(m.x+1.76,m.y+.42,m.z-1.03),m.clone(),
 ],false,'centripetal');
 curve.arcLengthDivisions=140;
 return {curve,delay:.08+.183*i,duration:3.19+.106*(i%3)};
});
export function lightPath(index:number,t:number,out:T.Vector3){
 const {curve,delay,duration}=tracks[index];
 const q=clamp((t-delay)/duration,0,1);
 // Fast pass up the gorge, rounded approach to each individual mark.
 const u=q<.68?q*1.15:.782+(1-.782)*(1-Math.pow((1-q)/.32,1.68));
 curve.getPointAt(clamp(u,0,1),out);
 return q;
}

// Seven independently moving tips, with two ribbon widths per tip. All
// layers share a dynamic mesh. The carrier and its receipt share the same
// scene-space head; advancing elapsed time alone cannot claim a crossing.
const segments=23;
const count=7*(segments+1)*2*2;
function ribbonMesh(){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('color',new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage));
 const indices:number[]=[];
 for(let i=0;i<14;i++)for(let j=0;j<segments;j++){
  const k=(i*(segments+1)+j)*2;
  indices.push(k,k+1,k+2,k+2,k+1,k+3);
 }
 geo.setIndex(indices);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
  depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending}));
 mesh.name='七道遁光 · 随形';mesh.material.forceSinglePass=true;mesh.frustumCulled=false;
 return mesh;
}
export class SevenFlights {
 readonly root=new T.Group();
 readonly arrivedAt=Array.from({length:7},()=>v());
 private readonly trail=ribbonMesh();
 private readonly core=new T.InstancedMesh(new T.IcosahedronGeometry(.128,1),
  new T.MeshBasicMaterial({toneMapped:false}),7);
 private readonly tints=palette.map(c=>new T.Color(c));
 private readonly old=Array.from({length:7},()=>v());
 private readonly tip=Array.from({length:7},()=>v());
 private readonly grain=new T.Object3D();
 private readonly axis=v();
 private readonly wake=v();
 private readonly p=v();
 private readonly next=v();
 private readonly end=v();
 private readonly side=v();
 private readonly up=v(0,1,0);
 private readonly eye=v();
 private gates=0;
 private arrived=0;
 constructor(parent:T.Object3D,private reduced:boolean){
  this.root.name='雾中穿行';
  this.root.add(this.trail,this.core);parent.add(this.root);
  this.core.frustumCulled=false;
  for(let i=0;i<7;i++)this.core.setColorAt(i,this.tints[i].clone().lerp(new T.Color(0xffffff),.65));
  this.root.visible=false;
 }
 update(t:number,opening:number,proof:SkyProof){
  this.root.visible=Number.isFinite(t)&&t>=0;
  if(!this.root.visible){
   this.arrived=this.gates=0;
   for(let i=0;i<7;i++)lightPath(i,0,this.old[i]);
   proof.passed=proof.arrived=0;
   return;
  }
  const positions=this.trail.geometry.getAttribute('position');
  const colours=this.trail.geometry.getAttribute('color');
  for(let i=0;i<7;i++){
   const tip=this.tip[i],prev=this.old[i];
   const q=lightPath(i,t,tip),m=1<<i;
   if(opening>=.999&&prev.z> -12&&tip.z<=-12&&prev.z-tip.z<1.8&&
     Math.abs(tip.x)<2.2&&tip.y>24&&tip.y<29)this.gates|=m;
   if((this.gates&m)&&q===1&&tip.distanceToSquared(marks[i])<.0004){
    this.arrived|=m;this.arrivedAt[i].copy(tip);
   }
   prev.copy(tip);
   const life=s(q,0,.039)*(1-s(q,.91,1)),g=this.grain;
   this.axis.copy(tip).sub(lightPathPoint(i,t-.036,this.next));
   if(this.axis.lengthSq()<.00001)this.axis.set(0,0,-1);
   g.position.copy(tip);g.scale.set(life,life*2.8,life);
   g.quaternion.setFromUnitVectors(this.up,this.axis.normalize());
   g.updateMatrix();this.core.setMatrixAt(i,g.matrix);
   const tint=this.tints[i];
   for(let j=0;j<=segments;j++){
    const fraction=j/segments,clock=t-fraction*(this.reduced?.29:.51);
    const tail=lightPath(i,clock,this.p);
    this.axis.copy(lightPathPoint(i,clock+.026,this.next)).sub(lightPathPoint(i,clock-.026,this.end));
    this.eye.set(.3,30,-31).sub(this.p);
    this.side.crossVectors(this.axis,this.eye);
    if(this.side.lengthSq()<1e-7)this.side.set(1,0,0);
    this.side.normalize();
    const visibility=life*(1-fraction)*s(tail,0,.025);
    const k=(i*2*(segments+1)+j)*2;
    for(let layer=0;layer<2;layer++){
     const base=k+layer*(segments+1)*2;
     const width=(layer?.039:.164)*(1-.89*fraction);
     this.wake.copy(this.side).multiplyScalar(width);
     positions.setXYZ(base,this.p.x-this.wake.x,this.p.y-this.wake.y,this.p.z-this.wake.z);
     positions.setXYZ(base+1,this.p.x+this.wake.x,this.p.y+this.wake.y,this.p.z+this.wake.z);
     const light=layer?.59:0,alpha=visibility*(layer?.97:.27);
     for(let n=base;n<=base+1;n++)colours.setXYZW(n,tint.r+light,tint.g+light,tint.b+light,alpha);
    }
   }
  }
  this.core.instanceMatrix.needsUpdate=positions.needsUpdate=colours.needsUpdate=true;
  proof.passed=this.gates;proof.arrived=this.arrived;
 }
}
function lightPathPoint(i:number,time:number,out:T.Vector3){
 lightPath(i,time,out);
 return out;
}
