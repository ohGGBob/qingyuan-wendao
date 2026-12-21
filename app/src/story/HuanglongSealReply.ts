import * as T from 'three';
import {aimSupportingPalm,makeSupportingRole} from './NascentWitnesses';
import {firstRush} from './HuanglongSealFlow';
import {canopyImpact,type HuanglongSealCanopy} from './HuanglongSealCanopy';

type Actor=ReturnType<typeof makeSupportingRole>;
const {lerp,clamp,smootherstep:s}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=v(0,1,0),down=v(0,-1,0);
export const kuVolleyAt=canopyImpact+.146;
// Hold the preceding chart framing for one capped (80 ms) frame so a
// low-refresh presentation can see the dense, late contacts before the cut.
export const maFeedCutStart=firstRush+.089;
export const maFeedCutEnd=firstRush+.58;
const lit=(color:number,opacity=1,add=false)=>new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,
 depthWrite:opacity>=1,blending:add?T.AdditiveBlending:T.NormalBlending,toneMapped:false,side:T.DoubleSide,forceSinglePass:true});
type Ball={hand:number;lag:number;duration:number;anchor:T.Vector3;course:T.Vector3;start:T.Vector3;end:T.Vector3};
type Leg=Actor['legs'][number];
const castPalm=(actor:Actor,i:number,out:T.Vector3)=>{
 const arm=actor.arms[i];
 return arm.hand?arm.hand.mesh.localToWorld(out.set(0,-.026,.010)):
   arm.elbow.localToWorld(out.set(0,-.267,.010));
};

export class HuanglongSealReply {
 readonly root=new T.Group();
 readonly spheres:T.InstancedMesh;
 readonly streaks:T.InstancedMesh;
 readonly spots:T.InstancedMesh;
 readonly current=[v(),v()];
 readonly origin=[v(),v()];
 readonly rays:Ball[];
 private readonly white=new T.Group();
 readonly veil=[
   new T.Mesh(new T.TorusGeometry(1,.018,6,48,Math.PI*1.67),lit(0xf6fdff,.31,true)),
   new T.Mesh(new T.TorusGeometry(1,.012,6,39,Math.PI*1.47),lit(0xc3ecff,.24,true))
 ];
 readonly motes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),lit(0xe5fbff,.41,true),7);
 readonly linked=v();
 readonly clasp=v();
 private readonly aim=v();
 private readonly dummy=new T.Object3D();
 private readonly from=v();
 private readonly tip=v();
 private readonly prior=[v(),v()];
 private readonly target=v();
 private readonly lane=v();
 private readonly bend=v();
 private readonly knee=v();
 private readonly shin=v();
 private readonly upperQ=new T.Quaternion();
 private readonly lowerQ=new T.Quaternion();
 private readonly footQ=new T.Quaternion();
 private readonly invQ=new T.Quaternion();
 private readonly footAngles=new T.Euler();
 private readonly colour=new T.Color();
 private readonly orange=new T.Color(0xff4215);
 private readonly amber=new T.Color(0xffb642);
 private readonly paperColour=new T.Color(0xf6f2de);
 private last=-1;
 private released=false;
 private fed=false;
 visibleFlights=0;
 touches=0;
 seat=0;
 feed=0;
 constructor(parent:T.Group,compact:boolean,private reduced:boolean){
  const n=compact?18:32;
  this.root.name='730 · 火球未撼，盘坐持阵';
  this.rays=Array.from({length:n},(_,j)=>{
   const a=j*2.3999632297,r=.22+.61*Math.sqrt((j+.6)/n);
   return {hand:j%2,lag:(j%5)*.006,duration:.193+(j%7)*.011,
    anchor:v(Math.cos(a)*r,-.034,Math.sin(a)*r),course:v(),start:v(),end:v()};
  });
  this.spheres=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),lit(0xffffff),n);
  this.streaks=new T.InstancedMesh(new T.CylinderGeometry(.075,.007,1,7,1),lit(0xff7143,.58,true),n);
  this.spots=new T.InstancedMesh(new T.RingGeometry(.68,1,18).rotateX(-Math.PI/2),lit(0xffb46c,.63,true),n);
  this.spheres.name='窟耀 · 双掌火球';this.streaks.name='火球 · 余焰';this.spots.name='火球 · 未撼阵图';
  this.white.name='马姓老者 · 盘坐持阵';this.motes.name='柔白流光 · 往阵图';
  for(const m of [this.spheres,this.streaks,this.spots,this.motes]){
   m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  this.streaks.renderOrder=this.spots.renderOrder=8;this.motes.renderOrder=7;
  this.veil.forEach((m,i)=>{m.renderOrder=7;m.name='马道友 · 流白 '+(i+1)});
  this.white.add(...this.veil);this.root.add(this.spheres,this.streaks,this.spots,this.white,this.motes);
  parent.add(this.root);this.hide();
 }
 hide(){
  for(const m of [this.spheres,this.streaks,this.spots,this.motes,this.white,this.root])m.visible=false;
  this.visibleFlights=this.touches=this.seat=this.feed=0;
  this.last=-1;this.released=this.fed=false;
 }
 private castPose(t:number,actor:Actor){
  const windup=s(t,canopyImpact+.048,kuVolleyAt);
  const open=s(t,kuVolleyAt-.041,kuVolleyAt+.071);
  const lift=windup*(1-s(t,kuVolleyAt+.115,firstRush));
  for(const {side,shoulder,elbow,hand} of actor.arms){
   this.aim.set(side*lerp(.052,.331,open),lerp(1.24,1.64,open),lerp(.244,.246,open))
    .applyQuaternion(actor.hips.quaternion).add(actor.hips.position)
    .applyQuaternion(actor.root.quaternion).add(actor.root.position);
   aimSupportingPalm(actor,shoulder,elbow,this.aim,lift,side);
   hand?.seal(lift*(1-open)*.58);
  }
 }
 volley(t:number,actor:Actor,diagram:T.Group,thrown:boolean){
  this.spheres.count=this.streaks.count=this.spots.count=0;
  this.spheres.visible=this.streaks.visible=this.spots.visible=false;
  this.visibleFlights=this.touches=0;
  if(t<this.last){this.last=-1;this.released=false}
  if(!thrown||!diagram.visible||t<kuVolleyAt-.145||t>firstRush+.12)return;
  this.root.visible=true;
  this.castPose(t,actor);
  for(let i=0;i<2;i++)castPalm(actor,i,this.current[i]);
  if(!this.released&&t>=kuVolleyAt&&this.last>=kuVolleyAt-.096&&this.last<kuVolleyAt){
   const fraction=clamp((kuVolleyAt-this.last)/Math.max(.0001,t-this.last),0,1);
   for(let i=0;i<2;i++)this.origin[i].copy(this.prior[i]).lerp(this.current[i],fraction);
   this.released=this.origin.every(p=>Number.isFinite(p.x+p.y+p.z))&&this.origin[0].distanceToSquared(this.origin[1])>.0025;
  }
  this.last=t;for(let i=0;i<2;i++)this.prior[i].copy(this.current[i]);
  if(!this.released)return;
  for(let i=0;i<this.rays.length;i++){
   const ray=this.rays[i],elapsed=t-kuVolleyAt-ray.lag,u=elapsed/ray.duration;
   if(u<0||elapsed>ray.duration+.11)continue;
   ray.start.copy(this.origin[ray.hand]);diagram.localToWorld(ray.end.copy(ray.anchor));
   if(u>=1){
    const spread=s(elapsed,ray.duration,ray.duration+.11);
    const hit=this.spots.count++;
    this.place(this.spots,hit,ray.end,vzero, .089+.19*spread,1,.089+.19*spread);
    this.spots.setColorAt(hit,this.colour.copy(this.paperColour).multiplyScalar(1-spread*.94));
    this.touches++;
    continue;
   }
   // Broader trajectories near the centre; every arc still terminates
   // exactly at its own point underneath the moving octagon.
   const arc=Math.sin(Math.PI*u),bank=(i%2?1:-1)*(.13+.08*(i%3));
   ray.course.copy(ray.start).lerp(ray.end,u);
   ray.course.x+=bank*arc;ray.course.y+=arc*(.11+.16*(i%4));ray.course.z-=.17*arc;
   const n=this.spheres.count++;
   const scale=(.065+.047*(i%5)/4)*(.83+.17*s(u,0,.26));
   this.place(this.spheres,n,ray.course,vzero,scale,scale,scale);
   this.spheres.setColorAt(n,this.colour.copy(this.orange).lerp(this.amber,(i%4)*.2));
   this.from.copy(ray.start).lerp(ray.course,1-Math.min(.34,.16/Math.max(.17,u)));
   this.lane.copy(ray.course).sub(this.from);
   const len=this.lane.length();
   if(len>.02){
    const j=this.streaks.count++;
    this.tip.copy(this.from).lerp(ray.course,.5);this.lane.divideScalar(len);
    this.place(this.streaks,j,this.tip,this.lane,.78,len,.78);
   }
  }
  this.visibleFlights=this.spheres.count;
  for(const m of [this.spheres,this.streaks,this.spots]){
   m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
 }
 private place(m:T.InstancedMesh,i:number,at:T.Vector3,direction:T.Vector3,x:number,y:number,z:number){
  const d=this.dummy;d.position.copy(at);d.scale.set(x,y,z);d.quaternion.identity();
  if(direction.lengthSq()>0)d.quaternion.setFromUnitVectors(up,direction);
  d.updateMatrix();m.setMatrixAt(i,d.matrix);
 }
 private foldLeg(leg:Leg,w:number){
  const {side,hip,knee,ankle}=leg;
  // Solve two physical joints in pelvis space. Feet finish on opposite
  // sides, on slightly different layers, rather than scaling or crossing
  // two straight dangling limbs through the ankle meshes.
  this.target.set(-side*.136,side<0?.49:.554,side<0?.348:.404);
  this.lane.copy(this.target).sub(hip.position);
  const dist=clamp(this.lane.length(),.14,.754);this.lane.normalize();
  const d=.388,e=.367,l=(dist*dist+d*d-e*e)/(2*dist);
  this.bend.set(side*.94,.02,.68).addScaledVector(this.lane,-this.bend.dot(this.lane)).normalize();
  this.knee.copy(this.lane).multiplyScalar(l).addScaledVector(this.bend,Math.sqrt(Math.max(0,d*d-l*l)));
  this.upperQ.setFromUnitVectors(down,this.from.copy(this.knee).normalize());
  this.shin.copy(this.target).sub(hip.position).sub(this.knee).normalize();
  this.invQ.copy(this.upperQ).invert();
  this.lowerQ.setFromUnitVectors(down,this.shin.applyQuaternion(this.invQ));
  this.footQ.setFromEuler(this.footAngles.set(-.13,-side*.87,side*.15,'YXZ'));
  this.invQ.copy(this.upperQ).multiply(this.lowerQ).invert();
  hip.quaternion.slerp(this.upperQ,w);knee.quaternion.slerp(this.lowerQ,w);
  ankle.quaternion.slerp(this.invQ.multiply(this.footQ),w);
 }
 supply(t:number,actor:Actor,closed:boolean,chart:HuanglongSealCanopy,sinceBurst:number){
  this.feed=this.seat=0;this.white.visible=this.motes.visible=false;
  // Visual receipt from the actual closure, not from age alone.
  if(closed&&chart.diagram.visible)this.fed=true;
  const seat=this.fed?s(t,firstRush,firstRush+.37)*(1-s(sinceBurst,0,.57)):0;
  if(seat<=0)return;
  this.root.visible=true;this.seat=seat;
  actor.hips.position.y-=.409*seat;
  actor.skirt.scale.set(1+.20*seat,1-.38*seat,1+.24*seat);
  actor.skirt.position.y=.84*(1-actor.skirt.scale.y);
  actor.upper.rotation.x+=.056*seat;
  actor.head.rotation.x-=.092*seat;
  for(const leg of actor.legs)this.foldLeg(leg,seat);
  for(const {side,shoulder,elbow,hand} of actor.arms){
   this.aim.set(.067*side,1.232+.042*side,.273)
    .applyQuaternion(actor.hips.quaternion).add(actor.hips.position)
    .applyQuaternion(actor.root.quaternion).add(actor.root.position);
   aimSupportingPalm(actor,shoulder,elbow,this.aim,seat,side);
   hand?.seal(.95*seat);
  }
  const pulse=this.reduced?.83:.83+.17*Math.sin(t*6.27);
  this.feed=s(seat,.44,1)*pulse*(1-s(sinceBurst,0,.24));
  this.clasp.copy(castPalm(actor,0,this.from)).lerp(castPalm(actor,1,this.tip),.5);
  if(this.feed<=.006){this.feed=0;return;}
  this.white.visible=true;this.white.position.copy(this.clasp);
  const now=this.reduced?0:t;
  for(let i=0;i<2;i++){
   const m=this.veil[i],size=.29+.17*i;
   m.rotation.set(1.06+i*.58,now*.45,i*1.33+now*(i?.47:-.57),'YXZ');
   m.scale.setScalar(size*(.88+.18*this.feed));
   m.material.opacity=(i?.23:.31)*this.feed;
  }
  chart.diagram.localToWorld(this.linked.set(-.61,-.032,.09));
  // White, sparse and slow. This is a visual link between two gestures,
  // not a new beam hit or a refill of the player's energy.
  this.motes.count=0;
  for(let j=0;j<7;j++){
   const u=(t*.54+j/7)%1,k=Math.sin(Math.PI*u);
   this.aim.copy(this.clasp).lerp(this.linked,u);
   this.aim.y+=(1.36+.12*(j%2))*k;this.aim.z+=.55*k;
   const width=(.027+.016*k)*(.61+.39*this.feed);
   this.place(this.motes,this.motes.count++,this.aim,vzero,width,width*1.53,width);
  }
  this.motes.material.opacity=.47*this.feed;this.motes.visible=true;this.motes.instanceMatrix.needsUpdate=true;
  chart.ink.material.opacity=clamp(chart.ink.material.opacity+.052*this.feed,0,1);
  chart.surface.material.opacity=clamp(chart.surface.material.opacity+.106*this.feed,0,1);
 }
 dispose(){
  this.hide();this.root.removeFromParent();
  for(const m of [this.spheres,this.streaks,this.spots,this.motes,...this.veil]){
   if(m instanceof T.InstancedMesh)m.dispose();m.geometry.dispose();
   if(!Array.isArray(m.material))m.material.dispose();
  }
 }
}
const vzero=v();
