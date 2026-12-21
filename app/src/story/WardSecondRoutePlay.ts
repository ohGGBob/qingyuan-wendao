import {Vector3} from 'three'
import type {Player} from '../types'
import {WardSecondRouteRules} from './WardSecondRouteRules'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const angle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
function make<K extends keyof HTMLElementTagNameMap>(tag:K,copy=''){
 const n=document.createElement(tag);n.textContent=copy;return n;
}
type Consent=NonNullable<WardSecondRouteRules['receipt']>;
/** Standing continuation of Ch.119. It can authorize a later front gate
 * walk only after the last line, not an implied faction quest or free jade.
 * No authored pose in this layer moves or scales the player capsule. */
export class WardSecondRoutePlay{
 readonly rules:WardSecondRouteRules;
 private readonly panel=make('section');
 private readonly lens={eye:V(),focus:V(),shot:'ward-parting-deadline',blend:.98,fov:47};
 private p:Player|null=null;
 private signature='';
 private initialYaw=0;
 private turn=0;
 private readonly direction:number;
 constructor(readonly gate:Vector3,readonly marker:Vector3,yan:Vector3,prior:{beat:number;heardWardTerms?:true},
  private readonly modal:(active:boolean)=>void,
  private readonly perform:(p:Player,at:number,who:'self'|'fourth'|null,q:number,listeners:boolean)=>void,
  private readonly speak:(q:number)=>void,
  private readonly complete:(p:Player,receipt:Consent)=>void){
  this.rules=new WardSecondRouteRules(marker,prior);
  this.direction=Math.atan2(yan.x-marker.x,marker.z-yan.z);
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','明早以前');
  document.body.append(this.panel);
 }
 get active(){return this.rules.phase==='reading'}
 get snapshot(){return {phase:this.rules.phase,voice:this.rules.text?.speaker??null,receipt:this.rules.receipt}}
 private get focused(){return document.hasFocus()&&!document.hidden}
 private probe(p:Player){return {position:p.position,mode:p.mode,speed:p.velocity.length()};}
 prompt(p:Player){
  if(this.rules.phase!=='standing'||p.position.distanceTo(this.marker)>4.3)return '';
  return '站在原来的单椅前 · 说清另一条路';
 }
 open(p:Player){
  if(!this.rules.act(this.probe(p),this.focused))return false;
  if(this.panel.hidden){this.modal(true);this.turn=0;this.initialYaw=p.yaw;}
  this.p=p;
  const receipt=this.rules.receipt;
  if(receipt){this.release();this.complete(p,receipt);return true}
  this.paint(true);return true
 }
 next(){return this.p?this.open(this.p):false}
 update(dt:number,p:Player,time:number){
  this.p=p;
  const was=this.active;
  this.rules.tick(dt,this.probe(p),this.focused);
  if(was&&!this.active){this.release();return;}
  if(!this.active)return;
  const dt0=this.focused?Math.max(0,Math.min(.10,dt)):0;
  p.velocity.set(0,0,0);this.turn=clamp(this.turn+1.74*dt0);
  p.yaw=this.initialYaw+angle(this.direction-this.initialYaw)*this.turn;
  const l=this.rules.text,q=clamp(this.rules.elapsed/1.72);
  const voice=l?.speaker==='韩立'?'self':l?.speaker==='严氏'?'fourth':null;
  this.speak(voice==='self'?Math.sin(Math.PI*q)**1.6*(.19+.18*Math.sin(36*q)**2):0);
  this.perform(p,time,voice,q,l?.speaker==='严氏')
  this.paint(false);
 }
 cancel(){if(!this.rules.cancel())return false;this.release();return true;}
 private release(){this.panel.hidden=true;this.signature='';this.speak(0);this.modal(false);}
 private paint(force:boolean){
  const l=this.rules.text;if(!l)return;
  const sig=l.speaker+l.text+String(this.rules.canContinue);
  if(sig===this.signature&&!force)return;
  this.signature=sig;this.panel.hidden=false;
  const row=make('div');row.className='qy-story-actions';
  const f=make('button',this.rules.canContinue?'继续':'听完这一句');
  f.type='button';f.disabled=!this.rules.canContinue;f.dataset.parting='next';f.onclick=()=>this.next();
  const stop=make('button','先不谈');stop.type='button';stop.dataset.parting='pause';stop.onclick=()=>this.cancel();
  row.append(f,stop);this.panel.replaceChildren(make('small','墨府 · 明早以前'),make('h2',l.speaker),make('p',l.text),row);
  if(!f.disabled)f.focus({preventScroll:true});
 }
 camera(){
  if(!this.active||!this.p)return null;
  const narrow=innerWidth<innerHeight*.80;
  if(this.rules.text?.speaker==='韩立'){
   this.lens.eye.copy(this.gate).add(V(1.29,1.87,-5.03));
   this.lens.focus.copy(this.gate).add(V(-.18,1.51,-3.21));
   this.lens.shot='ward-second-route-han';this.lens.fov=narrow?51:43;
  }else if(this.rules.text?.speaker==='严氏'){
   this.lens.eye.copy(this.gate).add(V(.18,1.70,-4.53));
   this.lens.focus.copy(this.gate).add(V(1.50,1.28,-6.17));
   this.lens.shot='ward-second-route-yan';this.lens.fov=narrow?48:40;
  }else{
   this.lens.eye.copy(this.gate).add(narrow?V(-2.72,1.68,-3.59):V(-3.18,1.65,-5.16));
   this.lens.focus.copy(this.gate).add(V(.57,1.22,-5.38));
   this.lens.shot='ward-second-route-family';this.lens.fov=narrow?67:51;
  }
  return this.lens;
 }
 dispose(){if(this.active)this.release();this.panel.remove();}
}
