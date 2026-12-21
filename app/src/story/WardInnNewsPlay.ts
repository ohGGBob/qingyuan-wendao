import * as T from 'three';
import type {Player} from '../types';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {CharacterSculptor as Sculptor} from '../character/CharacterSculptor';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {WardBedsideSeat} from '../character/WardBedsideSeat';
import type {WardInnRoom} from '../world/harbor/WardInnRoom';
import type {WorldBuilder} from '../world/WorldBuilder';
import {Physics} from '../engine/Physics';
import {WardInnNewsRules,type WardInnAccord} from './WardInnNewsRules';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const shortest=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
function el<K extends keyof HTMLElementTagNameMap>(tag:K,copy=''){const n=document.createElement(tag);n.textContent=copy;return n;}
type Receipt=NonNullable<WardInnNewsRules['rumor']>|WardInnAccord;
export class WardInnNewsPlay{
 readonly sun=new Sculptor('dockBroker');
 readonly rules:WardInnNewsRules;readonly seat:WardBedsideSeat;
 private readonly motor:Physics;private readonly animator:SkeletonAnimator;
 private readonly panel=el('section');private readonly greet: T.Vector3;
 private readonly npc:Player={position:V(),velocity:V(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:0,maxQi:0,
  stamina:100,maxStamina:100,herbs:0,stones:0,pearls:0,invulnerable:0};
 private p:Player|null=null;private sitAge=0;private rise=0;private riseFrom=1;private holding:'none'|'down'|'stay'|'up'='none';
 private receipt:Receipt|null=null;private signature='';
 private readonly lens={eye:V(),focus:V(),shot:'ward-inn-bedside',fov:49,blend:.94};
 constructor(scene:T.Scene,private readonly world:WorldBuilder,readonly inn:WardInnRoom,private readonly hero:CharacterSculptor,
  prior:{beat:number;reachedOwnInn?:true;heardSunReport?:true;rumorOnly?:true},private readonly modal:(active:boolean)=>void,private readonly say:(s:string)=>void,
  private readonly complete:(p:Player,receipt:Receipt)=>void){
  this.seat=new WardBedsideSeat(hero,inn);
  this.greet=inn.group.localToWorld(V(.83,0,-2.10));
  this.rules=new WardInnNewsRules({entry:inn.vestibule,sunEntry:inn.reportSpot,bed:inn.bedside,report:inn.reportSpot},prior);
  this.motor=new Physics(world);this.npc.position.copy(inn.reportSpot);
  this.animator=new SkeletonAnimator(this.sun,(x,z,y)=>world.ground(x,z,y));
  this.sun.root.name='孙二狗 · 客栈候信';this.sun.root.position.copy(this.npc.position);
  this.sun.parts.sword.visible=this.sun.parts.sky.visible=this.sun.parts.satchel.visible=false;
  scene.add(this.sun.root);
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','客栈来信');document.body.append(this.panel);
 }
 get active(){return this.holding!=='none';}
 private focus(){return document.hasFocus()&&!document.hidden}
 private sample(p:Player){return {hero:p,sun:this.npc,focused:this.focus(),seatWitness:this.seat.seated};}
 get mark(){return this.rules.phase==='greet'?this.greet:this.inn.bedside;}
 get state(){return {phase:this.rules.phase,pose:this.holding,proof:this.seat.seated,text:this.rules.text?.speaker??null,
  receipt:this.rules.rumor,accord:this.rules.accord,answerStage:this.rules.answerStage,sun:this.npc.position.toArray(),bed:this.inn.bedside.toArray(),metrics:this.rules.distances};}
 prompt(p:Player){
  if(this.rules.phase==='greet'&&p.position.distanceToSquared(this.inn.vestibule)<2.08**2)
   return this.rules.distances.greet>1.2&&p.position.distanceToSquared(this.npc.position)<1.90**2?'孙二狗 · 到屋里说':'等孙二狗迎过来';
  if((this.rules.phase==='rumor'||this.rules.phase==='replySit')&&p.position.distanceToSquared(this.inn.bedside)<1.68**2)return '坐回床边 · 听孙二狗的答复';
  if((this.rules.phase==='follow'||this.rules.phase==='sit')&&p.position.distanceToSquared(this.inn.bedside)<1.68**2)
   return this.rules.phase==='sit'?'在床边坐下问话':'走到这张床边 · 等孙二狗进屋';
  return '';
 }
 open(p:Player){
  this.p=p;if(this.active||!this.focus())return false;
  if(this.rules.phase==='greet'){
   if(!this.rules.interact(this.sample(p)))return false;
   this.say('韩立：先到我屋里说。走到床边，等孙二狗跟上。');this.animator.gesture('salute');return true;
  }
  if(p.mode!=='ground'||p.velocity.length()>.38||p.position.distanceToSquared(this.inn.bedside)>.62**2)return false;
  if(this.rules.phase==='rumor'){if(!this.rules.beginReply(this.sample(p)))return false;}
  if(this.rules.phase!=='sit'&&this.rules.phase!=='replySit')return false;
  p.velocity.set(0,0,0);this.sitAge=this.rise=0;this.holding='down';this.modal(true);return true;
 }
 private advanceNPC(dt:number,p:Player,t:number){
  const phase=this.rules.phase;
  let goal:T.Vector3|null=null;
  if(phase==='greet'&&p.position.distanceToSquared(this.inn.vestibule)<2.08**2)goal=this.greet;
  if((phase==='follow'||phase==='sit'||this.active)&&this.rules.distances.hero>1.35)goal=this.inn.reportSpot;
  const start=this.npc.position,dx=goal?goal.x-start.x:0,dz=goal?goal.z-start.z:0,length=Math.hypot(dx,dz);
  const gap=Math.hypot(start.x-p.position.x,start.z-p.position.z);
  const rate=length>.052&&gap>.74?Math.min(.38,.10+length*.30):0;
  const direction:[number,number]=length>1e-5?[rate*dx/length,-rate*dz/length]:[0,0];
  const n=Math.ceil(Math.min(dt,.1)/(1/90)),h=n?Math.min(dt,.1)/n:0;
  if(this.focus())for(let i=0;i<n;i++)this.motor.update(h,this.npc,{axes:()=>direction,down:()=>false,shift:false} as never,0,0);
  else this.npc.velocity.set(0,0,0);
  const yaw=Math.atan2(rate>0?dx:p.position.x-start.x,rate>0?-dz:start.z-p.position.z);
  this.npc.yaw+=shortest(yaw-this.npc.yaw)*(1-Math.exp(-dt*10.4));
  this.sun.root.position.copy(start);this.sun.root.rotation.y=Math.PI-this.npc.yaw;
  this.animator.update(dt,this.npc,null,t,false,true);
  this.sun.animateDetail(t,.03,gap);this.sun.root.updateMatrixWorld(true);
 }
 update(dt:number,p:Player,t:number){
  this.p=p;this.advanceNPC(dt,p,t);
  const focused=this.focus(),h=focused?Math.min(.095,Math.max(0,dt)):0;
  if(this.holding==='down')this.sitAge+=h;
  if(this.holding==='up')this.rise+=h;
  this.rules.tick(dt,this.sample(p));
  if(this.holding==='down'&&this.rules.interact(this.sample(p)))this.holding='stay';
  if(this.holding==='stay')this.paint(false);
  if(this.holding==='up'&&this.rise>.52){
   this.holding='none';this.seat.release();this.sun.setVocalPose(0);this.panel.hidden=true;this.signature='';this.modal(false);
   const done=this.receipt;if(done){this.receipt=null;this.complete(p,done);}
  }
 }
 beforeCloth(){
  if(!this.active||!this.p)return;
  const weight=this.holding==='up'?Math.max(0,1-this.rise/.52)*this.riseFrom:Math.min(1,this.sitAge/.78);
  this.seat.apply(this.p,weight,this.holding==='down'?Math.max(0,Math.min(1,(this.sitAge-.62)/.55)):1);
  const l=this.rules.text,age=this.rules.elapsed;
  const q=l?.speaker==='韩立'?Math.max(0,1-age/1.08):0;
  const a=l?.speaker==='孙二狗'?Math.max(0,1-age/1.12):0;
  this.hero.setVocalPose(q*(.15+.27*Math.sin(age*32)**2));
  this.sun.setVocalPose(a*(.18+.28*Math.sin(age*36)**2));
 }
 next(){
  if(!this.p||this.holding!=='stay'||!this.rules.interact(this.sample(this.p)))return false;
  const result=this.rules.phase==='rumor'?this.rules.rumor:this.rules.accord;
  if(result){this.receipt=result;this.holding='up';this.rise=0;this.riseFrom=1;this.panel.hidden=true;}
  else{
   if(this.rules.answerStage==='agreed')this.animator.gesture('salute');
   this.paint(true);
  }
  return true;
 }
 cancel(){
  if(!this.active||this.receipt)return false;
  this.rules.cancel();
  if(this.holding!=='up'){this.rise=0;this.riseFrom=this.holding==='down'?Math.min(1,this.sitAge/.78):1;this.holding='up';}
  this.panel.hidden=true;this.signature='';return true;
 }
 private paint(force:boolean){
  const l=this.rules.text;if(!l)return;
  const ready=this.rules.canNext,sig=l.speaker+l.text+String(ready);
  if(!force&&sig===this.signature)return;
  this.signature=sig;this.panel.hidden=false;
  this.panel.dataset.innTrack=this.rules.phase==='reply'?'reply':'news';
  const row=el('div');row.className='qy-story-actions';
  const b=el('button',ready?'继续':'听完这一句');b.type='button';b.disabled=!ready;b.dataset.innNews='next';b.onclick=()=>this.next();
  const pause=el('button','先歇一会儿');pause.type='button';pause.dataset.innNews='pause';pause.onclick=()=>this.cancel();
  row.append(b,pause);this.panel.replaceChildren(el('small','嘉元城 · 客栈居室'),el('h2',l.speaker),el('p',l.text),row);
  if(this.rules.answerStage==='hesitate')this.panel.querySelector('small')!.textContent='嘉元城 · 孙二狗仍有顾虑';
  if(ready)b.focus({preventScroll:true});
 }
 dispose(){this.panel.remove();this.sun.root.removeFromParent();this.seat.release();}
 camera(){
  if(!this.active||!this.p)return null;
  const slim=innerWidth<innerHeight*.8,word=this.rules.text?.speaker;
  this.lens.eye.copy(this.inn.group.localToWorld(word==='孙二狗'?V(-1.08,1.65,-5.52):V(.9,1.72,-3.16)));
  this.lens.focus.copy(word==='孙二狗'?this.npc.position.clone().add(V(0,1.44,0)):this.seat.anchor.add(V(0,.64,0)));
  this.lens.shot=word==='孙二狗'?'ward-inn-sun-reports':'ward-inn-han-bedside';
  this.lens.fov=slim?55:46;return this.lens;
 }
}
