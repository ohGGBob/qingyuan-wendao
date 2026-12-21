import {Vector3} from 'three'
import type {Player} from '../types'
import type {WardWhiteCandlesMotion} from '../character/WardWhiteCandlesMotion'
import {WardTermsRules,type TermsLine} from './WardTermsRules'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const angle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
const names:Record<TermsLine['speaker'],string>={self:'韩立',yan:'严氏',wang:'王氏',liu:'刘氏',witness:'花厅'}
type Voice='self'|'third'|'fourth'|'fifth'|null;
type Reactions='glances'|'quietReplies';
function node<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const x=document.createElement(tag);x.textContent=text;return x;
}
/** Chapter 118 handoff. Keep scene actors, room opening and the two save keys
 * with CanonStory. This layer owns only the seated/standing visual and cue UI. */
export class WardTermsPlay{
 readonly rules:WardTermsRules;
 private readonly panel=node('section');
 private readonly lens={eye:V(),focus:V(),shot:'ward-terms-118',fov:48,blend:.98};
 private p:Player|null=null;
 private renderedRise=false;
 private signature='';
 private sit=0;
 private initialYaw=0;
 private sampledDt=0;
 private voice=0;
 private readonly faceYaw:number;
 constructor(readonly gate:Vector3,readonly marker:Vector3,yan:Vector3,prior:{beat:number;heardJadeRefusal?:true},
  private readonly motion:WardWhiteCandlesMotion,private readonly modal:(active:boolean)=>void,
  private readonly performance:(p:Player,t:number,voice:Voice,q:number,body?:Reactions)=>void,
  private readonly commit:(p:Player)=>void,private readonly speak:(q:number)=>void){
  this.rules=new WardTermsRules(marker,yan,prior);
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','花厅议路');
  document.body.append(this.panel);
  this.faceYaw=Math.atan2(yan.x-marker.x,marker.z-yan.z);
 }
 get active(){return this.rules.phase==='reading'||this.rules.phase==='rise'}
 get snapshot(){return {phase:this.rules.phase,line:this.rules.current?.key??null,events:[...this.rules.events],witnessedRise:this.rules.witnessedRise}}
 private get focused(){return document.hasFocus()&&!document.hidden}
 private probe(p:Player,facing:number){return {position:p.position,mode:p.mode,speed:p.velocity.length(),facing};}
 prompt(p:Player){
  if(this.rules.phase!=='seating'||p.position.distanceTo(this.marker)>5.6)return '';
  return this.rules.seatedReady?'旧患未解 · 坐下听严氏为何不交玉':'回到花厅单椅，面向严氏停稳';
 }
 open(p:Player,facing:number){
  if(!this.rules.act(this.probe(p,facing),this.focused))return false;
  if(this.panel.hidden){this.initialYaw=p.yaw;this.sit=0;this.modal(true);}
  this.p=p;this.paint(true);return true;
 }
 next(){return this.p?this.open(this.p,this.faceYaw):false}
 update(dt:number,p:Player,time:number,facing:number){
  this.p=p;
  const prev=this.active;
  this.sampledDt=this.focused?Math.min(.1,Math.max(0,dt)):0;
  this.rules.tick(this.sampledDt,this.probe(p,prev?this.faceYaw:facing),{focused:this.focused,inView:this.renderedRise});
  this.renderedRise=false;
  if(prev&&!this.active){
   this.release();if(this.rules.witnessedRise)this.commit(p);return;
  }
  if(!this.active)return;
  this.sit=Math.min(1,this.sit+this.sampledDt*1.97);p.velocity.set(0,0,0);
  const up=this.rules.standing;const gaze=this.initialYaw+angle(this.faceYaw-this.initialYaw)*this.sit;
  p.yaw=gaze+up*.12;
  const l=this.rules.current;
  if(l){
   const q=clamp(this.rules.age/(l.min+.31)),speaker=l.speaker==='yan'?'fourth':l.speaker==='wang'?'fifth':l.speaker==='liu'?'third':l.speaker==='self'?'self':null;
   this.voice=speaker==='self'?Math.sin(Math.PI*q)**1.8*(.2+.23*Math.sin(35*q)**2):0;
   this.performance(p,time,speaker,q,l.key==='entrust'?'glances':l.key==='divide'?'quietReplies':undefined);
  }else{this.performance(p,time,null,up);this.voice=0;}
  this.paint(false);
 }
 cancel(){if(!this.rules.interrupt())return false;this.release();return true;}
 private release(){
  this.panel.hidden=true;this.signature='';this.renderedRise=false;this.motion.cancel();this.speak(0);this.modal(false);
 }
 private paint(force:boolean){
  const l=this.rules.current;
  const rising=this.rules.phase==='rise';
  if(!l&&!rising)return;
  const sig=(l?.key??'rise')+':'+String(this.rules.canContinue);
  if(!force&&sig===this.signature)return;
  this.signature=sig;this.panel.hidden=false;
  const nav=node('div');nav.className='qy-story-actions';
  const f=node('button',rising?'韩立离座':this.rules.canContinue?'继续':'听完这一句');f.type='button';
  f.disabled=!this.rules.canContinue;f.dataset.terms='next';f.onclick=()=>this.next();
  const cancel=node('button','先不谈');cancel.type='button';cancel.dataset.terms='pause';cancel.onclick=()=>this.cancel();
  nav.append(f,cancel);
  this.panel.replaceChildren(node('small','墨府 · 花厅议路'),node('h2',l?names[l.speaker]:'花厅'),
   node('p',l?.text??'韩立从单椅上站起来，抬眼望向花厅的屋顶。第二条路尚未说完。'),nav);
  if(!f.disabled)f.focus({preventScroll:true});
 }
 preCloth(){
  if(!this.p||!this.active)return;
  if(this.rules.phase==='rise'){
   const up=this.rules.standing;
   const rendered=this.motion.pose(this.p,'rise',up,Math.max(.0001,1-up),this.sampledDt,up);
   this.renderedRise=rendered&&(up>0||this.sampledDt>0);
  }else this.motion.pose(this.p,'silence',.97,this.sit,this.sampledDt);
 }
 postCloth(){if(this.active){this.motion.afterCloth();this.speak(this.voice);}}
 camera(){
  if(!this.active)return null;
  const tall=innerWidth<innerHeight*.78, l=this.rules.current;
  if(this.rules.phase==='rise'){
   const up=this.rules.standing;
   this.lens.eye.copy(this.gate).add(V(1.13,1.42+.24*up,-4.97));
   this.lens.focus.copy(this.gate).add(V(-.63,1.13+.54*up,-2.74));
   this.lens.shot='ward-terms-stand';this.lens.fov=tall?54:48;
  }else if(l?.speaker==='self'){
   this.lens.eye.copy(this.gate).add(V(1.13,1.42,-4.97));this.lens.focus.copy(this.gate).add(V(-.63,1.13,-2.74));
   this.lens.shot='ward-terms-han';this.lens.fov=tall?54:46;
  }else if(l?.speaker==='yan'){
   this.lens.eye.copy(this.gate).add(V(.22,1.60,-4.58));this.lens.focus.copy(this.gate).add(V(1.50,1.27,-6.16));
   this.lens.shot='ward-terms-yan';this.lens.fov=tall?48:40;
  }else if(l?.speaker==='wang'){
   this.lens.eye.copy(this.gate).add(V(-2.38,1.61,-5.45));this.lens.focus.copy(this.gate).add(V(1.85,1.18,-5.63));
   this.lens.shot='ward-terms-wang';this.lens.fov=tall?58:48;
  }else{
   this.lens.eye.copy(this.gate).add(tall?V(-2.89,1.65,-3.65):V(-3.31,1.64,-5.17));
   this.lens.focus.copy(this.gate).add(V(.61,1.22,-5.39));this.lens.shot='ward-terms-household';this.lens.fov=tall?68:53;
  }
  return this.lens;
 }
 dispose(){if(this.active)this.release();this.panel.remove();}
}
