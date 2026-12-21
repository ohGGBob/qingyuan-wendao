import * as T from 'three';
import type {Player} from '../types';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import type {MorningStep,MorningWalk,WardMorningVisitRules} from './WardMorningVisitRules';

type P=T.Vector3;
export interface UpperReturn{
 readonly length:number;
 readonly end:P;
 readonly visitor:P;
 sample(p:Pick<Player,'position'|'mode'|'velocity'>,guard:P):MorningWalk;
 companion(s:number,out?:P):P;
}
export interface UpperActors{
 senior(at:P|null,look:P,dt:number,time:number,step:MorningStep,q:number):void;
 reveal(value:boolean,time:number):void;
 turn(yaw:number):void;
}
const V=()=>new T.Vector3();
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,t:string)=>{
 const n=document.createElement(tag);n.textContent=t;return n;
};
const free=new Set<MorningStep>(['upstairs','safe']);
const title=(speaker:string|undefined)=>speaker==='fourth'?'门后的声音':speaker==='senior'?'燕歌':'韩立';

/** The old upstairs door, not a new scenario. The two taps belong to the
 * player only after the companion leaves; revelation remains in front of
 * the threshold. Never advance an unverified guest to the inner exchange. */
export class WardMorningUpperPlay{
 private readonly panel=el('section','');
 private readonly senior=V();
 private readonly glance=V();
 private readonly approach: P;
 private readonly view={eye:V(),focus:V(),blend:0,fov:49,shot:''};
 private previous:MorningStep='upstairs';
 private guide=0;
 private elapsed=0;
 private done=false;
 private tapped=new Set<MorningStep>();
 private player?:Player;
 constructor(private readonly rules:WardMorningVisitRules,readonly path:UpperReturn,private readonly room:WardAudienceRoom,
   private readonly actor:UpperActors,private readonly modal:(v:boolean)=>void,private readonly sound:(k:string,gain:number)=>void,
   private readonly finish:(p:Player)=>void){
  if(rules.route!=='upper')throw new RangeError('Upper return requires a legitimate garden bookmark');
  const gate=room.markers.threshold;
  this.approach=gate.clone().add(new T.Vector3(.02,0,.62));
  this.path.companion(0,this.senior);
  this.panel.className='qy-story';this.panel.setAttribute('aria-label','清晨返楼');this.panel.hidden=true;document.body.append(this.panel);
  room.setOpen(false);
 }
 get motion(){return {step:this.rules.state.step,q:this.rules.progress};}
 get active(){return !this.done&&!free.has(this.rules.state.step);}
 get snapshot(){return {...this.rules.state,door:this.room.open,swing:this.room.swing,mothers:this.rules.staging.mothers,suspectsNews:this.rules.staging.suspectsNews};}
 get marker(){return this.done||this.active?null:this.rules.state.step==='safe'?this.approach:this.path.end;}
 private get focused(){return document.hasFocus()&&!document.hidden;}
 private atHand(p:Player){
  return p.mode==='ground'&&p.position.distanceToSquared(this.approach)<.43**2&&p.position.z>this.room.markers.threshold.z+.34&&p.velocity.lengthSq()<.28;
 }
 prompt(p:Player){
  if(this.active||this.done)return '';
  const ready=this.rules.state.step==='safe'?this.atHand(p):this.path.sample(p,this.senior).near;
  return this.rules.action&&ready?this.rules.prompt:this.rules.state.step==='safe'?'走近门扇，再轻叩两声':'与燕歌沿阶回到二层';
 }
 interact(p:Player){
  if(!this.focused||this.done)return false;
  if(this.active)this.rules.update(0,true);
  const a=this.rules.action;
  if(!a)return false;
  if(a==='wait'&&!this.path.sample(p,this.senior).near||a==='knock'&&!this.atHand(p))return false;
  if(!this.rules.tryInteract(a,true))return false;
  this.player=p;this.changed(p);return true;
 }
 next(){return this.player?this.interact(this.player):false;}
 cancel(){
  if(!this.active||!this.rules.cancel(true))return false;
  this.room.setOpen(false);this.actor.reveal(false,0);this.panel.hidden=true;this.modal(false);
  this.previous='upstairs';this.elapsed=0;this.tapped.clear();return true;
 }
 update(dt:number,p:Player,time:number){
  if(this.done||!Number.isFinite(dt)||dt<=0)return;
  const before=this.rules.state.step;
  const foot=before==='upstairs'&&this.focused?this.path.sample(p,this.senior):undefined;
  if(foot?.onPath){
   const pace=Math.min(7.6,Math.max(1.5,Math.hypot(p.velocity.x,p.velocity.z)+.6));
   this.guide=T.MathUtils.clamp(foot.along,this.guide-pace*dt,this.guide+pace*dt);
   this.path.companion(this.guide,this.senior);
  }
  const s=this.rules.update(dt,this.focused,foot);
  if(s)this.changed(p);
  this.room.update(time);
  if(!this.focused)return;
  if(this.rules.done){
   this.done=true;this.panel.hidden=true;this.modal(false);this.finish(p);return;
  }
  this.elapsed+=dt;
  const step=this.rules.state.step,q=this.rules.progress;
  if(step==='retreat'){
   this.path.companion(this.path.length-8.8*T.MathUtils.smoothstep(q,.04,.98),this.senior);
  }
  const hasCaller=['upstairs','call','reply','order','retreat'].includes(step);
  const focus=step==='retreat'?this.path.companion(Math.max(0,this.path.length-9.8),this.glance):this.room.markers.threshold;
  this.actor.senior(hasCaller?this.senior:null,focus,dt,time,step,q);
  if(this.active&&!['insideTap1','insideTap2','openUpper'].includes(step)){
   const gate=this.room.markers.threshold,look=Math.atan2(gate.x-p.position.x,p.position.z-gate.z);
   const d=Math.atan2(Math.sin(look-p.yaw),Math.cos(look-p.yaw));p.yaw+=d*(1-Math.exp(-dt*7.6));
   this.actor.turn(p.yaw);
  }
  const hit=step==='insideTap1'?.1/.19:step==='insideTap2'?(.295-.19)/(.44-.19):Infinity;
  if(q>=hit&&!this.tapped.has(step)){this.tapped.add(step);this.sound('ward-knock-single',.32);}
  this.actor.reveal(this.rules.staging.mothers.length===4,time);
 }
 private changed(p:Player){
  const step=this.rules.state.step;
  if(this.previous===step)return;
  this.previous=step;
  if(step==='openUpper')this.room.setOpen(true,true);
  this.panel.hidden=!this.active;this.modal(this.active);
  if(!this.active)return;
  p.velocity.set(0,0,0);
  const cue=this.rules.cue;
  this.panel.replaceChildren(el('small','墨府 · 小楼门外'),el('h2',title(cue.speaker)),el('p',cue.line));
  if(this.rules.action){
   const b=el('button',this.rules.prompt);b.type='button';b.onclick=()=>this.next();this.panel.append(b);b.focus({preventScroll:true});
  }
 }
 camera(){
  if(!this.active||!this.player)return null;
  const gate=this.room.markers.threshold,scope=this.rules.state.step;
  const revealed=this.rules.staging.mothers.length===4;
  if(revealed){
   // Threshold perspective: the lens is still outside the room, but ahead
   // of the waiting player's face, rather than inside his cheek or hair.
   this.view.eye.copy(gate).add(new T.Vector3(-.16,1.66,.28));
   this.view.focus.copy(gate).add(new T.Vector3(.48,1.08,-4.04));
   this.view.fov=51;this.view.shot='ward-upper-reveal';
  }else{
   const closer=scope==='insideTap1'||scope==='insideTap2'||scope==='openUpper';
   this.view.eye.copy(gate).add(new T.Vector3(closer?1.38:1.87,closer?1.56:1.48,1.16));
   this.view.focus.copy(gate).add(new T.Vector3(-.31,1.17,.28));
   this.view.fov=closer?44:52;this.view.shot='ward-upper-before';
  }
  this.view.blend=.98;
  return this.view;
 }
}
