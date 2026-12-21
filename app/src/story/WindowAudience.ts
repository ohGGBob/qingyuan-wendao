import * as T from 'three';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {WindowListenerMotion} from '../character/WindowListenerMotion';
import type {MoWard} from '../world/harbor/MoWard';
import type {Player} from '../types';

const SEAT_AT=.64,GLANCE_AT=3.92,RISE_AT=8.10,END_AT=9.23;
type Cue='enter'|'glance'|'depart';
/** A playable eye-line scene, not a battle. Only a completed visit can be
 * confirmed in the journal; cancelling or taking a trial does not advance it. */
export class WindowAudience {
 private readonly heroSit:WindowListenerMotion;
 private readonly guest=new CharacterSculptor('blueGuest');
 private readonly escort=new CharacterSculptor('coveredPorter');
 private readonly guestSit=new WindowListenerMotion(this.guest);
 private readonly guestGait:SkeletonAnimator;
 private readonly aisle=new T.Vector3();
 private readonly at=new T.Vector3();
 private readonly velocity=new T.Vector3();
 private readonly up=new T.Vector3();
 private readonly gazeTarget=new T.Vector3();
 private readonly shot={eye:new T.Vector3(),focus:new T.Vector3(),blend:0};
 private readonly companion:T.Vector3;
 private readonly path:T.Vector3[];
 private fakePlayer:Player|null=null;
 private timer=-1;
 private seen=false;
 private cues=new Set<Cue>();
 private seatYaw=0;
 constructor(private readonly ward:MoWard,scene:T.Scene,private readonly hero:CharacterSculptor,private readonly cue:(kind:Cue)=>void){
  this.heroSit=new WindowListenerMotion(hero);
  this.guest.root.name='香家酒楼 · 蓝衣来客';
  this.escort.root.name='香家酒楼 · 曲魂';
  this.guest.root.visible=this.escort.root.visible=false;
  this.guestGait=new SkeletonAnimator(this.guest,(x,z,y)=>ward.ground(x,z,y));
  const l=ward.markers.lookout;
  this.path=[l.clone().add(new T.Vector3(-5.25,0,4.79)),l.clone().add(new T.Vector3(2.88,0,4.79)),l.clone().add(new T.Vector3(2.967,0,1.807))];
  this.companion=l.clone().add(new T.Vector3(-.68,0,.99));
  scene.add(this.guest.root,this.escort.root);
 }
 get active(){return this.timer>=0}
 get ready(){return this.seen}
 camera(){
  if(!this.active)return null;
  const m=this.ward.markers.lookout,t=this.timer;
  this.shot.blend=T.MathUtils.smootherstep(t,.48,1.24)*(1-T.MathUtils.smootherstep(t,7.64,8.66));
  this.shot.eye.set(m.x+1.68,m.y+1.69,m.z+3.72);
  this.shot.focus.set(m.x+1.43,m.y+1.08,m.z+.53);
  return this.shot;
 }
 get state(){return {elapsed:this.timer,ready:this.seen,seated:this.heroSit.active,guest:this.guest.root.visible,cues:Array.from(this.cues)};}
 canStart(player:Player){
  const l=this.ward.markers.lookout,p=player.position;
  return player.mode==='ground'&&Math.abs(p.y-l.y)<.28&&p.distanceToSquared(l)<2.28**2;
 }
 start(player:Player){
  if(this.active||this.seen||!this.canStart(player))return false;
  this.timer=0;this.cues.clear();this.aisle.copy(player.position);this.seatYaw=Math.PI-player.yaw;
  player.velocity.set(0,0,0);
  this.escort.root.position.copy(this.companion);this.escort.root.rotation.y=Math.PI+.24;this.escort.root.visible=true;
  return true;
 }
 private signal(kind:Cue){if(!this.cues.has(kind)){this.cues.add(kind);this.cue(kind);}}
 cancel(clear=true){
  this.timer=-1;
  this.guestSit.cancel();this.heroSit.cancel();
  this.ward.setSeated(false);
  this.guest.root.visible=this.escort.root.visible=false;
  if(clear)this.seen=false;
 }
 update(dt:number,time:number,p:Player){
  if(!this.active)return;
  this.timer+=Math.max(0,dt);
  const t=this.timer,l=this.ward.markers.lookout;
  if(t>=END_AT){
   this.seen=true;this.cancel(false);return;
  }
  if(!this.fakePlayer)this.fakePlayer={...p,position:this.guest.root.position,velocity:this.velocity};
  const guest=this.guest,fake=this.fakePlayer;
  const step=(from:number,to:number,a:number,b:number)=>{
   const q=this.path[from],r=this.path[to],f=T.MathUtils.clamp((t-a)/(b-a),0,1);
   this.at.copy(q).lerp(r,f);
   this.velocity.copy(r).sub(q).divideScalar(b-a);
   fake.yaw=Math.atan2(this.velocity.x,-this.velocity.z);guest.root.rotation.y=Math.PI-fake.yaw;
  };
  guest.root.visible=t>=1.16&&t<7.94;
  if(guest.root.visible){
   const before=t<3.89,leaves=t>=6.05;
   if(t<3.18)step(0,1,1.16,3.18);
   else if(before)step(1,2,3.18,3.89);
   else if(!leaves){
     this.at.copy(this.path[2]);this.velocity.set(0,0,0);guest.root.rotation.y=Math.PI/2;
     if(!this.guestSit.active)this.guestSit.sit({seatHeight:.48,tableHeight:.883,tableNear:.343});
     this.guestSit.update(dt,time);
     if(t>=5.07&&this.guestSit.phase!=='rising')this.guestSit.stand();
   }else{
     this.guestSit.cancel();
     if(t<6.53)step(2,1,6.05,6.53);else step(1,0,6.53,7.94);
   }
   guest.root.position.copy(this.at);
   guest.setExpression(t>=3.92&&t<4.65?'tense':'rest');
   guest.animateDetail(time,.04,1.6);
   if(!this.guestSit.active)this.guestGait.update(dt,fake,null,time,false);
   if(t>=1.19)this.signal('enter');
   if(t>=GLANCE_AT&&t<4.58){
    this.up.copy(l).sub(guest.root.position);guest.parts.head.rotation.y+=T.MathUtils.clamp(Math.atan2(this.up.x,this.up.z)-guest.root.rotation.y,-.46,.46)*Math.sin((t-GLANCE_AT)*Math.PI/.66);
    this.signal('glance');
   }
  }
  if(t>=7.94)this.signal('depart');
  const e=this.escort;e.setExpression('rest');e.animateDetail(time,.035,2.35);
 }
 /** Called instead of walking animation. The collision capsule remains at the
  * nearby clear aisle where the player initiated the visit. */
 pose(dt:number,time:number){
  if(!this.active)return false;
  const m=this.ward.markers.lookout,t=this.timer,hero=this.hero,
    approach=T.MathUtils.smoothstep(t,0,SEAT_AT),exit=T.MathUtils.smoothstep(t,8.73,END_AT);
  hero.root.position.copy(this.aisle).lerp(m,approach*(1-exit));
  const yaw=Math.atan2(Math.sin(Math.PI-this.seatYaw),Math.cos(Math.PI-this.seatYaw));
  hero.root.rotation.y=this.seatYaw+yaw*approach*(1-exit);
  if(t>=SEAT_AT&&!this.heroSit.active&&t<RISE_AT){
   this.ward.setSeated(true);this.heroSit.sit();
  }
  if(t>=RISE_AT&&this.heroSit.active&&this.heroSit.phase!=='rising')this.heroSit.stand();
  if(this.heroSit.phase==='rising'&&this.heroSit.seatWeight<.94)this.ward.setSeated(false);
  if(this.heroSit.active)this.heroSit.update(dt,time);
  return true;
 }
 afterCloth(){
  if(!this.active)return;
  this.heroSit.afterCloth();
  const t=this.timer;
  if(t<3.73||t>5.18)return;
  const v=this.hero.root.worldToLocal(this.gazeTarget.copy(this.guest.root.position)),
    turn=T.MathUtils.smoothstep(t,3.73,4.19)*(1-T.MathUtils.smoothstep(t,4.51,5.18));
  this.hero.parts.head.rotateY(T.MathUtils.clamp(Math.atan2(v.x,v.z)*-.63,-.61,.61)*turn);
  this.hero.setEyeLead(Math.sign(v.x)*.125*turn,-.017*turn);
 }
}
