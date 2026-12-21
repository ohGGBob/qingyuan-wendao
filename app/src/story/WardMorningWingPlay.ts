import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import {WardMorningVisitRules,type MorningAction,type MorningStep,type MorningRole,type MorningWalk} from './WardMorningVisitRules';

type Feet=T.Vector3|readonly T.Vector3[];
export interface GuestWingStage{
 readonly entry:T.Vector3;
 readonly bed:T.Vector3;
 readonly basin:T.Vector3;
 readonly outside:T.Vector3;
 readonly threshold:T.Vector3;
 readonly slide:number;
 readonly blocked:boolean;
 readonly shots?:Record<'arrival'|'bed'|'basin'|'exit',{eye:T.Vector3;focus:T.Vector3;fov:number}>;
 contains(at:T.Vector3):boolean;
 setDoor(open:boolean,feet?:Feet,instant?:boolean):void;
 update(dt:number,feet?:Feet,night?:number):void;
}
export interface MorningWingActors{
 escort(at:T.Vector3|null,look:T.Vector3,dt:number,time:number,step:MorningStep,q:number):void;
 senior(at:T.Vector3|null,look:T.Vector3,dt:number,time:number,step:MorningStep,q:number):void;
 player(step:MorningStep,q:number,p:Player,dt:number):void;
}
type Ground=Pick<WardInterior,'ground'|'surface'|'markers'>;
const V=()=>new T.Vector3();
const stand=(p:Player,at:T.Vector3,reach:number)=>p.mode==='ground'&&p.position.distanceToSquared(at)<=reach**2&&p.velocity.lengthSq()<.35;
const live=new Set<MorningStep>(['toWing','bed','unknown','latch','closeWing','beside']);
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text:string)=>{
 const node=document.createElement(tag);node.textContent=text;return node;
};
const names:Partial<Record<MorningRole,string>>={senior:'燕歌',guide:'墨彩环',self:'韩立'};

/** Coordinates real ground travel and the playable east-facing guest wing.
 * The room provides collision and moving panels; the scene supplies performance.
 * The adapter does not write player feet, map position, resources or a save. */
export class WardMorningWingPlay{
 readonly rules=new WardMorningVisitRules('wing');
 private readonly panel=el('section','');
 private readonly start=V();
 private readonly span=V();
 private readonly guide=V();
 private readonly caller=V();
 private readonly focus=V();
 private readonly eye=V();
 private readonly view={eye:this.eye,focus:this.focus,blend:0,fov:46};
 private readonly standing=V();
 private dash=1.08;
 private guideSide=0;
 private readonly insideGuide=V();
 private dtActive=0;
 private exitClear=false;
 private previousStep:MorningStep='toWing';
 private finished=false;
 private hasPosition=false;
 constructor(private readonly room:GuestWingStage,private readonly ground:Ground,private readonly actors:MorningWingActors,
     private readonly modal:(on:boolean)=>void,private readonly sound:(k:string,gain:number)=>void,
     private readonly outcome:(p:Player)=>void){
  this.start.copy(ground.markers.bend).add(new T.Vector3(-2.55,0,1.64));
  this.span.copy(room.entry).sub(this.start);
  if(this.span.length()<1.2)throw new Error('Guest wing approach must include a genuine walk');
  this.panel.className='qy-story';this.panel.setAttribute('aria-label','西厢借宿');this.panel.hidden=true;
  document.body.append(this.panel);
 }
 get active(){return !this.finished&&!live.has(this.rules.state.step);}
 get snapshot(){return {...this.rules.state,exitClear:this.exitClear,door:this.room.slide,night:this.rules.staging.night,done:this.finished};}
 get night(){return this.rules.staging.night;}
 get motion(){return {step:this.rules.state.step,q:this.rules.progress};}
 get marker(){
  switch(this.rules.state.step){
   case 'toWing':return this.room.entry;
   case 'bed':return this.room.bed;
   case 'unknown':return this.room.basin;
   case 'latch':return this.room.threshold;
   case 'closeWing':case 'beside':return this.room.outside;
   default:return null;
  }
 }
 get focussed(){return !document.hidden&&document.hasFocus();}
 private can(p:Player,action:MorningAction){
  const room=this.room,inside=room.contains(p.position);
  if(action==='enter')return inside&&stand(p,room.entry,.40)&&p.position.x<=room.entry.x+.06&&this.guide.x<room.entry.x-.32&&this.room.slide>.96;
  if(action==='rest')return inside&&stand(p,room.bed,.54);
  if(action==='wash')return inside&&stand(p,room.basin,.57);
  if(action==='open')return inside&&stand(p,room.threshold,.77);
  if(action==='invite')return inside&&stand(p,room.threshold,.86)&&this.room.slide>.96;
  return false;
 }
 prompt(p:Player){
  if(this.finished||this.active)return '';
  const a=this.rules.action;
  if(a&&this.can(p,a))return this.rules.prompt;
  switch(this.rules.state.step){
   case 'toWing':return '跟彩环进西厢';
   case 'bed':return '走到床榻旁';
   case 'unknown':return '到手巾与水盆边';
   case 'latch':return '走近厢房门';
   case 'closeWing':case 'beside':return '走到门外，与师兄会合';
   default:return '';
  }
 }
 interact(p:Player){
  const a=this.rules.action;
  if(!a||!this.can(p,a)||!this.rules.tryInteract(a,this.focussed))return false;
  this.changed(p);
  return true;
 }
 next(p:Player){
  if(this.active&&this.focussed)this.rules.update(0,true);
  return this.active&&this.interact(p);
 }
 cancel(p?:Player){
  if(this.finished||(!this.active&&this.rules.state.step==='toWing')||!this.rules.cancel(true))return false;
  const inside=!!p&&this.room.contains(p.position);
  this.exitClear=false;this.dash=inside?this.span.length()+.84:1.08;
  this.guideSide=inside&&p?(p.position.z>this.room.entry.z?-1:1):0;
  this.previousStep='toWing';this.dtActive=0;
  this.panel.hidden=true;this.modal(false);
  this.room.setDoor(true,p?.position);
  if(this.hasPosition){this.actors.senior(null,this.standing,0,0,'toWing',0);}
  return true;
 }
 private travel(p:Player):MorningWalk{
  const l=this.span.length(),at=p.position;
  const off=this.focus.copy(at).sub(this.start);
  const along=T.MathUtils.clamp(off.dot(this.span)/l,0,l);
  this.eye.copy(this.start).addScaledVector(this.span,along/l);
  const near=stand(p,this.room.entry,.40)&&at.x<=this.room.entry.x+.06&&this.room.contains(at);
  const level=Math.abs(at.y-this.room.entry.y)<.17&&Math.abs(at.y-this.ground.ground(at.x,at.z,at.y+.14))<.13;
  return {route:'wing',x:at.x,z:at.z,along,near,grounded:level&&p.mode==='ground',
   onPath:level&&this.ground.surface(at.x,at.z)!=='water'&&at.distanceToSquared(this.eye)<1.31**2,
   companionNear:this.guide.distanceToSquared(at)<2.42**2};
 }
 update(dt:number,p:Player,time:number){
  if(!Number.isFinite(dt)||dt<=0)return;
  this.standing.copy(p.position);this.hasPosition=true;
  const focus=this.focussed,before=this.rules.state.step;
  if(this.finished){
   this.room.update(dt,p.position,0);
   return;
  }
  if((before==='closeWing'||before==='beside')&&focus){
   if(this.room.contains(p.position))this.exitClear=false;
   else if(!this.exitClear&&p.mode==='ground'&&p.position.x>this.room.threshold.x+.64&&p.position.distanceToSquared(this.room.outside)<1.13**2){
    this.exitClear=true;this.sound('ward-letter',.13);
   }
  }
  const walk=before==='toWing'?this.travel(p):undefined;
  if(focus){
   const commit=before!=='closeWing'||this.exitClear;
   const next=this.rules.update(commit?dt:0,true,walk);
   if(next)this.changed(p);
  }else this.rules.update(dt,false);
  const {step}=this.rules.state,q=this.rules.progress;
  const desired=this.rules.staging.wingDoor;
  if(!focus)return;
  const guideHere=walk&&!this.rules.done||step==='farewell'||step==='nightDoor';
  if(guideHere){
   if(walk){
    const length=this.span.length(),arrival=length+.84;
    const ahead=Math.min(arrival,Math.max(this.dash,walk.along+1.14));
    const stride=Math.max(2.5,Math.min(7.4,Math.hypot(p.velocity.x,p.velocity.z)+.72));
    this.dash=Math.min(ahead,this.dash+dt*stride);
    if(!this.guideSide&&this.dash>length-.36)this.guideSide=p.position.z>this.room.entry.z?-1:1;
    if(this.dash<=length)this.guide.copy(this.start).addScaledVector(this.span,this.dash/length);
    else{
     this.guide.copy(this.room.entry);
     this.guide.x-=this.dash-length;
     this.guide.z+=this.guideSide*.75*T.MathUtils.smoothstep(this.dash,length,arrival);
    }
    this.guide.y=this.ground.ground(this.guide.x,this.guide.z,this.room.entry.y+.12);
   }else if(step==='farewell'&&(this.insideGuide.z-this.room.entry.z)*this.guideSide<0){
    // The player can settle anywhere in the near disk. Give the shoulder
    // room: step inward before changing from one side of the aisle to the other.
    this.guide.copy(this.insideGuide);
    this.guide.x-=Math.max(0,this.insideGuide.x-p.position.x+.74)*T.MathUtils.smoothstep(q,0,.25);
    this.guide.z+=(this.room.entry.z+this.guideSide*.75-this.insideGuide.z)*T.MathUtils.smoothstep(q,.17,.76);
   }else if(step==='nightDoor'){
    const r=this.room,near=this.eye.copy(r.threshold);
    near.x-=.64;near.z+=this.guideSide*.76;
    const door=this.focus.copy(r.threshold);door.x-=.49;door.z+=this.guideSide*.42;
    const leg=Math.min(1,q/.69);
    if(leg<.35)this.guide.copy(this.insideGuide).lerp(near,T.MathUtils.smoothstep(leg,0,.35));
    else if(leg<.66)this.guide.copy(near).lerp(door,T.MathUtils.smoothstep(leg,.35,.66));
    else this.guide.copy(door).lerp(r.outside,T.MathUtils.smoothstep(leg,.66,1));
   }
  }
  const feet=guideHere?[p.position,this.guide]:p.position;
  const lettingGuidePass=step==='nightDoor'&&this.guide.x<=this.room.threshold.x+.55;
  this.room.setDoor(lettingGuidePass||((step==='closeWing'||step==='beside')&&!this.exitClear)||desired>.46,feet);
  this.room.update(dt,feet,this.night);
  this.actors.escort(guideHere?this.guide:null,p.position,dt,time,step,q);
  const visitor=step==='openWing'||step==='stranger'||step==='introduction'||step==='invitation'||step==='summons'||step==='closeWing'||step==='beside';
  this.caller.copy(this.room.outside);this.caller.z+=.72;
  this.actors.senior(visitor?this.caller:null,p.position,dt,time,step,q);
  this.actors.player(step,q,p,dt);
  this.dtActive+=dt;
  if(this.rules.done&&!this.finished&&this.exitClear&&this.room.slide<.04&&stand(p,this.room.outside,1.13)&&!this.room.contains(p.position)){
   this.finished=true;this.panel.hidden=true;this.modal(false);this.outcome(p);
  }
 }
 private changed(p:Player){
  const {step}=this.rules.state;
  if(step===this.previousStep)return;
  if(step==='farewell'||step==='nightDoor')this.insideGuide.copy(this.guide);
  if(step==='farewell'&&(p.position.z-this.room.entry.z)*this.guideSide>.015)this.guideSide*=-1;
  if(step==='outsideTap1'||step==='outsideTap2')this.sound('ward-knock-single',.38);
  if(step==='latch')this.sound('ward-letter',.14);
  if(step==='openWing')this.room.setDoor(true,p.position);
  if(live.has(this.previousStep)&&this.active)this.dtActive=0;
  this.previousStep=step;
  if(this.active){p.velocity.set(0,0,0);}
  this.modal(this.active);this.panel.hidden=!this.active;this.paint(p);
 }
 private paint(p:Player){
  if(!this.active)return;
  const cue=this.rules.cue;
  const face=names[cue.speaker??'self']??'西厢';
  this.panel.replaceChildren(el('small','墨府 · 西厢'),el('h2',face),el('p',cue.line));
  if(this.rules.action){
   const b=el('button',this.rules.prompt);
   b.type='button';b.onclick=()=>this.interact(p);
   this.panel.append(b);b.focus({preventScroll:true});
  }
 }
 camera(){
  if(!this.active)return null;
  const step=this.rules.state.step;
  const at=this.standing,inside=this.room.contains(at);
  const authored=this.room.shots?.[step==='towel'?'basin':step==='doze'||step==='outsideTap1'||step==='outsideTap2'?'bed':step==='farewell'||step==='nightDoor'?'arrival':'exit'];
  this.view.fov=authored?.fov??46;
  if(authored){
   this.eye.copy(authored.eye);this.focus.copy(authored.focus);
   if(step==='doze'||step==='towel')this.focus.lerp(this.eye.copy(at).add(new T.Vector3(0,step==='doze'?.78:1.13,0)),.48);
   this.eye.copy(authored.eye);
  }else if(step==='doze'||step==='outsideTap1'||step==='outsideTap2'||step==='towel'){
   this.focus.copy(at).add(new T.Vector3(0,.94,0));
   this.eye.copy(at).add(new T.Vector3(1.43,1.54,-.72));
  }else if(step==='farewell'||step==='nightDoor'){
   this.focus.copy(at).lerp(this.guide,.42).add(new T.Vector3(0,1.13,0));
   this.eye.copy(at).add(new T.Vector3(1.16,1.67,.91));
  }else{
   this.focus.copy(at).lerp(this.caller,.56).add(new T.Vector3(0,1.15,0));
   this.eye.copy(at).add(new T.Vector3(inside?.32:.77,1.61,-1.44));
  }
  this.view.blend=.91*T.MathUtils.smoothstep(this.dtActive,.03,.52);
  return this.view;
 }
 dispose(){this.panel.remove();}
}
