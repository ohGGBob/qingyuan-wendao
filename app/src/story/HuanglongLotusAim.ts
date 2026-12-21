import * as T from 'three';

const {clamp,smootherstep:s}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0);
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
type Stamp={stage:string;page:number;elapsed:number;clock:number};
export const lotusAnchors={
 han:V(-10.9,31.2,-20.3),le:V(-20.6,31.3,-24.3),
 wind:V(-24.3,32.1,-19.5),insects:V(-10.9,42,-20.3)
} as const;
export type LotusAnchors=Readonly<{han:T.Vector3;le:T.Vector3;wind:T.Vector3;insects:T.Vector3}>;
type AimTag='lotusAim'|'lotusAimPeak';
const aimTag=(s:string):s is AimTag=>s==='lotusAim'||s==='lotusAimPeak';
export type LotusAimPhase='off'|'approach'|'settle'|'ready';
export type LotusSnapshot=Readonly<{
 stage:AimTag;clock:number;source:T.Vector3;impact:T.Vector3;hero:T.Vector3;
 centre:T.Vector3;heading:T.Vector3;
}>;
export type LotusAimFrame={
 stage:string;phase:LotusAimPhase;position:T.Vector3;velocity:T.Vector3;target:T.Vector3;
 marker:T.Vector3;heading:T.Vector3;lateral:number;depth:number;error:number;glow:number;
};
type Shown={stage:string;page:number;clock:number;visible:boolean;palm:T.Vector3;point:T.Vector3};

/** Fictional position and gesture controller; target is solely a drawn lotus
 * patch. It has no monster HP, weapon stats, normal skill inventory or AI. */
export class HuanglongLotusAim {
 readonly frame:LotusAimFrame={stage:'',phase:'off',position:V(),velocity:V(),target:V(),
  marker:V(NaN,NaN,NaN),heading:V(),lateral:0,depth:0,error:Infinity,glow:0};
 private readonly front=V();
 private readonly side=V();
 private readonly palm=V();
 private readonly mark=V();
 private readonly test=V();
 private readonly base=V();
 private readonly off=V();
 private stageClock=-1;
 private stageElapsed=-1;
 private lx=0;
 private lz=0;
 private yaw=0;
 private seconds=0;
 private shown?:Shown;
 private committed=false;
 constructor(private readonly anchors:LotusAnchors=lotusAnchors){
  this.front.subVectors(anchors.le,anchors.han).setY(0).normalize();
  this.side.crossVectors(this.front,UP).normalize();
  this.frame.heading.copy(this.front);
 }
 private newStage(stage:string){
  const f=this.frame;
  const previous=f.stage,keep=previous==='lotusCut'||previous==='lotusAim';
  this.committed=false;this.seconds=this.lx=this.lz=this.yaw=0;this.shown=undefined;
  f.stage=stage;f.phase=aimTag(stage)?'approach':'off';
  f.target.copy(this.anchors.le).y+=stage==='lotusAimPeak'?1.14:1.29;
  if(stage==='lotusAim'){f.lateral=-2.34;f.depth=.15}
  else if(stage==='lotusAimPeak'&&!keep){f.lateral=1.89;f.depth=.32}
  f.position.copy(this.anchors.han).addScaledVector(this.side,f.lateral).addScaledVector(this.front,f.depth);
  f.velocity.set(0,0,0);f.glow=0;f.error=Infinity;
  f.marker.set(NaN,NaN,NaN);f.heading.copy(this.front);
 }
 invalidate(){this.shown=undefined;this.seconds=0;if(aimTag(this.frame.stage))this.frame.phase='approach'}
 private predict(q:Stamp,hand:T.Vector3){
  const f=this.frame,d=this.front.dot(f.heading);
  if(d<.58||!finite(hand))return this.test.set(NaN,NaN,NaN);
  if(q.stage==='lotusAimPeak'){
   // The marker is at the earlier lotus, never at the fleeing character.
   return this.test.copy(f.target).addScaledVector(this.side,1.88+.85*f.lateral+2.78*Math.sin(this.yaw))
     .addScaledVector(this.front,(f.depth-.39)*.58);
  }
  // Intersect a plane lying inside the outer petals. Drawn surface distance,
  // not auto targeting a person, determines the result on this build.
  const t=this.off.subVectors(f.target,hand).dot(this.front)/d;
  if(t<.75||t>23)return this.test.set(NaN,NaN,NaN);
  return this.test.copy(hand).addScaledVector(f.heading,t);
 }
 update(q:Stamp,dt:number,axes:readonly [number,number],lookX=0){
  const f=this.frame,stage=q.stage;
  if(q.page!==0||!Number.isFinite(q.elapsed+q.clock+dt)||q.elapsed<0||q.clock<0||
   q.clock+.000002<this.stageClock||(f.stage===stage&&q.elapsed+.000002<this.stageElapsed)){
   this.newStage('');this.stageClock=this.stageElapsed=-1;return f;
  }
  const newStage=stage!==f.stage;
  const fresh=q.clock>this.stageClock+.000001||newStage;
  if(newStage)this.newStage(stage);
  this.stageClock=q.clock;this.stageElapsed=q.elapsed;
  if(!aimTag(stage)||!fresh)return f;
  const h=clamp(dt,0,.08);
  const ax=Number.isFinite(axes[0])?clamp(axes[0],-1,1):0,az=Number.isFinite(axes[1])?clamp(axes[1],-1,1):0;
  const shape=Math.max(1,Math.hypot(ax,az)),speed=stage==='lotusAimPeak'?2.54:3.08;
  this.lx+=(ax*speed/shape-this.lx)*(1-Math.exp(-h*(ax?12:18)));
  this.lz+=(az*speed/shape-this.lz)*(1-Math.exp(-h*(az?12:18)));
  const prior=f.lateral,pz=f.depth;
  f.lateral=clamp(f.lateral+this.lx*h,-4.54,4.54);f.depth=clamp(f.depth+this.lz*h,-1.51,2.86);
  if(Number.isFinite(lookX))this.yaw=clamp(this.yaw+clamp(lookX*.00162,-.047,.047),-.224,.224);
  f.heading.copy(this.front).multiplyScalar(Math.cos(this.yaw)).addScaledVector(this.side,Math.sin(this.yaw));
  f.position.copy(this.anchors.han).addScaledVector(this.side,f.lateral).addScaledVector(this.front,f.depth);
  f.velocity.set(0,0,0);
  if(h>0)f.velocity.addScaledVector(this.side,(f.lateral-prior)/h).addScaledVector(this.front,(f.depth-pz)/h);
  const witness=this.shown;
  const lined=!!witness&&witness.stage===stage&&witness.page===0&&witness.visible&&
    q.clock-witness.clock<.11&&q.clock-witness.clock>=-1e-6&&finite(witness.point);
  f.error=lined?f.target.distanceTo(witness.point):Infinity;
  const threshold=stage==='lotusAim'?.81:.71;
  const aligning=Math.hypot(ax,az)>.067||Math.abs(lookX)>.4||f.velocity.lengthSq()>.26**2;
  if(f.error>threshold||aligning||q.elapsed<.49)this.seconds=0;
  else this.seconds+=h;
  const dwell=stage==='lotusAim'?.27:.30;
  f.phase=f.error>threshold?'approach':this.seconds<dwell?'settle':'ready';
  f.glow=stage==='lotusAim'?.13+.65*s(q.elapsed,0,.78)+.22*s(this.seconds,0,dwell):s(q.elapsed,.13,.64);
  return f;
 }
 renderMarker(q:Stamp,realPalm:T.Vector3,camera:T.Camera){
  const f=this.frame;
  if(!aimTag(q.stage)||f.stage!==q.stage||!finite(realPalm)||!Number.isFinite(q.clock)||
   realPalm.distanceTo(f.position)<.50||realPalm.distanceToSquared(f.position)>4){
   this.invalidate();f.marker.set(NaN,NaN,NaN);return f.marker;
  }
  const marker=this.predict(q,realPalm);
  f.marker.copy(marker);
  const projected=(at:T.Vector3)=>{
   if(!finite(at))return false;
   this.mark.copy(at).project(camera);
   return Math.abs(this.mark.x)<.94&&Math.abs(this.mark.y)<.90&&Math.abs(this.mark.z)<1;
  };
  camera.updateMatrixWorld();
  this.palm.copy(realPalm);
  this.base.copy(marker);
  this.shown={stage:q.stage,page:q.page,clock:q.clock,
   visible:projected(realPalm)&&projected(marker)&&projected(f.target),
   palm:this.palm,point:this.base};
  return f.marker;
 }
 canCast(q:Stamp,axes:readonly [number,number]){
  const f=this.frame,e=this.shown;
  return aimTag(q.stage)&&f.stage===q.stage&&q.page===0&&!this.committed&&f.phase==='ready'&&
    Math.hypot(...axes)<.058&&!!e&&e.stage===q.stage&&e.visible&&q.clock>=e.clock-1e-7&&q.clock-e.clock<.086;
 }
 cast(q:Stamp,axes:readonly [number,number]):LotusSnapshot|undefined{
  if(!aimTag(q.stage)||!this.canCast(q,axes)||!this.shown)return undefined;
  const f=this.frame,e=this.shown;
  this.committed=true;
  return {stage:q.stage,clock:q.clock,source:e.palm.clone(),impact:e.point.clone(),
   hero:f.position.clone(),centre:f.target.clone(),heading:f.heading.clone()};
 }
}
