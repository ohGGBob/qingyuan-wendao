import * as T from 'three';
import type {JiayuanDock} from '../world/JiaYuanDock';
import type {CanonPlace} from '../world/CanonRegion';
import type {Player} from '../types';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {SkeletonAnimator} from '../character/SkeletonAnimator';

export const cargoFirstBeat=58;
export const cargoDialogue=[
 '脚夫本想一个人挣这份脚钱。曲魂一松手，他只走出几步就把包袱撂下了。等第二个人搭上手，韩立才让他们带路，只说找间客栈。',
 '脚夫越走越偏。河埠上的人声已听不清，眼前也没有一家客栈。曲魂仍跟在后面；韩立在巷口停下，没有再往里走。'
];
export const cargoButtons=['请两名脚夫带路','在巷口停下'];
export function cargoPlaces(dock:JiayuanDock):CanonPlace[]{
 const m=dock.markers;
 return [{id:'hireLoaders',name:'嘉元城 · 码头货棚',actor:'沉重的包袱',x:m.shore.x+.38,z:m.shore.z-2.7},
 {id:'followDockhands',name:'嘉元城 · 黑水巷口',actor:'脚夫停在巷口',x:m.lane.x,z:m.lane.z+.35}];
}
interface Loader {
 body:CharacterSculptor;
 animator:SkeletonAnimator;
 state:Player|null;
 v:T.Vector3;
 next:T.Vector3;
}

export class DockCargo{
 private root=new T.Group();
 private bundle=new T.Group();
 private loaders:Loader[]=[];
 private readonly site:T.Vector3;
 private readonly lane:T.Vector3;
 private readonly target=new T.Vector3();
 private readonly position=new T.Vector3();
 private readonly grip=new T.Vector3();
 private readonly shoulder=new T.Vector3();
 private timer=0;
 private time=0;
 private last=-1;
 private waiting=0;
 constructor(private dock:JiayuanDock,scene:T.Scene,private sound:(k:string,v:number)=>void){
  const [work,next]=cargoPlaces(dock);
  this.site=new T.Vector3(work.x,dock.ground(work.x,work.z,dock.terrain(work.x,work.z)+.4),work.z);
  this.lane=new T.Vector3(next.x,dock.ground(next.x,next.z,dock.terrain(next.x,next.z)+.4),next.z);
  const flax=new T.MeshStandardMaterial({color:0x776353,roughness:.98});
  const cord=new T.MeshStandardMaterial({color:0xb99964,roughness:.91});
  const linen=new T.CapsuleGeometry(.43,.36,5,13);
  const p=linen.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const ripple=1+.083*Math.sin(13*x+7*y)*Math.cos(9*z-4*y);
    p.setXYZ(i,x*ripple,y*(1+.07*Math.cos(8*z+2*x)),z*ripple);
  }
  linen.computeVertexNormals();
  const bag=new T.Mesh(linen,flax);bag.castShadow=true;bag.receiveShadow=true;
  bag.scale.set(1,.55,.91);bag.rotation.z=Math.PI/2;this.bundle.add(bag);
  for(const [s,x] of [[.91,-.32],[.97,.32],[1.012,0]]){
   const rope=new T.Mesh(new T.TorusGeometry(.38,.017,6,20),cord);
   rope.scale.set(1.08,.63,s);rope.rotation.y=Math.PI/2;rope.position.x=x;this.bundle.add(rope);
  }
  const pole=new T.Mesh(new T.CylinderGeometry(.025,.032,1.93,8),cord);pole.rotation.z=Math.PI/2;pole.position.y=.23;
  this.bundle.add(pole);this.bundle.name='脚夫合抬的沉重包袱';
  this.root.add(this.bundle);
  for(let i=0;i<2;i++){
    const body=new CharacterSculptor(i?'traveller':'broad');
    body.root.name=i===0?'码头脚夫 · 先试包袱':'码头脚夫 · 搭手';
    this.root.add(body.root);
    this.loaders.push({body,animator:new SkeletonAnimator(body,(x,z,y)=>this.dock.ground(x,z,y)),state:null,v:new T.Vector3(),next:new T.Vector3()});
  }
  this.root.visible=false;scene.add(this.root);
 }
 get sceneGroup(){return this.root}
 get ready(){return this.timer>=2.22}
 /** Read-only cue for the foremen’s cutaway. No new route or save flag. */
 departures(p:Player){return this.last===59?[this.site.z-p.position.z,this.site.z-this.position.z] as const:[0,0] as const}
 get arrived(){return this.waiting>=.22}
 begin(p:Player,beat:number){
  if(beat!==cargoFirstBeat||p.mode!=='ground'||p.position.distanceToSquared(this.site)>3.7**2)return false;
  if(this.ready)return false;
  if(this.timer===0)this.timer=1e-6;
  return true;
 }
 update(dt:number,p:Player,beat:number){
  this.root.visible=beat>=58&&beat<=62;
  if(!this.root.visible)return;
  const abandoned=beat>=60;
  for(const {body} of this.loaders)body.root.visible=!abandoned;
  if(abandoned){
   // The carriers disappear into the lane, not the bag. Park it against
   // the side rather than in the player's movement line.
   this.bundle.position.copy(this.lane);
   this.bundle.position.x+=1.38;this.bundle.position.z+=.33;
   this.bundle.position.y=this.dock.ground(this.bundle.position.x,this.bundle.position.z,this.lane.y+.3)+.22;
   this.bundle.rotation.z=-.13;
   return;
  }
  this.time+=dt;
  if(this.last!==beat){this.last=beat;this.waiting=0;if(beat===59){this.position.copy(this.site);this.timer=0;}}
  const progress=this.timer;
  if(beat===58&&this.timer>0)this.timer=Math.min(2.38,this.timer+dt);
  if(beat===58&&progress<1.04&&this.timer>=1.04)this.sound('land',.36);
  if(beat===58&&progress<2.22&&this.ready)this.sound('step-stone',.23);
  if(beat===59){
    this.target.copy(this.lane).sub(this.position);this.target.y=0;
    const remain=this.target.length();
    const h=Math.hypot(p.position.x-this.position.x,p.position.z-this.position.z);
    if(h<10.5&&remain>1e-3)this.position.addScaledVector(this.target,Math.min(remain,2.5*dt)/remain);
    else if(remain<.18&&p.position.distanceToSquared(this.lane)<4.7**2)this.waiting+=dt;
    this.position.y=this.dock.ground(this.position.x,this.position.z,this.position.y+.38);
  }else this.position.copy(this.site);
  const travel=beat===59, ready=this.ready;
  const solo=beat===58?T.MathUtils.smoothstep(this.timer,.36,.58)*(1-T.MathUtils.smoothstep(this.timer,.92,1.09)):0;
  const sway=solo*(.047*Math.sin(19*this.timer));
  const drag=solo*.36;
  const raised=travel||ready?1:T.MathUtils.smoothstep(this.timer,1.60,2.22);
  this.bundle.position.copy(this.position);this.bundle.position.y+=.24+.61*raised+.27*solo+sway;
  this.bundle.position.z-=drag;
  this.bundle.rotation.z=solo*-.41+Math.sin(this.time*5.7)*.034*raised;
  for(const [i,l] of this.loaders.entries()){
    const side=i?1:-1, q=l.body.root.position;
    const spread=i===1&&!travel?2.55*(1-T.MathUtils.smoothstep(this.timer,1.07,1.93)):0;
    l.next.set(this.position.x+side*(1.08+(!travel&&!ready?.29*.5:0))+spread,this.position.y,this.position.z+(i===0?-.14-drag:.22));
    const surface=this.dock.ground(l.next.x,l.next.z,this.position.y+.44);
    l.next.y=surface;
    l.v.copy(l.next).sub(q).multiplyScalar(1/Math.max(dt,1/60));
    if(l.v.length()>3.8)l.v.setLength(3.8);
    q.copy(l.next);
    if(!l.state)l.state={...p,position:q,velocity:l.v,yaw:0};
    const state=l.state;
    state.mode='ground';
    state.yaw=travel?0:(i?-1:1)*Math.PI/2;
    l.body.root.rotation.y=Math.PI-state.yaw;
    l.body.animateDetail(this.time,.12,q.distanceTo(p.position));
    l.animator.update(dt,state,null,this.time,false);
    // Add a little forward curve while the idle shoulders are bearing the bundle.
    l.body.parts.chest.rotation.x+=.20*solo+.084*raised;
    const pose=travel||ready?1:i===0?Math.max(solo,raised):raised;
    if(pose>.015){
      // Hold the same physical shaft points as the cloth bundle moves. Do
      // not animate the strap and each carrier on independent clocks.
      const {arms,chest}=l.body.parts;
      this.bundle.updateMatrixWorld(true);l.body.root.updateMatrixWorld(true);
      this.bundle.localToWorld(this.grip.set(side*.91,.233,0));
      const first=arms[0].arm.getWorldPosition(this.shoulder).distanceToSquared(this.grip);
      const second=arms[1].arm.getWorldPosition(this.shoulder).distanceToSquared(this.grip);
      const {arm,elbow,hand,fingers,s}=arms[first<=second?0:1];
      const v=chest.worldToLocal(this.grip).sub(arm.position);
      v.y+=.045;
      const a=-elbow.position.y,b=-hand.position.y;
      const bend=Math.acos(T.MathUtils.clamp((v.lengthSq()-a*a-b*b)/(2*a*b),-.998,.998));
      const x=Math.atan2(-v.z,-v.y)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
      const z=Math.atan2(v.x,Math.hypot(v.y,v.z));
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,x,pose);
      arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,z,pose);
      elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,bend,pose);
      fingers.rotation.z=-s*.94*pose;
    }
  }
 }
}
