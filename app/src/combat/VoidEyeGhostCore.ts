import {Box3,Ray,Vector3} from 'three';
import type {Collider} from '../types';
type Phase='idle'|'decoys'|'sensed'|'black-ray'|'revealed'|'gone';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const sat=(n:number)=>Math.min(1,Math.max(0,n));
const yawFrom=(a:Vector3,b:Vector3)=>Math.atan2(b.x-a.x,a.z-b.z);
const turn=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
export class VoidEyeGhostCore{
 phase:Phase='idle';
 readonly locus=new Vector3();
 readonly form=new Vector3();
 readonly at=new Vector3();
 readonly beamOrigin=new Vector3();
 readonly beamTip=new Vector3();
 readonly decoys=Array.from({length:7},()=>({p:new Vector3(),alive:true,reappear:0,age:0}));
 readonly events:string[]=[];
 readonly shotDirection=V();
 private readonly incoming=new Ray();
 private readonly intersection=V();
 private readonly hurt=new Box3();
 private readonly targetBox=new Box3();
 private readonly travel=new Vector3();
 private readonly result=new Vector3();
 private now=0;
 private elapsed=0;
 private travelLen=0;
 private hintAge=0;
 private after=0;
 private candidate=false;
 miss=0;
 charges=3;
 pureSense=false;
 cueBearing=0;
 rippled=false;
 replaced=0;
 bodyFound=false;
 constructor(readonly mark:Vector3,readonly boxes:Collider[]){
  this.locus.copy(mark).add(V(1.30,1.59,6.64));
  this.form.copy(mark).add(V(-2.32,0,8.15));
  this.at.copy(this.locus);
 }
 start(actor:Vector3){
  if(actor.distanceTo(this.mark)>2.2||!['idle','gone','revealed'].includes(this.phase))return false;
  this.phase='decoys';this.now=this.elapsed=this.travelLen=this.hintAge=this.after=this.replaced=this.miss=0;
  this.at.copy(this.locus);this.rippled=this.bodyFound=this.pureSense=false;this.charges=3;this.events.length=0;
  this.decoys.forEach((d,i)=>{d.p.copy(this.mark).add(V((i-3)*1.01,0,-5.8-(i%3)*1.3));d.alive=true;d.age=0;d.reappear=0});
  this.events.push('repeating-white-apparitions');return true;
 }
 disperse(actor:Vector3,yaw:number){
  if(this.phase!=='decoys'&&this.phase!=='sensed'||actor.distanceTo(this.mark)>2.8||Math.abs(turn(yaw))>.83)return false;
  let hit=0;
  for(let i=0;i<this.decoys.length;i++){
   const d=this.decoys[i];if(i%3===2||!d.alive)continue;d.alive=false;d.reappear=.38+i*.061;hit++;
  }
  if(hit)this.events.push('grey-silk-breaks-some-transient-figures');
  return hit>0;
 }
 sense(actor:Vector3){
  if(this.phase!=='sensed'&&this.phase!=='decoys'||actor.distanceTo(this.mark)>2.7)return false;
  this.cueBearing=yawFrom(actor,this.locus);this.hintAge=6.4;this.phase='sensed';this.pureSense=true;
  this.events.push('thought-feels-behind-without-seeing-through-robe');return true;
 }
 cast(actor:Vector3,yaw:number){
  if(this.phase!=='sensed'||this.hintAge<=0||this.charges<=0||!Number.isFinite(yaw))return false;
  this.charges--;this.elapsed=0;this.travelLen=0;this.candidate=false;
  this.shotDirection.set(Math.sin(yaw),0,-Math.cos(yaw));
  this.beamOrigin.copy(actor).add(V(0,1.59,0));this.beamTip.copy(this.beamOrigin);
  this.phase='black-ray';this.events.push('third-eye-black-column-physical-flight');return true;
 }
 tick(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.11,dt);this.now+=dt;
  this.hintAge=Math.max(0,this.hintAge-dt);
  if(this.phase==='sensed'&&this.hintAge<=0){this.phase='decoys';this.pureSense=false}
  if(this.phase==='decoys'||this.phase==='sensed'||this.phase==='black-ray'){
   for(const d of this.decoys){
    if(d.alive)continue;
    d.age+=dt;
    if(d.age>=d.reappear){d.age=0;d.alive=true;this.replaced++;this.events.push('white-figure-splits-again')}
   }
  }
  if(this.phase==='black-ray'){
   this.elapsed+=dt;
   if(this.elapsed<.125)return;
   this.travel.copy(this.beamTip);const dist=Math.min(12-this.travelLen,dt*39);
   this.incoming.set(this.travel,this.shotDirection);
   this.hurt.min.copy(this.locus).add(V(-.63,-.69,-.63));this.hurt.max.copy(this.locus).add(V(.63,.69,.63));
   let stop=dist;
   const hit=this.incoming.intersectBox(this.hurt,this.result);
   if(hit&&this.travel.distanceTo(hit)<=stop){stop=this.travel.distanceTo(hit);this.candidate=true}
   for(const b of this.boxes){
    this.targetBox.copy(b.box);const h=this.incoming.intersectBox(this.targetBox,this.intersection);
    if(h&&this.travel.distanceTo(h)<stop){stop=this.travel.distanceTo(h);this.candidate=false}
   }
   this.beamTip.copy(this.travel).addScaledVector(this.shotDirection,stop);this.travelLen+=stop;
   if(this.candidate){this.rippled=true;this.bodyFound=true;this.phase='revealed';this.after=0;this.at.copy(this.form);
    this.decoys.forEach(d=>d.alive=false);this.events.push('black-distortion-then-one-unharmed-white-robe');}
   else if(stop<dist||this.travelLen>=11.999){this.miss++;this.phase=this.charges===0?'gone':'sensed';this.hintAge=this.charges>0?Math.max(this.hintAge,1.3):0;this.events.push('black-beam-does-not-automatically-find-target');}
  }else if(this.phase==='revealed'){
   this.after+=dt;
   this.at.copy(this.locus).add(V(0,-1.56,0)).lerp(this.form,sat(this.after/.33));
   if(this.after>.20)this.rippled=false;
  }
 }
}
