import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import type {MorningStep,WardMorningVisitRules} from './WardMorningVisitRules';
import {WardMorningGardenRoute} from './WardMorningGardenRoute';

type P=T.Vector3;
export type GardenCastFrame={step:MorningStep;q:number;talk?:string;hero:Player;senior:P;eldest:P|null;guest:P|null;dt:number;time:number};
export interface MorningGardenCast{pose(scene:GardenCastFrame):void;}
const V=()=>new T.Vector3();
const el=<K extends keyof HTMLElementTagNameMap>(name:K,value:string)=>{
 const n=document.createElement(name);n.textContent=value;return n;
};
const names:Record<string,string>={senior:'燕歌',eldest:'墨玉珠',guest:'吴剑鸣',self:'韩立'};

/** Continue an already completed guest-wing bookmark, using the same
 * morning visitor instead of respawning him in a different district. */
export class WardMorningGardenPlay{
 readonly path:WardMorningGardenRoute;
 private readonly panel=el('section','');
 private senior=V();
 private girl=V();
 private guest=V();
 private view={focus:V(),eye:V(),blend:0,fov:49,shot:''};
 private face=V();
 private guideProgress=.76;
 private previous:MorningStep='toGarden';
 private finished=false;
 private actorMemo?:Player;
 constructor(private readonly rules:WardMorningVisitRules,private readonly court:WardInterior,entrance:P,
  private readonly cast:MorningGardenCast,private readonly modal:(on:boolean)=>void,private readonly ended:(p:Player)=>void){
  if(rules.route!=='garden')throw new RangeError('This scene requires the prior guest wing to be complete');
  this.path=new WardMorningGardenRoute(court,entrance);
  this.senior.copy(this.path.companion(this.guideProgress));
  this.panel.className='qy-story';this.panel.setAttribute('aria-label','园中相遇');this.panel.hidden=true;document.body.append(this.panel);
 }
 private get focus(){return !document.hidden&&document.hasFocus();}
 get marker(){return !this.finished&&!this.active?this.path.end:null;}
 get active(){return this.rules.active&&!this.finished&&this.rules.state.step!=='linger';}
 private atShoulder(p:Player){
  const d=p.position.distanceToSquared(this.senior);
  return p.mode==='ground'&&d>.48**2&&d<.68**2&&p.velocity.lengthSq()<.31;
 }
 get state(){return {...this.rules.state,pair:this.rules.staging.pair,done:this.finished};}
 prompt(p:Player){
  if(this.finished||this.active)return '';
  if(this.rules.state.step==='linger')return this.atShoulder(p)?this.rules.prompt:p.position.distanceToSquared(this.senior)<.48**2?'稍退半步，留出抬手的空当':'走到燕歌外侧，再拍他的肩';
  if(this.rules.action&&this.path.sample(p,this.senior).near)return this.rules.prompt;
  return '和燕歌沿西园月洞门走到树荫下';
 }
 tryStart(p:Player){
  if(this.finished||this.active||!this.focus)return false;
  const tap=this.rules.state.step==='linger';
  if(tap)this.rules.update(0,true);
  if(!this.rules.action||!(tap?this.atShoulder(p):this.path.sample(p,this.senior).near))return false;
  if(!this.rules.tryInteract(this.rules.action,true))return false;
  this.actorMemo=p;this.changed(p);return true;
 }
 next(){
  // Refresh focus before taking a new key edge. A zero-length clock update
  // cannot finish a cue, and inactive walking samples are never credited.
  if(this.active&&this.focus)this.rules.update(0,true);
  const a=this.rules.action,p=this.actorMemo;
  if(!a||!p||!this.active||!this.rules.tryInteract(a,this.focus))return false;
  this.changed(p);return true;
 }
 cancel(){
  if(!this.active||!this.rules.cancel(true))return false;
  this.actorMemo=undefined;this.previous='toGarden';this.panel.hidden=true;this.modal(false);
  return true;
 }
 private setPair(step:MorningStep,q:number,s:'guest'|'eldest'){
  const i=s==='guest'?1:0,pos=i===1?this.guest:this.girl;
  pos.copy(this.path.pair[i]);
  if(step==='ladyLeaves'&&i===0||step==='guestLeaves'){
   const advance=i===0&&step==='guestLeaves'?1+q*.49:T.MathUtils.smoothstep(q,.06,.98);
   pos.z+=advance*(i===0?2.37:2.06);pos.x+=advance*(i===0?.54:.35);
  }else if(step==='recognise'){
   const travel=1-T.MathUtils.smoothstep(q,.07,.73);
   pos.z+=.88*travel;pos.x+=.21*travel;
  }
  pos.y=this.court.ground(pos.x,pos.z,this.path.end.y+.18);
  return pos;
 }
 update(dt:number,p:Player,time:number){
  if(this.finished||!Number.isFinite(dt)||dt<=0)return;
  const walk=this.rules.walking&&this.focus?this.path.sample(p,this.senior):undefined;
  if(walk?.onPath){
   const desired=Math.min(this.path.length,walk.along+.85);
   const pace=Math.max(1.16,Math.hypot(p.velocity.x,p.velocity.z)+.58);
   this.guideProgress=T.MathUtils.clamp(desired,this.guideProgress-dt*pace,this.guideProgress+dt*pace);
   this.path.companion(this.guideProgress,this.senior);
   if(this.path.length-this.guideProgress<.85)
    this.senior.z-=.13*T.MathUtils.smoothstep(this.guideProgress,this.path.length-.85,this.path.length);
  }
  const next=this.rules.update(dt,this.focus,walk);
  if(next)this.changed(p);
  if(!this.focus)return;
  if(this.rules.done){
   this.finished=true;this.panel.hidden=true;this.modal(false);this.ended(p);return;
  }
  const cue=this.rules.cue,q=this.rules.progress;
  const pair=this.rules.staging.pair!=='away';
  const gd=pair&&cue.step!=='guestLeaves'?this.setPair(cue.step,q,'eldest'):
   cue.step==='guestLeaves'&&q<.38?this.setPair(cue.step,q,'eldest'):null;
  const gs=pair?this.setPair(cue.step,q,'guest'):null;
  if(this.active){
   this.face.copy(gd??gs??this.senior);
   if(['silence','distracted','linger','rouse','confide'].includes(cue.step))this.face.copy(this.senior);
   const a=Math.atan2(this.face.x-p.position.x,p.position.z-this.face.z);
   const d=Math.atan2(Math.sin(a-p.yaw),Math.cos(a-p.yaw));
   p.yaw+=d*(1-Math.exp(-dt*7.4));
  }
  this.cast.pose({step:cue.step,q,talk:cue.speaker,hero:p,senior:this.senior,eldest:gd,guest:gs,dt,time});
 }
 private changed(p:Player){
  const step=this.rules.state.step;
  if(step===this.previous)return;
  this.previous=step;
  this.modal(this.active);this.panel.hidden=!this.active;
  if(!this.active)return;
  p.velocity.set(0,0,0);
  const cue=this.rules.cue;
  this.panel.replaceChildren(el('small','墨府 · 西园树荫'),el('h2',names[cue.speaker??'']??'途中遇客'),el('p',cue.line));
  if(this.rules.action){
   const b=el('button',this.rules.prompt);b.type='button';b.onclick=()=>this.next();this.panel.append(b);b.focus({preventScroll:true});
  }
 }
 camera(){
  if(!this.active||!this.actorMemo)return null;
  const step=this.rules.state.step,base=this.path.end;
  const early=step==='recognise'||step==='askSenior';
  const later=this.rules.staging.pair!=='away';
  if(early){
   this.view.eye.copy(base).add(new T.Vector3(-3.04,1.665,-2.49));
   this.view.focus.copy(base).add(new T.Vector3(-.32,1.015,1.03));
   this.view.fov=36;this.view.shot='wing-garden-arrival';
  }else if(later){
   this.view.eye.copy(base).add(new T.Vector3(-3.51,1.74,3.76));
   this.view.focus.copy(base).add(new T.Vector3(-.34,1.124,1.02));
   this.view.fov=37;this.view.shot='wing-garden-cross';
  }else{
   this.view.eye.copy(base).add(new T.Vector3(-2.552,1.778,1.78));
   this.view.focus.copy(base).add(new T.Vector3(-.421,1.32,-.008));
   this.view.fov=36;this.view.shot='wing-garden-companions';
  }
  this.view.blend=1;
  return this.view;
 }
 dispose(){this.panel.remove();}
}
