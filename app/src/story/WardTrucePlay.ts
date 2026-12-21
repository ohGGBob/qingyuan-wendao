import * as T from 'three';
import type {Player} from '../types';
import type {WardTruceRules,TruceStep,TruceRole} from './WardTruceRules';
import type {WardWhiteCandlesMotion} from '../character/WardWhiteCandlesMotion';

type V=T.Vector3;
const to=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const speaker:Record<TruceRole,string>={self:'韩立',second:'二师母',third:'三师母',fourth:'严氏',fifth:'五师母'};
const create=<K extends keyof HTMLElementTagNameMap>(tag:K,name='')=>{
 const e=document.createElement(tag);e.textContent=name;return e
};
const turn=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
const watchers=new Set<TruceStep>(['watch','hairpin','leverage','silence','offer','decide']);

/** The prior candle observation grants access to a negotiation, not a new
 * technique, item, or choice of ending. We never move the physical capsule.
 * Reading can be interrupted, and the west aisle must be walked in person. */
export class WardTrucePlay{
 private readonly panel=create('section');
 private readonly shot={eye:to(),focus:to(),fov:48,blend:.98,shot:''};
 private actor?:Player;
 private step:TruceStep='besideWax';
 private lastPrompt='';
 private dismissed=false;
 private dt=0;
 private entryYaw=0;
 constructor(readonly rules:WardTruceRules,private readonly gate:V,private readonly seatMotion:WardWhiteCandlesMotion,
   private readonly performance:(p:Player,t:number,role:TruceRole|null,q:number,pin:number)=>void,private readonly modal:(active:boolean)=>void,
   private readonly doneAt:(p:Player)=>void){
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;
  this.panel.setAttribute('aria-label','花厅言和');document.body.append(this.panel);
 }
 get active(){return this.rules.active||this.rules.done&&!this.dismissed}
 get marker(){return this.rules.marker}
 get snapshot(){return {...this.rules.state,...this.rules.staging}}
 private get focused(){return document.hasFocus()&&!document.hidden}
 prompt(p:Player){
  if(this.active||this.rules.done||Math.abs(p.position.y-this.gate.y)>.09)return '';
  if(this.rules.prompt)return this.rules.prompt;
  const marker=this.rules.marker;
  return marker&&p.position.distanceTo(marker)<7?this.rules.cue.line:'';
 }
 interact(p:Player){
  if(!this.focused)return false;
  if(this.rules.done)return this.dismiss();
  this.rules.update(0,true,p);
  const a=this.rules.action;
  if(!a||!this.rules.tryInteract(a,true))return false;
  if(a==='turn')this.entryYaw=p.yaw;
  this.actor=p;this.enter(p);return true;
 }
 next(){return !!this.actor&&this.interact(this.actor)}
 private dismiss(){
  if(!this.rules.done||this.dismissed)return false;
  this.dismissed=true;this.seatMotion.cancel();this.panel.hidden=true;this.modal(false);return true;
 }
 cancel(){
  if(this.rules.done)return this.dismiss();
  if(!this.rules.cancel())return false;
  this.seatMotion.cancel();
  this.step=this.rules.state.step;this.panel.hidden=true;this.modal(false);return true;
 }
 update(dt:number,p:Player,t:number){
  this.actor=p;const focus=this.focused;this.dt=focus?dt:0;
  if(!this.rules.done&&this.rules.update(dt,focus,p))this.enter(p);
  else if(this.active&&this.lastPrompt!==this.rules.prompt)this.paint();
  if(this.active){
   // Face the established group as an authored glance; no rigid-body move
   // or player-controlled camera reset. The return route stays unlocked.
   const blend=this.rules.staging.turn;
   if(blend>0){
    const aim=Math.atan2(this.gate.x+.91-p.position.x,p.position.z-(this.gate.z-5.43));
    p.yaw=this.entryYaw+turn(aim-this.entryYaw)*blend;
   }
  }
  this.performance(p,t,this.rules.staging.speaker,this.rules.progress,this.rules.staging.pin);
 }
 preCloth(){
  if(this.actor&&!this.dismissed&&this.rules.staging.sit>0)
    this.seatMotion.pose(this.actor,this.rules.done?'silence':'sit',this.rules.done?1:this.rules.progress,this.rules.staging.sit,this.dt);
 }
 postCloth(){if(!this.dismissed&&this.rules.staging.sit>0)this.seatMotion.afterCloth()}
 private enter(p:Player){
  const step=this.rules.state.step;
  if(this.step===step)return;
  this.step=step;const lock=this.active;
  this.panel.hidden=!lock;this.panel.classList.toggle('candle-fire-shot',watchers.has(step));
  this.modal(lock);
  if(lock){p.velocity.set(0,0,0);this.paint()}
  if(this.rules.done)this.doneAt(p)
 }
 private paint(){
  const cue=this.rules.cue;this.lastPrompt=this.rules.prompt;
  this.panel.replaceChildren(create('small','墨府 · 言和'),create('h2',cue.speaker?speaker[cue.speaker]:'花厅'),
   create('p',cue.line));
  if(this.lastPrompt||this.rules.done){
   const b=create('button',this.rules.done?'收下此段':this.lastPrompt);b.type='button';b.onclick=()=>this.next();
   this.panel.append(b);b.focus({preventScroll:true})
  }
 }
 camera(){
  if(!this.active||!this.actor)return null;
  const g=this.gate,step=this.rules.state.step;
  if(step==='hairpin'||step==='leverage'){
   // Move to the clear aisle side of the western lamp. Preserve the left
   // arm silhouette and keep the subtitle away from the ornament.
   this.shot.eye.copy(g).add(to(.18,1.64,-4.55));
   this.shot.focus.copy(g).add(to(1.47,1.34,-6.19));
   this.shot.fov=35;this.shot.shot='pin-in-clear-aisle';
  }else if(watchers.has(step)){
   this.shot.eye.copy(g).add(to(-2.91,1.59,-6.12));
   this.shot.focus.copy(g).add(to(.84,1.24,-5.31));
   this.shot.fov=44;this.shot.shot='starched-shoulders';
  }else if(step==='sit'||step==='seated'){
   this.shot.eye.copy(g).add(to(-2.68,1.78,-1.53));
   this.shot.focus.copy(g).add(to(.45,1.04,-4.25));
   this.shot.fov=48;this.shot.shot='same-seat';
  }else{
   this.shot.eye.copy(g).add(to(-3.44,1.56,-5.52));
   this.shot.focus.copy(g).add(to(-1.03,1.24,-5.82));
   this.shot.fov=57;this.shot.shot='wax-negotiation';
  }
  return this.shot;
 }
}
