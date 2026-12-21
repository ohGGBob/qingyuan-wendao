import {Vector3} from 'three';
import type {Player} from '../types';
import type {WardWhiteCandlesMotion} from '../character/WardWhiteCandlesMotion';
import {WardRetellingRules,type RetellingIndex,type RetellingSpeaker} from './WardRetellingRules';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const angle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
const names:Record<RetellingSpeaker,string>={yan:'严氏',self:'韩立',narration:'花厅'};
const create=<T extends keyof HTMLElementTagNameMap>(tag:T,text='')=>{
 const p=document.createElement(tag);p.textContent=text;return p;
};
const glance=new Map<RetellingIndex,'observe'|'self'|'fourth'|'fifth'>([
 ['askDeath','fourth'],['madeToPractice','self'],['twoSouls','self'],['reasonForJade','self'],
 ['quietRoom','observe'],['yanBlamesYu','fourth'],['reactions','fifth'],['requestJade','self'],['refusal','fourth'],
]);
/** Chapter 117 seated add-on. Movement and the save transition remain owned
 * by CanonStory. The speech is interrupted rather than auto-progressed. */
export class WardRetellingPlay{
 readonly rules:WardRetellingRules;
 readonly marker:Vector3;
 private readonly panel=create('section');
 private readonly cameraSpec={eye:V(),focus:V(),blend:.97,fov:44,shot:'parley-117'};
 private actor:Player|null=null;
 private sampledDt=0;
 private lastCue='';
 private settling=0;
 private visiblePanel=false;
 private priorYaw=0;
 private voice=0;
 private readonly facing:number;
 constructor(readonly gate:Vector3,seat:Vector3,yan:Vector3,prior:{beat:number;returnedToParley?:boolean},
  private readonly motion:WardWhiteCandlesMotion,
  private readonly modal:(active:boolean)=>void,
  private readonly tell:(p:Player,time:number,role:'self'|'fourth'|null,q:number,body?:'glances'|'quietReplies')=>void,
  private readonly finish:(p:Player)=>void,private readonly heroSpeech?:(voice:number)=>void){
  this.marker=seat;this.rules=new WardRetellingRules(seat,yan,prior);
  this.facing=Math.atan2(yan.x-seat.x,seat.z-yan.z);
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','花厅叙实');document.body.append(this.panel);
 }
 get active(){return this.rules.phase==='speaking'}
 get done(){return this.rules.completed}
 get snapshot(){return {phase:this.rules.phase,line:this.rules.current?.index??null,events:[...this.rules.events],completed:this.done};}
 private focused(){return document.hasFocus()&&!document.hidden}
 private probe(p:Player,facing:number){return {position:p.position,velocity:p.velocity,facing,mode:p.mode}}
 prompt(p:Player){
  if(this.rules.phase!=='seating'||p.position.distanceTo(this.marker)>6)return '';
  if(this.rules.readyToSeat)return '坐下听严氏问话';
  return '回到那把单椅 · 面向严氏坐定再说';
 }
 open(p:Player,facing:number){
  if(!this.focused()||!this.rules.interact(this.probe(p,facing)))return false;
  const opening=!this.visiblePanel;
  this.actor=p;
  if(opening&&this.active){this.priorYaw=p.yaw;this.settling=0;this.modal(true)}
  if(this.done){
   this.close();this.finish(p);return true;
  }
  this.paint(true);return true;
 }
 next(){
  return this.actor?this.open(this.actor,this.facing):false;
 }
 update(dt:number,p:Player,time:number,facing:number){
  this.actor=p;
  this.sampledDt=this.focused()?dt:0;
  const isActive=this.active;
  this.rules.update(this.sampledDt,this.probe(p,isActive?this.facing:facing));
  if(isActive&&!this.active){this.close();return;}
  if(!this.active)return;
  p.velocity.set(0,0,0);this.settling=Math.min(1,this.settling+this.sampledDt*1.92);
  p.yaw=this.priorYaw+angle(this.facing-this.priorYaw)*this.settling;
  const l=this.rules.current;
  if(l){
   const destination=glance.get(l.index),q=Math.min(1,this.rules.age/(l.min+.37));
   // Narration cues can move their hands and eyes without giving them a speaking mouth.
   const syllable=Math.max(0,Math.min(1,(1-Math.abs(2*q-1))*2.8));
   this.voice=l.speaker==='self'?syllable*(.22+.18*Math.sin(q*42)**2):0;
   this.tell(p,time,destination==='self'||destination==='fourth'?destination:null,q,
    l.index==='quietRoom'?'glances':l.index==='reactions'?'quietReplies':undefined);
  }
  this.paint(false);
 }
 cancel(){
  if(!this.rules.interrupt())return false;
  this.close();return true;
 }
 private paint(force:boolean){
  const l=this.rules.current;if(!l)return;
  const control=this.rules.canContinue?'继续':'听完这一句';
  const signature=l.index+':'+control;
  if(!force&&this.lastCue===signature)return;
  this.lastCue=signature;
  this.visiblePanel=true;this.panel.hidden=false;
  const button=create('button',control);button.type='button';button.disabled=!this.rules.canContinue;
  button.onclick=()=>this.next();button.dataset.retell='next';
  const cancel=create('button','先不谈');cancel.type='button';cancel.dataset.retell='pause';cancel.onclick=()=>this.cancel();
  const controls=create('div');controls.className='qy-story-actions';controls.append(button,cancel);
  this.panel.replaceChildren(create('small','墨府 · 花厅叙实'),create('h2',names[l.speaker]),create('p',l.text),controls);
  if(!button.disabled)button.focus({preventScroll:true});
 }
 private close(){
  if(!this.visiblePanel)return;
  this.panel.hidden=true;this.visiblePanel=false;this.lastCue='';this.voice=0;this.motion.cancel();this.modal(false);
 }
 preCloth(){
  if(this.actor&&this.active)this.motion.pose(this.actor,'silence',Math.min(1,this.settling+.15),this.settling,this.sampledDt);
 }
 postCloth(){if(this.active){this.motion.afterCloth();this.heroSpeech?.(this.voice);}}
 camera(){
  const line=this.rules.current;if(!line||!this.actor)return null;
  const tall=innerWidth<innerHeight*.78;
  if(line.speaker==='self'){
   this.cameraSpec.eye.copy(this.gate).add(V(1.13,1.42,-4.97));
   this.cameraSpec.focus.copy(this.gate).add(V(-.63,1.13,-2.74));
   this.cameraSpec.shot='retelling-han-solo';this.cameraSpec.fov=tall?53:47;
  }else if(line.speaker==='yan'){
   this.cameraSpec.eye.copy(this.gate).add(V(.18,1.64,-4.55));
   this.cameraSpec.focus.copy(this.gate).add(V(1.47,1.28,-6.19));
   this.cameraSpec.shot='retelling-yan-side';this.cameraSpec.fov=tall?47:39;
  }else{
   this.cameraSpec.eye.copy(this.gate).add((tall?V(-2.89,1.65,-3.65):V(-3.31,1.64,-5.12)));
   this.cameraSpec.focus.copy(this.gate).add(V(.61,1.20,-5.48));
   this.cameraSpec.shot='retelling-family-reactions';this.cameraSpec.fov=tall?68:52;
  }
  return this.cameraSpec;
 }
 dispose(){this.close();this.panel.remove()}
}
