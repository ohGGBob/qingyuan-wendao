import * as T from 'three';
import type {MoWard} from '../world/harbor/MoWard';
import type {Player} from '../types';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {WardHorse} from '../character/WardHorse';
import {WardDismountMotion} from '../character/WardDismountMotion';
import {WindowListenerMotion} from '../character/WindowListenerMotion';

const SIT=.62, PREPARE=1.17, HOOVES=1.64, PASS=5.59, HOOD=6.69, RISE=8.18, END=9.39;
type Rider={horse:WardHorse;person:CharacterSculptor;start:number;stop:number;lane:number;distance:number};
export class WardArrival {
 private readonly chair:WindowListenerMotion;
 private readonly source=new T.Vector3();
 private readonly lens=new T.Vector3();
 private readonly stand=new T.Vector3();
 private readonly shot={eye:new T.Vector3(),focus:new T.Vector3(),blend:0};
 private readonly actors:T.Group;
 private pair:Rider[]=[];
 private landing?:WardDismountMotion;
 private braces:string[]=[];
 private time=-1;
 private witnessed=false;
 private uncovered=false;
 private steps=0;
 private heard=false;
 private yaw=0;
 constructor(private readonly ward:MoWard,private readonly hero:CharacterSculptor,scene:T.Scene,
  private readonly sound:(name:string,vol:number)=>void,private readonly notify:(text:string)=>void) {
  this.chair=new WindowListenerMotion(hero);
  this.actors=new T.Group();this.actors.name='南陵街 · 归府前列';
  scene.add(this.actors);this.actors.visible=false;
 }
 private mount(){
  if(this.pair.length)return;
  const lead=new CharacterSculptor('huntRider'),peer=new CharacterSculptor('traveller');
  lead.root.name='红衣骑者';peer.root.name='并骑来客';
  this.pair=[
   {horse:new WardHorse('bay',.12),person:lead,start:17.0,stop:-6.71,lane:-35.33,distance:0},
   {horse:new WardHorse('grey',.58),person:peer,start:19.1,stop:-5.16,lane:-36.65,distance:0}
  ];
  for(const {horse,person} of this.pair){
    this.actors.add(horse.root);horse.root.rotation.y=-Math.PI/2;horse.mount(person);
  }
 }
 get active(){return this.time>=0}
 get ready(){return this.witnessed}
 get state(){return {elapsed:this.time,ready:this.witnessed,hoof:this.steps,heard:this.heard,uncovered:this.uncovered,seated:this.chair.active,riders:this.pair.map(q=>q.horse.root.position.toArray()),dismount:this.landing?.phase??'idle',contacts:[...this.braces]}}
 start(player:Player){
  if(this.active||this.witnessed||player.mode!=='ground')return false;
  const at=player.position,m=this.ward.markers.lookout;
  if(Math.abs(at.y-m.y)>.23||at.distanceToSquared(m)>2.28**2)return false;
  this.mount();this.time=0;this.steps=0;this.heard=false;this.uncovered=false;this.stand.copy(at);this.yaw=Math.PI-player.yaw;
  player.velocity.set(0,0,0);
  for(const p of this.pair){p.horse.root.position.set(p.start,0,p.lane);p.distance=0;}
  const lead=this.pair[0];
  if(lead.person.root.parent!==lead.horse.saddle)lead.horse.mount(lead.person);
  this.landing=new WardDismountMotion(lead.person,lead.horse,this.ward.ground);
  this.braces=[];lead.person.setHooded(true);
  return true;
 }
 cancel(clear=true){
  this.landing?.cancel();this.chair.cancel();this.ward.setSeated(false);this.actors.visible=false;this.time=-1;
  if(clear)this.witnessed=false;
 }
 update(dt:number,time:number){
  if(!this.active)return;
  const t=this.time+=dt;
  if(t>=END){this.witnessed=this.heard&&this.uncovered&&this.landing?.phase==='standing';this.cancel(false);return;}
  this.actors.visible=t>=HOOVES-.19;
  if(t<HOOVES-.3)return;
  for(const [i,p] of this.pair.entries()){
   const u=T.MathUtils.clamp((t-HOOVES-.09*i)/(PASS-HOOVES+.11*i),0,1);
   // Linear stretch follows the hoof cadence; a cubic brake settles at the porch.
   const f=u<.71?u/.8824:(.71+.29*(1-Math.pow(1-(u-.71)/.29,2))*.594)/.8824;
   const travelled=(p.start-p.stop)*f,delta=Math.max(0,travelled-p.distance);
   p.distance=travelled;
   const x=p.start-travelled,z=p.lane;
   p.horse.root.position.set(x,this.ward.ground(x,z,.31),z);
   const view=this.ward.markers.lookout.distanceTo(p.horse.root.position);
   p.horse.update(dt,delta/Math.max(.001,dt),view);
   if(i||this.landing?.phase==='idle'){
    p.person.animateDetail(time,.14+Math.min(.62,delta*5),view);
    p.horse.poseRider(p.person);
   }
   if(!i){
    const n=Math.floor(travelled/1.35);
    if(n>this.steps){this.steps=n;this.sound('hoof',T.MathUtils.clamp(.38-view*.0102,.09,.24));}
   }
  }
  const rider=this.pair[0];
  this.source.copy(rider.horse.root.position);this.source.y+=2.22;
  if(!this.heard&&t>=HOOVES&&this.chair.active){
   this.chair.prepare();
   const cue=this.chair.hear(this.source);
   if(cue){this.heard=true;this.sound('hoof',.21);this.notify('街上传来一阵马蹄声');}
  }
  const down=this.landing;
  if(t>=6.28&&down?.phase==='idle')down.reach();
  if(down?.active){down.update(dt,time);this.braces.push(...down.drainEvents().map(e=>e.kind));}
  if(!this.uncovered&&t>=HOOD&&down?.ready){
    this.uncovered=true;rider.person.setHooded(false);
    this.notify('墨府门前 · 红衣骑者摘下头罩');
  }
  if(this.uncovered&&t>=HOOD+.28&&down?.ready)down.start(-1);
  if(down?.phase==='standing')rider.person.animateDetail(time,.07,0);
 }
 pose(dt:number,time:number){
  if(!this.active)return false;
  const t=this.time,m=this.ward.markers.lookout,hero=this.hero;
  const inSeat=T.MathUtils.smoothstep(t,0,SIT)*(1-T.MathUtils.smoothstep(t,8.77,END));
  hero.root.position.copy(this.stand).lerp(m,inSeat);
  hero.root.rotation.y=this.yaw+Math.atan2(Math.sin(Math.PI-this.yaw),Math.cos(Math.PI-this.yaw))*inSeat;
  if(t>=SIT&&t<RISE&&!this.chair.active){this.ward.setSeated(true);this.chair.sit();}
  if(t>=PREPARE&&t<HOOVES)this.chair.prepare();
  if(t>=RISE&&this.chair.active&&this.chair.phase!=='rising')this.chair.stand();
  if(this.chair.phase==='rising'&&this.chair.seatWeight<.94)this.ward.setSeated(false);
  if(this.chair.active)this.chair.update(dt,time,this.heard?this.source:undefined);
  return true;
 }
 afterCloth(){if(this.active)this.chair.afterCloth();}
 camera(){
  if(!this.active)return null;
  const t=this.time,l=this.ward.markers.lookout,m=this.ward.markers.forecourt;
  const look=T.MathUtils.smootherstep(t,1.70,2.85)*(1-T.MathUtils.smootherstep(t,7.97,8.59));
  this.shot.blend=T.MathUtils.smootherstep(t,.5,1.44)*(1-T.MathUtils.smootherstep(t,8.41,9.28));
  this.shot.eye.set(l.x+1.27,l.y+1.43,l.z+3.01).lerp(this.lens.set(l.x+1.04,l.y+1.74,l.z+.12),look);
  this.shot.focus.set(l.x+.11,l.y+1.11,l.z-.53).lerp(this.stagedFocus(m),look);
  return this.shot;
 }
 private cameraAim=new T.Vector3();
 private stagedFocus(front:T.Vector3){
  const p=this.pair[0]?.horse.root.position;
  if(!p)return this.cameraAim.copy(front).add(new T.Vector3(0,1.7,0));
  return this.cameraAim.set(Math.min(3.2,Math.max(front.x,p.x)),front.y+1.95,front.z+.22);
 }
}
