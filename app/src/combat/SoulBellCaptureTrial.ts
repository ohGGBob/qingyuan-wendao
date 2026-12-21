import {Box3,Vector3} from 'three';
import type {Collider,Player} from '../types';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import {SoulBellCaptureCore,soulBellCaptureTuning} from './SoulBellCaptureCore';
import {SoulBellCaptureVisual} from './SoulBellCaptureVisual';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Field={ground(x:number,z:number,y:number):number;colliders:readonly {box:Collider['box']}[];waterLevel?:number};
type Stage=ConstructorParameters<typeof SoulBellCaptureVisual>[0];
type Sound=(cue:string,vol:number)=>void;
const candidates=Object.freeze([[13,-8],[12,-10],[16,-9],[14,-11],[11,-12],[9,-8]] as const);
export function soulBellChamber(field:Field,mark:Vector3){
 for(const [dx,dz] of candidates){
  const x=mark.x+dx,z=mark.z+dz,y=field.ground(x,z,mark.y+3);
  if(!Number.isFinite(y)||Math.abs(y-mark.y)>2.6||(field.waterLevel!==undefined&&y<field.waterLevel+.17))continue;
  const body=new Box3(V(x-PLAYER_RADIUS,y+.04,z-PLAYER_RADIUS),V(x+PLAYER_RADIUS,y+PLAYER_HEIGHT,z+PLAYER_RADIUS));
  if(field.colliders.some(c=>body.intersectsBox(c.box)))continue;
  const rim=[[.42,0],[-.42,0],[0,.42],[0,-.42]];
  if(rim.some(([ox,oz])=>Math.abs(field.ground(x+ox,z+oz,y+.22)-y)>.24))continue;
  return V(x,y,z);
 }
 return null;
}
/** A standalone precursor to Ch. 1323; only this adapter can move a trial
 * actor after the checked array transition. The formal actor is never handed in. */
export class SoulBellCaptureTrial{
 readonly rules:SoulBellCaptureCore;
 readonly art:SoulBellCaptureVisual;
 readonly marker:Vector3;
 readonly enabled:boolean;
 private reacted=0;
 private savedFacing=0;
 private readonly eye=V();
 private readonly focus=V();
 private readonly cam={eye:this.eye,focus:this.focus,fov:47,blend:.90,shot:'soul-bell-shadow'};
 constructor(scene:Stage,private readonly field:Field,mark:Vector3,private sound:Sound,private note:(s:string)=>void){
  const chamber=soulBellChamber(field,mark);
  this.enabled=!!chamber;this.marker=mark.clone();
  this.rules=new SoulBellCaptureCore(mark.clone().add(V(0,0,-6.2)),chamber??mark.clone().add(V(16,0,-8)),(a,b)=>{
   if(!this.enabled||a.distanceTo(b)<7||!Number.isFinite(a.x+a.y+a.z))return false;
   const confirm=soulBellChamber(field,this.marker);return !!confirm&&confirm.distanceToSquared(b)<.000004;
  });
  this.art=new SoulBellCaptureVisual(scene);
 }
 get nightLevel(){return this.rules.transferConfirmed?.91:.64}
 get promptKey(){
  const r=this.rules;
  if(!this.enabled)return null;
  if(r.phase==='idle'||r.phase==='outside'||r.phase==='sealed')return 'F';
  if(r.phase==='rising'&&!r.aura)return 'K';
  if(r.phase==='lattice'&&!r.sweep&&r.lifePhase<soulBellCaptureTuning.sweepEnds)return 'X';
  return null;
 }
 get cue(){
  if(!this.enabled)return '此处未找到稳妥的阴魂空间落点，未开始演练。';
  const r=this.rules;
  switch(r.phase){
   case 'idle':return 'F 观千魂铃前场 · 铃是对手所持，不给韩立';
   case 'bell':return '对手敲铃，裂口被逐次撑开；听阴风，不抢攻';
   case 'rising':return r.aura?'金光和元磁神光都已升起 · 留意黑丝':'面向裂口 K 抬起已有的元磁神光与金护';
   case 'threads':return '黑丝只绕身，暂不伤人；看它真正落成乌阵';
   case 'lattice':return r.sweep?'灰光来迟，乌阵并未被扫掉':'X 试以灰光扫乌阵；近处黑线仍在';
   case 'pulled':return '乌阵摄入的是整个身形 · 黑暗里只闻鬼声';
   case 'sealed':return '外边裂口已合。F 回到演练起点，或在试游选下一段带茧脱出。';
   case 'outside':return '练场空间未成功摄入，回到原点按 F 重演';
  }
 }
 operate(key:string,p:Player,facing:number,onRewind:()=>void=()=>{}){
  if(!this.enabled)return false;
  if(key==='F'&&this.rules.phase==='sealed'){
   const m=this.marker,y=this.field.ground(m.x,m.z,m.y+.18);
   const body=new Box3(V(m.x-PLAYER_RADIUS,y+.04,m.z-PLAYER_RADIUS),V(m.x+PLAYER_RADIUS,y+PLAYER_HEIGHT,m.z+PLAYER_RADIUS));
   if(!Number.isFinite(y)||Math.abs(y-m.y)>.18||this.field.colliders.some(c=>body.intersectsBox(c.box)))return false;
   if(!this.rules.rewind())return false;
   p.position.set(m.x,y,m.z);p.velocity.set(0,0,0);p.mode='ground';this.reacted=0;onRewind();
   return true;
  }
  if(key==='F'&&p.position.distanceTo(this.marker)<2.65&&this.rules.start(p)){
   this.reacted=0;this.savedFacing=facing;return true;
  }
  if(key==='K')return this.rules.strengthen(p,facing);
  if(key==='X')return this.rules.trySweep(p);
  return false;
 }
 update(dt:number,p:Player,facing:number,onMove:()=>void){
  this.savedFacing=facing;
  const r=this.rules;
  r.advance(dt,p,pos=>{p.position.copy(pos);p.velocity.set(0,0,0);onMove()});
  const events=r.events;
  while(this.reacted<events.length){
   const event=events[this.reacted++];
   if(event.cause==='bellPulse')this.sound('soul-bell-toll',event.pitch??.6);
   if(event.cause==='raisedAura')this.sound('jade-wave',.38);
   if(event.cause==='threadsAppear')this.sound('soul-bell-threads',.42);
   if(event.cause==='sweepTooLate')this.sound('transit-break',.36);
   if(event.cause==='takenInside'){this.sound('soul-bell-captured',.39);this.note('元磁灰光未能挡住这座空间阵。');}
   if(event.cause==='sealedCrack')this.sound('soul-bell-sealed',.32);
  }
  this.art.update(r,p.position,facing);
 }
 view(aspect:number,interrupt:boolean,p:Player){
  const r=this.rules;
  if(interrupt||r.phase!=='rising'&&r.phase!=='lattice')return null;
  if(r.lifePhase<.04)return null;
  const side=this.savedFacing;
  this.focus.copy(p.position).lerp(r.adversary,r.phase==='rising'?.41:.22).add(V(0,1.31,0));
  this.eye.copy(p.position).add(V(-2.58*Math.cos(side),2.06,4.10+1.34*Math.sin(side))).addScaledVector(V(Math.sin(side),0,-Math.cos(side)),aspect<.8?-1.4:0);
  this.cam.fov=aspect<.8?58:46;
  this.cam.shot=r.phase==='rising'?'soul-bell-six-pulses':'soul-bell-black-lattice';
  return this.cam;
 }
 dispose(){this.art.dispose();}
}
