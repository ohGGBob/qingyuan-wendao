import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import {WardGardenEscortRoute} from './WardGardenEscortRoute';
import {WardFragrantPillsRules,type FragrantAction,type FragrantStep,type FragrantTone} from './WardFragrantPillsRules';

type Cue=(name:string,gain:number)=>void;
type Point=(p:T.Vector3,yaw:number,dt:number,clock:number,step:FragrantStep,t:number)=>void;
export interface EscortActor{
 point:Point;
 hide():void;
}
export interface EscortHands{
 pose(step:FragrantStep,t:number,dt:number,tone?:FragrantTone|null):void;
 cancel():void;
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const toYaw=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,a.z-b.z);
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,s:string)=>{
 const q=document.createElement(tag);q.textContent=s;return q;
};
const hands=new Set<FragrantStep>(['draw','toss','catch','explain','open','sniff','close','doubt','verify','resume']);

/** World adapter for the moonlit conversation. It lends the camera/avatar,
 * never invents inventory transactions or accepts completed state from saves. */
export class WardFragrantPillsPlay{
 readonly path:WardGardenEscortRoute;
 private readonly rules=new WardFragrantPillsRules();
 private readonly panel=el('section','');
 private readonly stance=V();
 private readonly guide=V();
 private readonly center=V();
 private readonly aim=V();
 private readonly nextGuide=V();
 private readonly view={eye:V(),focus:V(),blend:0,fov:45};
 private elapsed=0;
 private guided=0;
 private confirmed=false;
 private player?:Player;
 constructor(room:WardInterior,private readonly actor:EscortActor,private readonly rig:EscortHands,private readonly modal:(a:boolean)=>void,
    private readonly sound:Cue,private readonly turn:(angle:number)=>void,private readonly done:(p:Player,answer:FragrantTone)=>void){
  this.path=new WardGardenEscortRoute(room);
  this.panel.className='qy-story';this.panel.hidden=true;
  this.panel.setAttribute('aria-label','月下萦香丸');document.body.append(this.panel);
 }
 get active(){return this.rules.active;}
 get snapshot(){return {...this.rules.state,bottle:this.rules.bottle,confirmed:this.confirmed};}
 get marker(){return this.rules.done||this.active?null:this.rules.state.step==='follow'?this.path.exit:this.path.meet;}
 prompt(p:Player){
  if(this.rules.done||this.active)return '';
  if(this.rules.state.step==='follow')return '跟彩环沿月下小路再走几步';
  if(this.path.nearMeet(p)&&this.rules.actions.length)return this.rules.actions[0].prompt;
  return '';
 }
 tryStart(p:Player){
  if(this.rules.state.step!=='approach'||!this.path.nearMeet(p))return false;
  if(!this.rules.tryInteract('listen',this.focused))return false;
  this.player=p;this.stance.copy(p.position);p.velocity.set(0,0,0);this.elapsed=0;
  this.guide.copy(this.path.guide);
  this.modal(true);this.panel.hidden=false;this.draw();return true;
 }
 next(action?:FragrantAction){
  if(!this.active)return false;
  const a=action??this.rules.actions[0]?.action;
  if(!a||!this.rules.tryInteract(a,this.focused))return false;
  this.changed();return true;
 }
 cancel(){
  if(!this.rules.cancel(true))return false;
  this.rig.cancel();this.actor.hide();this.player=undefined;this.elapsed=0;this.guided=0;
  this.panel.hidden=true;this.modal(false);return true;
 }
 private get focused(){return !document.hidden&&document.hasFocus();}
 camera(){
  if(!this.active)return null;
  const u=T.MathUtils.smoothstep(this.elapsed,.10,.79);
  const inspect=['explain','open','sniff','close','doubt','verify'].includes(this.rules.state.step);
  const a=this.stance,b=this.guide;
  this.center.copy(a).lerp(b,inspect?.88:.49);
  const x=b.x-a.x,z=b.z-a.z,n=Math.max(.001,Math.hypot(x,z));
  // Keep the full silhouette-to-silhouette throw on one continuous take.
  // Once the porcelain settles, move into an over-shoulder view of the
  // recipient; the profile and wrist must both clear the subtitle card.
  const side=inspect?1.82:3.19,along=inspect?-.88:.36;
  this.view.eye.set(this.center.x+(z*side+x*along)/n,this.center.y+(inspect?1.68:1.82),this.center.z+(-x*side+z*along)/n);
  this.view.focus.copy(this.center);this.view.focus.y+=inspect?1.31:1.20;
  this.view.fov=48;this.view.blend=.94*u;
  return this.view;
 }
 update(dt:number,p:Player,clock:number){
  if(this.rules.done||!Number.isFinite(dt)||dt<=0)return;
  const fresh=this.focused;
  const was=this.rules.state.step;
  const walk=this.rules.walking&&fresh?this.path.trackedSample(was==='follow'?'follow':'approach',p):undefined;
  const step=this.rules.update(dt,fresh,walk);
  if(step==='stop'&&this.player===p&&this.rules.state.tone){
   this.confirmed=true;this.actor.hide();this.rig.cancel();this.done(p,this.rules.state.tone);return;
  }
  if(step)this.changed();
  if(!fresh)return;
  if(this.active){
   this.elapsed+=Math.min(.10,dt);
   const side=wrap(toYaw(p.position,this.guide)-p.yaw);
   p.yaw=wrap(p.yaw+side*(1-Math.exp(-Math.min(dt,.10)*7.8)));
   this.turn(p.yaw);
   const step=this.rules.state.step,t=this.rules.progress;
   if(step==='resume'){
    this.path.lead(1.33,this.aim);
    const shift=T.MathUtils.smoothstep(t,.19,.99);
    this.guide.copy(this.path.guide).lerp(this.aim,shift);
    const yaw=toYaw(this.guide,p.position),later=toYaw(this.guide,this.aim);
    this.actor.point(this.guide,wrap(yaw+wrap(later-yaw)*shift),dt,clock,step,t);
   }else this.actor.point(this.guide,toYaw(this.guide,p.position),dt,clock,step,t);
   this.rig.pose(step,t,dt,this.rules.state.tone);
  }else if(this.rules.state.step==='follow'){
   this.guided=Math.min(this.guided+1.39*dt,Math.max(this.guided,(walk?.onPath?this.path.sample('follow',p).along:0)+1.33),5.0);
   this.path.lead(this.guided,this.guide);this.path.lead(this.guided+.35,this.nextGuide);
   this.actor.point(this.guide,toYaw(this.guide,this.nextGuide),dt,clock,'follow',this.rules.progress);
  }else if(this.path.meet.distanceToSquared(p.position)<7.5**2){
   this.guide.copy(this.path.guide);
   this.actor.point(this.guide,toYaw(this.guide,p.position),dt,clock,'approach',0);
  }else this.actor.hide();
 }
 private changed(){
  const s=this.rules.state.step;
  if(s==='catch')this.sound('ward-knock',.10);
  if(s==='close')this.sound('ward-letter',.11);
  if(s==='follow'){
   this.guided=1.33;
   this.panel.hidden=true;this.modal(false);this.rig.cancel();
  }else if(this.active)this.draw();
 }
 private draw(){
  const {cue}=this.rules;
  const row=el('div','');row.className='qy-story-actions';
  for(const {action,prompt} of this.rules.actions){
   const b=el('button',prompt);b.type='button';b.onclick=()=>this.next(action);row.append(b);
  }
  this.panel.replaceChildren(el('small','墨府 · 西园月径'),el('h2',hands.has(cue.step)?'一瓷瓶萦香丸':'月下讨礼'),el('p',cue.line),row);
  row.querySelector('button')?.focus({preventScroll:true});
 }
}
